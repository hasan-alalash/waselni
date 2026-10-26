import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import Booking from "@/app/models/Booking";
import User from "@/app/models/User";
import { validateCancelReason, validateRideInput } from "@waselni/shared/validation";
import { validateSameOrigin } from "@/app/lib/security";
import { notifyRidePassengers } from "@/app/lib/rideNotifications";
import { getDriverReliability, getReviewBreakdown } from "@/app/lib/driverStats";
import { DRIVER_CANCEL_REASONS } from "@waselni/shared/cancelReasons";
import Favorite from "@/app/models/Favorite";
import Review from "@/app/models/Review";

const OPEN_BOOKING_STATUSES = ["pending", "accepted", "waitlisted"];
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const notFound = () =>
  Response.json({ message: "الرحلة غير موجودة" }, { status: 404 });

export async function GET(request, { params }) {
  try {
    await connectDB();

    const { id } = await params;
    if (!OBJECT_ID_PATTERN.test(id)) return notFound();

    const ride = await Ride.findById(id).populate(
      "driver",
      "name rating profileImage city isVerifiedDriver totalRides phoneVerified createdAt",
    );

    if (!ride) {
      return Response.json({ message: "الرحلة غير موجودة" }, { status: 404 });
    }

    const [
      reviews,
      reviewsCount,
      reliability,
      ratingBreakdown,
      userId,
    ] = await Promise.all([
      Review.find({ reviewedUser: ride.driver._id })
        .select("rating comment details createdAt")
        .populate("reviewer", "name profileImage")
        .sort({ createdAt: -1 })
        .limit(3),
      Review.countDocuments({ reviewedUser: ride.driver._id }),
      getDriverReliability(ride.driver._id),
      getReviewBreakdown(ride.driver._id),
      getAuthenticatedUserId(),
    ]);

    // حجز الزائر الحالي لهذه الرحلة، حتى تعرض الصفحة حالته بدل زر الحجز.
    const viewerBooking =
      userId && userId !== ride.driver._id.toString()
        ? await Booking.findOne({
            ride: ride._id,
            passenger: userId,
            status: { $in: OPEN_BOOKING_STATUSES },
          }).select("status seats")
        : null;

    const favorites = userId
      ? await Favorite.find({
          user: userId,
          $or: [
            { kind: "ride", ride: ride._id },
            { kind: "driver", driver: ride.driver._id },
          ],
        })
          .select("kind")
          .lean()
      : [];

    return Response.json(
      {
        ride,
        reviews,
        reviewsCount,
        reliability,
        ratingBreakdown,
        viewerBooking,
        viewerFavorites: {
          ride: favorites.some((favorite) => favorite.kind === "ride"),
          driver: favorites.some((favorite) => favorite.kind === "driver"),
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error(error);

    return Response.json({ message: "حدث خطأ في الخادم" }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    await connectDB();

    // التحقق من تسجيل الدخول
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    const { id } = await params;
    if (!OBJECT_ID_PATTERN.test(id)) return notFound();

    // البحث عن الرحلة
    const ride = await Ride.findById(id);

    if (!ride) {
      return Response.json({ message: "الرحلة غير موجودة" }, { status: 404 });
    }

    // التأكد أن المستخدم هو صاحب الرحلة
    if (ride.driver.toString() !== userId) {
      return Response.json(
        { message: "غير مصرح لك بتعديل هذه الرحلة" },
        { status: 403 },
      );
    }

    // الرحلة الملغاة أو المكتملة سجل ثابت؛ تعديلها بعد التقييم يضلل الآخرين.
    if (ride.status !== "active") {
      return Response.json(
        { message: "لا يمكن تعديل رحلة ملغاة أو مكتملة" },
        { status: 400 },
      );
    }

    const body = await request.json();

    if (body.status === "cancelled") {
      const reason = validateCancelReason(body.cancelReason, "driver");

      if (reason.error) {
        return Response.json({ message: reason.error }, { status: 400 });
      }

      // ذرياً: إلغاءان متزامنان كانا يرسلان إشعارين لكل راكب.
      const cancelledRide = await Ride.findOneAndUpdate(
        { _id: ride._id, status: "active" },
        {
          $set: {
            status: "cancelled",
            cancelReason: reason.value,
            cancelledAt: new Date(),
          },
          $unset: { liveLocation: 1 },
        },
        { new: true },
      );

      if (!cancelledRide) {
        return Response.json(
          { message: "لا يمكن إلغاء هذه الرحلة" },
          { status: 400 },
        );
      }

      const reasonText =
        reason.value.code === "other"
          ? reason.value.note
          : DRIVER_CANCEL_REASONS[reason.value.code];

      await notifyRidePassengers(
        ride._id,
        "ride-cancelled",
        `تم إلغاء الرحلة من ${ride.from} إلى ${ride.to}. السبب: ${reasonText}`,
      );

      return Response.json({
        message: "تم إلغاء الرحلة وإشعار الركاب",
        ride: cancelledRide,
      });
    }

    // ==========================================
    // إكمال الرحلة
    // ==========================================

    if (body.status === "completed") {
      if (ride.status !== "active") {
        return Response.json(
          { message: "لا يمكن إكمال هذه الرحلة" },
          { status: 400 },
        );
      }

      // إكمال رحلة لم يحن موعدها يفتح باب التقييمات وعدّاد الرحلات للتلاعب.
      if (ride.date > new Date()) {
        return Response.json(
          { message: "لا يمكن إكمال الرحلة قبل موعد انطلاقها" },
          { status: 400 },
        );
      }

      // تغيير حالة الرحلة
      ride.status = "completed";

      await ride.save();
      await Ride.updateOne({ _id: ride._id }, { $unset: { liveLocation: 1 } });

      // تغيير حالة الحجوزات المقبولة إلى مكتملة
      const completedBookings = await Booking.updateMany(
        {
          ride: ride._id,
          status: "accepted",
        },
        {
          $set: {
            status: "completed",
          },
        },
      );

      // رحلة بلا ركاب لا تُحسب في رصيد السائق.
      if (completedBookings.modifiedCount > 0) {
        await User.findByIdAndUpdate(ride.driver, {
          $inc: {
            totalRides: 1,
          },
        });
      }

      // رفض طلبات الحجز التي بقيت معلقة
      await Booking.updateMany(
        {
          ride: ride._id,
          status: "pending",
        },
        {
          $set: {
            status: "rejected",
          },
        },
      );

      return Response.json(
        {
          message: "تم إكمال الرحلة بنجاح",
          ride,
        },
        { status: 200 },
      );
    }
    // ==========================================
    // تعديل بيانات الرحلة
    // ==========================================

    const validation = validateRideInput(body);

    if (validation.error) {
      return Response.json(
        {
          message: validation.error,
        },
        { status: 400 },
      );
    }

    const {
      from,
      to,
      date,
      seats: newSeats,
      price: newPrice,
      carType,
      carModel,
      carColor,
      fromLocation,
      toLocation,
      expectedArrival,
      tripType,
      returnDate,
      luggageLimit,
      notes,
      stops,
      stopPoints,
      womenOnly,
    } = validation.value;

    // عدد المقاعد المحجوزة حالياً
    const bookedSeats = ride.seats - ride.availableSeats;

    // لا يمكن جعل إجمالي المقاعد أقل من المقاعد المحجوزة
    if (newSeats < bookedSeats) {
      return Response.json(
        {
          message: `لا يمكن أن يكون عدد المقاعد أقل من المقاعد المحجوزة حالياً (${bookedSeats})`,
        },
        { status: 400 },
      );
    }

    // حساب المقاعد المتاحة الجديدة
    const newAvailableSeats = newSeats - bookedSeats;

    const placesChanged = ride.from !== from || ride.to !== to;

    // تحديث بيانات الرحلة
    ride.from = from;
    ride.to = to;
    ride.date = date;
    ride.seats = newSeats;
    ride.availableSeats = newAvailableSeats;
    ride.price = newPrice;
    ride.carType = carType;
    ride.carModel = carModel;
    ride.carColor = carColor;
    if (fromLocation && toLocation) {
      ride.fromLocation = fromLocation;
      ride.toLocation = toLocation;
    } else if (placesChanged) {
      // تغيّر اسم المكان دون إحداثيات جديدة: الإحداثيات القديمة لم تعد صحيحة.
      ride.fromLocation = undefined;
      ride.toLocation = undefined;
    }
    ride.notes = notes || "";
    ride.stops = stops || [];
    if (body.stops !== undefined) {
      ride.stopPoints = stopPoints || [];
    }
    if (body.expectedArrival !== undefined) {
      ride.expectedArrival = expectedArrival;
    }
    if (body.tripType !== undefined) {
      ride.tripType = tripType;
    }
    if (body.returnDate !== undefined) {
      ride.returnDate = returnDate;
    }
    if (body.luggageLimit !== undefined) {
      ride.luggageLimit = luggageLimit;
    }
    if (body.allowsSmoking !== undefined) {
      ride.allowsSmoking = Boolean(body.allowsSmoking);
    }
    if (body.allowsPets !== undefined) {
      ride.allowsPets = Boolean(body.allowsPets);
    }
    if (body.allowsMusic !== undefined) {
      ride.allowsMusic = Boolean(body.allowsMusic);
    }
    if (body.womenOnly !== undefined) {
      if (womenOnly && !ride.womenOnly) {
        const driver = await User.findById(userId).select("gender").lean();

        if (driver?.gender !== "female") {
          return Response.json(
            { message: "الرحلات النسائية تنشرها السائقات فقط" },
            { status: 403 },
          );
        }

        const openBookings = await Booking.find({
          ride: ride._id,
          status: { $in: OPEN_BOOKING_STATUSES },
        })
          .select("passenger")
          .populate("passenger", "gender")
          .lean();

        if (openBookings.some((b) => b.passenger?.gender !== "female")) {
          return Response.json(
            {
              message: "لا يمكن جعل الرحلة نسائية وفيها حجوزات لركاب غير إناث",
            },
            { status: 400 },
          );
        }
      }

      ride.womenOnly = Boolean(body.womenOnly);
    }
    if (body.bookingMode !== undefined) {
      ride.bookingMode =
        body.bookingMode === "automatic" ? "automatic" : "manual";
    }
    if (body.waitlistEnabled !== undefined) {
      ride.waitlistEnabled = Boolean(body.waitlistEnabled);
    }
    if (body.recurrence) {
      ride.recurrence = validation.value.recurrence;
    }

    await ride.save();
    await notifyRidePassengers(
      ride._id,
      "ride-updated",
      `تم تعديل تفاصيل الرحلة من ${ride.from} إلى ${ride.to}`,
    );

    return Response.json(
      {
        message: "تم تعديل الرحلة بنجاح",
        ride,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error(error);

    return Response.json({ message: "حدث خطأ في الخادم" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    await connectDB();

    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    const { id } = await params;
    if (!OBJECT_ID_PATTERN.test(id)) return notFound();

    const ride = await Ride.findById(id);

    if (!ride) {
      return Response.json({ message: "الرحلة غير موجودة" }, { status: 404 });
    }

    if (ride.driver.toString() !== userId) {
      return Response.json(
        { message: "غير مصرح لك بحذف هذه الرحلة" },
        { status: 403 },
      );
    }

    if (ride.status === "completed") {
      return Response.json(
        { message: "لا يمكن حذف رحلة مكتملة" },
        { status: 400 },
      );
    }

    const bookingsCount = await Booking.countDocuments({
      ride: ride._id,
      status: {
        $in: ["pending", "accepted"],
      },
    });

    if (bookingsCount > 0) {
      return Response.json(
        {
          message: "لا يمكن حذف الرحلة لأنها تحتوي على حجوزات أو طلبات حجز",
        },
        { status: 400 },
      );
    }

    await Ride.findByIdAndDelete(id);

    return Response.json({ message: "تم حذف الرحلة بنجاح" }, { status: 200 });
  } catch (error) {
    console.error(error);

    return Response.json({ message: "حدث خطأ في الخادم" }, { status: 500 });
  }
}
