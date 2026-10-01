import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import Booking from "@/app/models/Booking";
import User from "@/app/models/User";
import { validateRideInput } from "@/app/lib/validation";
import { validateSameOrigin } from "@/app/lib/security";
import { notifyRidePassengers } from "@/app/lib/rideNotifications";

export async function GET(request, { params }) {
  try {
    await connectDB();

    const { id } = await params;

    const ride = await Ride.findById(id).populate(
      "driver",
      "name rating profileImage city",
    );

    if (!ride) {
      return Response.json({ message: "الرحلة غير موجودة" }, { status: 404 });
    }

    return Response.json({ ride }, { status: 200 });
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

    // لا يمكن تعديل رحلة ملغاة
    if (ride.status === "cancelled") {
      return Response.json(
        { message: "لا يمكن تعديل رحلة ملغاة" },
        { status: 400 },
      );
    }

    const body = await request.json();

    if (body.status === "cancelled") {
      if (ride.status !== "active") {
        return Response.json(
          { message: "لا يمكن إلغاء هذه الرحلة" },
          { status: 400 },
        );
      }

      ride.status = "cancelled";
      await ride.save();
      await notifyRidePassengers(
        ride._id,
        "ride-cancelled",
        `تم إلغاء الرحلة من ${ride.from} إلى ${ride.to}`,
      );

      return Response.json({ message: "تم إلغاء الرحلة وإشعار الركاب", ride });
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

      // تغيير حالة الرحلة
      ride.status = "completed";

      await ride.save();
      await User.findByIdAndUpdate(ride.driver, {
        $inc: {
          totalRides: 1,
        },
      });

      // تغيير حالة الحجوزات المقبولة إلى مكتملة
      await Booking.updateMany(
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
    }
    ride.notes = notes || "";
    ride.stops = stops || [];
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
