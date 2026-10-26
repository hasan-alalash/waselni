import connectDB from "@/app/lib/db";
import Booking from "@/app/models/Booking";
import Message from "@/app/models/Message";
import Notification from "@/app/models/Notification";
import { notify } from "@/app/lib/notify";
import { channels, publishAfter } from "@/app/lib/realtimePublish";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { blockedResponse, isBlockedBetween } from "@/app/lib/blocks";
import { normalizeMeetingPoint } from "@waselni/shared/validation";
import { afterCursor, pageOf, readPagination } from "@/app/lib/queryBuilders";
import { apiError } from "@/app/lib/apiError";

const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export async function GET(request, { params }) {
  return handleMessages(request, params, "read");
}

export async function POST(request, { params }) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const rateLimitError = await enforceRateLimit(request, "message");
  if (rateLimitError) return rateLimitError;

  return handleMessages(request, params, "write");
}

async function handleMessages(request, params, mode) {
  try {
    await connectDB();
    const userId = await getAuthenticatedUserId();
    const { id } = await params;

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    if (!/^[a-f\d]{24}$/i.test(id)) {
      return apiError("الحجز غير موجود", "NOT_FOUND", 404);
    }

    const booking = await Booking.findById(id).populate("ride", "driver");

    if (!booking || !booking.ride) {
      return apiError("الحجز غير موجود", "NOT_FOUND", 404);
    }

    const isPassenger = booking.passenger.toString() === userId;
    const isDriver = booking.ride.driver.toString() === userId;

    if (!isPassenger && !isDriver) {
      return apiError("غير مصرح لك بالمحادثة", "FORBIDDEN", 403);
    }

    if (!["accepted", "completed"].includes(booking.status)) {
      return apiError("تتاح المحادثة بعد قبول الحجز", "CHAT_NOT_AVAILABLE", 400);
    }

    // سجل المحادثة يبقى مقروءاً، لكن الحظر يمنع إرسال رسائل جديدة.
    if (
      mode === "write" &&
      (await isBlockedBetween(booking.passenger, booking.ride.driver))
    ) {
      return blockedResponse();
    }

    if (mode === "read") {
      const page = readPagination(new URL(request.url).searchParams);
      if (page.error) {
        return Response.json(
          { message: "رابط الصفحة التالية غير صالح", code: "INVALID_CURSOR" },
          { status: 400 },
        );
      }

      // فتح المحادثة يعلّم رسائل الطرف الآخر كمقروءة.
      const read = await Message.updateMany(
        { booking: id, recipient: userId, readAt: null },
        { readAt: new Date() },
      );
      // يحدّث ✓✓ عند المرسل فوراً.
      if (read.modifiedCount > 0) {
        publishAfter(channels.booking(id), "read", {});
      }

      if (!page.paginated) {
        const messages = await Message.find({ booking: id })
          .populate("sender", "name profileImage")
          .sort({ createdAt: 1 });
        return Response.json({ messages });
      }

      // الدفعات من الأحدث إلى الأقدم (التمرير للأعلى يجلب ما قبلها)،
      // وكل دفعة تُعاد بترتيب زمني تصاعدي للعرض مباشرة.
      const { items, nextCursor } = pageOf(
        await Message.find({
          booking: id,
          ...afterCursor("createdAt", page.cursor),
        })
          .populate("sender", "name profileImage")
          .sort({ createdAt: -1, _id: -1 })
          .limit(page.limit + 1),
        page.limit,
        "createdAt",
      );
      return Response.json({ messages: items.reverse(), nextCursor });
    }

    const input = await request.json();
    const location =
      input.location === undefined
        ? undefined
        : normalizeMeetingPoint(input.location);

    if (location === null) {
      return apiError("موقع نقطة الالتقاء غير صالح", "VALIDATION_FAILED", 400);
    }

    // رسالة الموقع تحمل وصفاً نصياً حتى تظهر مفهومة في قائمة المحادثات.
    const body = location
      ? `📍 نقطة الالتقاء${location.label ? `: ${location.label}` : ""}`
      : input.body;

    if (typeof body !== "string" || !body.trim() || body.trim().length > 2000) {
      return apiError("نص الرسالة غير صالح", "VALIDATION_FAILED", 400);
    }

    const clientId = input.clientId;
    if (
      clientId !== undefined &&
      (typeof clientId !== "string" || !CLIENT_ID_PATTERN.test(clientId))
    ) {
      return apiError("معرّف الرسالة غير صالح", "VALIDATION_FAILED", 400);
    }

    // إعادة إرسال رسالة وصلت فعلاً (ضاع الرد على شبكة ضعيفة): تُعاد كما هي.
    if (clientId) {
      const existing = await Message.findOne({
        sender: userId,
        booking: id,
        clientId,
      });
      if (existing) return Response.json({ message: existing });
    }

    const recipient = isPassenger ? booking.ride.driver : booking.passenger;
    let message;
    try {
      message = await Message.create({
        booking: id,
        ride: booking.ride._id,
        sender: userId,
        recipient,
        body: body.trim(),
        location,
        clientId: clientId || undefined,
      });
    } catch (createError) {
      // طلبان متزامنان بالمعرّف نفسه: الثاني يعيد ما حفظه الأول.
      if (createError?.code === 11000 && clientId) {
        const existing = await Message.findOne({
          sender: userId,
          booking: id,
          clientId,
        });
        if (existing) return Response.json({ message: existing });
      }
      throw createError;
    }

    // إشعار واحد غير مقروء لكل رحلة يكفي داخل التطبيق، أما Push فيصل مع كل
    // رسالة. نصه ثابت ولا يحتوي نص الرسالة (قد يظهر على شاشة مقفلة).
    const hasUnreadNotice = await Notification.exists({
      recipient,
      ride: booking.ride._id,
      type: "new-message",
      readAt: null,
    });

    await notify(recipient, {
      ride: booking.ride._id,
      type: "new-message",
      message: "لديك رسالة جديدة في محادثة الرحلة",
      inApp: !hasUnreadNotice,
    });

    // تنبيه فقط؛ الطرف الآخر يجلب الرسائل من الخادم فتُعلَّم مقروءة.
    publishAfter(channels.booking(id), "message", {
      id: message._id.toString(),
    });

    return Response.json({ message }, { status: 201 });
  } catch (error) {
    console.error(error);
    return apiError("تعذر معالجة المحادثة", "SERVER_ERROR", 500);
  }
}
