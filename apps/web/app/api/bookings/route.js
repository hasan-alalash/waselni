import { after } from "next/server";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import Booking from "@/app/models/Booking";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { requireVerifiedEmail } from "@/app/lib/emailVerification";
import { validateBookingInput } from "@waselni/shared/validation";
import { notify } from "@/app/lib/notify";
import { sendExternalNotification } from "@/app/lib/externalNotifications";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { blockedResponse, isBlockedBetween } from "@/app/lib/blocks";
import { afterCursor, pageOf, readPagination } from "@/app/lib/queryBuilders";
import { apiError } from "@/app/lib/apiError";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "booking");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    const verificationError = await requireVerifiedEmail(userId);
    if (verificationError) return verificationError;

    const body = await request.json();

    const validation = validateBookingInput(body);

    if (validation.error) {
      return apiError(validation.error, "VALIDATION_FAILED", 400);
    }

    const { rideId, seats } = validation.value;

    const ride = await Ride.findById(rideId);

    if (!ride) {
      return apiError("الرحلة غير موجودة", "NOT_FOUND", 404);
    }

    // الرحلة تبقى "active" حتى يكملها السائق، فيجب منع حجز رحلة انطلقت.
    if (ride.status !== "active" || ride.date <= new Date()) {
      return apiError("هذه الرحلة غير متاحة للحجز", "RIDE_NOT_BOOKABLE", 400);
    }

    if (ride.driver.toString() === userId) {
      return apiError("لا يمكنك حجز رحلتك الخاصة", "OWN_RIDE", 400);
    }

    if (await isBlockedBetween(userId, ride.driver)) {
      return blockedResponse();
    }

    if (ride.womenOnly) {
      const passenger = await User.findById(userId).select("gender").lean();

      if (passenger?.gender !== "female") {
        return Response.json(
          {
            message:
              passenger?.gender === ""
                ? "هذه رحلة نسائية. حدّد الجنس في ملفك الشخصي أولاً"
                : "هذه الرحلة مخصصة للنساء فقط",
            code: "WOMEN_ONLY",
          },
          { status: 403 },
        );
      }
    }

    const existingBooking = await Booking.findOne({
      ride: rideId,
      passenger: userId,
      status: { $in: ["pending", "accepted", "waitlisted", "completed"] },
    });

    if (existingBooking) {
      return apiError("لديك حجز قائم لهذه الرحلة", "BOOKING_EXISTS", 409);
    }

    let bookingStatus = "pending";
    // خسر هذا الطلب سباق المقاعد: القراءة أعلاه سبقت الخصم الذري لطلبات متزامنة.
    let lostSeatRace = false;

    if (ride.availableSeats >= seats && ride.bookingMode === "automatic") {
      const updatedRide = await Ride.findOneAndUpdate(
        {
          _id: ride._id,
          status: "active",
          availableSeats: { $gte: seats },
        },
        { $inc: { availableSeats: -seats } },
        { returnDocument: "after" },
      );

      if (updatedRide) {
        bookingStatus = "accepted";
      } else {
        lostSeatRace = true;
      }
    }

    // الرحلة الفورية الممتلئة لا تترك طلباً «معلقاً» بلا سائق يقبله: قائمة انتظار أو رفض.
    if (bookingStatus === "pending" && (ride.availableSeats < seats || lostSeatRace)) {
      if (!ride.waitlistEnabled) {
        return apiError("عدد المقاعد المطلوبة غير متوفر", "RIDE_FULL", 400);
      }
      bookingStatus = "waitlisted";
    }

    let booking;

    try {
      booking = await Booking.create({
        ride: rideId,
        passenger: userId,
        seats,
        status: bookingStatus,
        statusHistory: [{ status: bookingStatus, changedBy: userId }],
      });
    } catch (error) {
      // المقاعد خُصمت قبل إنشاء الحجز؛ فشل الإنشاء يجب أن يعيدها وإلا ضاعت.
      if (bookingStatus === "accepted") {
        await Ride.updateOne(
          { _id: ride._id },
          { $inc: { availableSeats: seats } },
        );
      }

      if (error?.code === 11000) {
        return apiError("لديك حجز قائم لهذه الرحلة", "BOOKING_EXISTS", 409);
      }

      throw error;
    }

    await notify(ride.driver, {
      ride: ride._id,
      type: "booking-created",
      message:
        bookingStatus === "accepted"
          ? "تم قبول حجز جديد تلقائياً لرحلتك"
          : bookingStatus === "waitlisted"
            ? "انضم راكب إلى قائمة انتظار رحلتك"
            : "لديك طلب حجز جديد بانتظار المراجعة",
    });

    // البريد والرسائل القصيرة تُرسل بعد الرد؛ انتظارها كان يؤخر الحجز ثانيتين.
    after(async () => {
      const driver = await User.findById(ride.driver).select(
        "email phone privacy",
      );
      if (driver) {
        await sendExternalNotification({
          email: driver.privacy?.showEmail !== false ? driver.email : "",
          phone: driver.privacy?.showPhone === true ? driver.phone : "",
          subject: "تحديث جديد على رحلتك",
          message: "لديك تحديث جديد متعلق بحجز على رحلتك في وصلني.",
        });
      }
    });

    return Response.json(
      {
        message:
          bookingStatus === "accepted"
            ? "تم قبول الحجز تلقائياً"
            : bookingStatus === "waitlisted"
              ? "تمت إضافتك إلى قائمة الانتظار"
              : "تم إرسال طلب الحجز بنجاح",
        booking,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);

    return apiError("حدث خطأ في الخادم", "SERVER_ERROR", 500);
  }
}

export async function GET(request) {
  try {
    await connectDB();

    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    const page = readPagination(new URL(request.url).searchParams);
    if (page.error) {
      return Response.json(
        { message: "رابط الصفحة التالية غير صالح", code: "INVALID_CURSOR" },
        { status: 400 },
      );
    }

    const query = Booking.find({
      passenger: userId,
      ...afterCursor("createdAt", page.cursor),
    })
      .populate({
        path: "ride",
        populate: {
          path: "driver",
          select:
            "name email phone rating privacy profileImage isVerifiedDriver",
        },
      })
      .sort({ createdAt: -1, _id: -1 });
    const docs = await (page.paginated ? query.limit(page.limit + 1) : query);
    const { items: bookings, nextCursor } = page.paginated
      ? pageOf(docs, page.limit, "createdAt")
      : { items: docs, nextCursor: undefined };

    for (const booking of bookings) {
      if (
        ["pending", "waitlisted", "rejected", "cancelled"].includes(
          booking.status,
        )
      ) {
        if (booking.ride?.driver) {
          booking.ride.driver.email = undefined;
          booking.ride.driver.phone = undefined;
        }
      } else if (booking.ride?.driver) {
        if (booking.ride.driver.privacy?.showEmail === false) {
          booking.ride.driver.email = undefined;
        }
        if (booking.ride.driver.privacy?.showPhone !== true) {
          booking.ride.driver.phone = undefined;
        }
      }

      // إعدادات خصوصية السائق تُستخدم هنا فقط ولا تُرسل للراكب.
      if (booking.ride?.driver) {
        booking.ride.driver.privacy = undefined;
      }
    }

    return Response.json({ bookings, nextCursor }, { status: 200 });
  } catch (error) {
    console.error(error);

    return apiError("حدث خطأ في الخادم", "SERVER_ERROR", 500);
  }
}
