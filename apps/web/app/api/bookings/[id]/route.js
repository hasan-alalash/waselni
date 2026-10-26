import { after } from "next/server";
import connectDB from "@/app/lib/db";
import Booking from "@/app/models/Booking";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { notify } from "@/app/lib/notify";
import { channels, publishAfter } from "@/app/lib/realtimePublish";
import User from "@/app/models/User";
import { sendExternalNotification } from "@/app/lib/externalNotifications";
import { validateSameOrigin } from "@/app/lib/security";
import { validateCancelReason } from "@waselni/shared/validation";
import { PASSENGER_CANCEL_REASONS } from "@waselni/shared/cancelReasons";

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

    if (!/^[a-f\d]{24}$/i.test(id)) {
      return Response.json({ message: "الحجز غير موجود" }, { status: 404 });
    }

    const body = await request.json();
    const { status } = body;

    // التحقق من الحالة المطلوبة
    if (!["accepted", "rejected", "cancelled"].includes(status)) {
      return Response.json(
        { message: "حالة الحجز غير صحيحة" },
        { status: 400 },
      );
    }

    // البحث عن الحجز
    const booking = await Booking.findById(id);

    if (!booking) {
      return Response.json({ message: "الحجز غير موجود" }, { status: 404 });
    }

    // البحث عن الرحلة
    const ride = await Ride.findById(booking.ride);

    if (!ride) {
      return Response.json({ message: "الرحلة غير موجودة" }, { status: 404 });
    }

    // ==========================================
    // السائق يقبل أو يرفض طلب الحجز
    // ==========================================

    if (status === "accepted" || status === "rejected") {
      // يجب أن يكون الحجز ما زال pending
      if (!["pending", "waitlisted"].includes(booking.status)) {
        return Response.json(
          { message: "لا يمكن تعديل هذا الحجز" },
          { status: 400 },
        );
      }

      // لا يمكن تعديل حجز لرحلة غير نشطة
      if (
        ride.status !== "active" ||
        (status === "accepted" && ride.date <= new Date())
      ) {
        return Response.json(
          { message: "لا يمكن تعديل حجز لرحلة غير نشطة" },
          { status: 400 },
        );
      }

      // التأكد أن المستخدم هو صاحب الرحلة
      if (ride.driver.toString() !== userId) {
        return Response.json(
          { message: "غير مصرح لك بتعديل هذا الحجز" },
          { status: 403 },
        );
      }

      // ==========================================
      // قبول الحجز
      // ==========================================

      const previousStatus = booking.status;
      const claimedBooking = await Booking.findOneAndUpdate(
        { _id: id, status: previousStatus },
        { $set: { status } },
        { new: true },
      );

      if (!claimedBooking) {
        return Response.json(
          { message: "لا يمكن تعديل هذا الحجز" },
          { status: 409 },
        );
      }

      if (status === "accepted") {
        const updatedRide = await Ride.findOneAndUpdate(
          {
            _id: ride._id,
            status: "active",
            availableSeats: { $gte: booking.seats },
          },
          { $inc: { availableSeats: -booking.seats } },
          { new: true },
        );

        if (!updatedRide) {
          await Booking.findOneAndUpdate(
            { _id: id, status: "accepted" },
            { $set: { status: previousStatus } },
          );

          return Response.json(
            { message: "لم تعد هناك مقاعد كافية" },
            { status: 400 },
          );
        }
      }

      await Booking.updateOne(
        { _id: id },
        {
          $push: {
            statusHistory: {
              status,
              changedBy: userId,
            },
          },
        },
      );

      await notify(booking.passenger, {
        ride: ride._id,
        type: "booking-status",
        message: status === "accepted" ? "تم قبول حجزك" : "تم رفض طلب حجزك",
      });

      // البريد والرسائل القصيرة تُرسل بعد الرد حتى لا يتأخر رد السائق.
      after(async () => {
        const passenger = await User.findById(booking.passenger).select(
          "email phone privacy",
        );
        if (passenger) {
          await sendExternalNotification({
            email:
              passenger.privacy?.showEmail !== false ? passenger.email : "",
            phone: passenger.privacy?.showPhone === true ? passenger.phone : "",
            subject: "تحديث حالة الحجز",
            message:
              status === "accepted"
                ? "تم قبول حجزك في وصلني."
                : "تم رفض طلب حجزك في وصلني.",
          });
        }
      });

      return Response.json(
        {
          message:
            status === "accepted"
              ? "تم قبول الحجز بنجاح"
              : "تم رفض الحجز بنجاح",
          booking: claimedBooking,
        },
        { status: 200 },
      );
    }

    // ==========================================
    // الراكب يلغي الحجز
    // ==========================================

    if (status === "cancelled") {
      // التأكد أن المستخدم هو صاحب الحجز
      if (booking.passenger.toString() !== userId) {
        return Response.json(
          { message: "غير مصرح لك بإلغاء هذا الحجز" },
          { status: 403 },
        );
      }

      const reason = validateCancelReason(body.cancelReason, "passenger");

      if (reason.error) {
        return Response.json({ message: reason.error }, { status: 400 });
      }

      // الإلغاء يُحجز ذرياً: طلبات إلغاء متزامنة كانت تعيد المقاعد عدة مرات،
      // وحفظ نسخة قديمة كان يلغي قبولاً تم في نفس اللحظة دون إعادة مقاعده.
      const previousBooking = await Booking.findOneAndUpdate(
        {
          _id: id,
          passenger: userId,
          status: { $in: ["pending", "accepted", "waitlisted"] },
        },
        {
          $set: { status: "cancelled", cancelReason: reason.value },
          $push: { statusHistory: { status: "cancelled", changedBy: userId } },
        },
        { new: false },
      );

      if (!previousBooking) {
        return Response.json(
          { message: "لا يمكن إلغاء هذا الحجز" },
          { status: 400 },
        );
      }

      // المقاعد تعود فقط إن كان الحجز مقبولاً لحظة الإلغاء فعلاً.
      if (previousBooking.status === "accepted") {
        await Ride.findOneAndUpdate(
          { _id: ride._id, status: "active" },
          { $inc: { availableSeats: previousBooking.seats } },
        );
      }

      booking.status = "cancelled";
      booking.cancelReason = reason.value;

      const reasonText =
        reason.value.code === "other"
          ? reason.value.note
          : PASSENGER_CANCEL_REASONS[reason.value.code];

      await notify(ride.driver, {
        ride: ride._id,
        type: "booking-status",
        message: `قام الراكب بإلغاء حجزه. السبب: ${reasonText}`,
      });
      // تغلق المحادثة المفتوحة عند السائق فوراً.
      publishAfter(channels.booking(id), "booking", { status: "cancelled" });

      return Response.json(
        {
          message: "تم إلغاء الحجز بنجاح",
          booking,
        },
        { status: 200 },
      );
    }
  } catch (error) {
    console.error(error);

    return Response.json({ message: "حدث خطأ في الخادم" }, { status: 500 });
  }
}
