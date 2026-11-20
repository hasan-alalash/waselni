import { after } from "next/server";
import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import SosAlert from "@/app/models/SosAlert";
import User from "@/app/models/User";
import { notify } from "@/app/lib/notify";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import {
  phoneMessagingConfigured,
  sendExternalNotification,
} from "@/app/lib/externalNotifications";
import {
  createTrackingLink,
  getRideParticipantRole,
  trackingUrl,
} from "@/app/lib/tracking";
import { apiError } from "@/app/lib/apiError";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

// قالب واتساب المعتمد للطوارئ إن ضُبط: {{1}} الاسم، {{2}} المسار، {{3}} الروابط.
// بدونه يُرسل النص الحر، وهو يصل في التجربة أو خلال 24 ساعة من رسالة المستلم.
function sosTemplate(user, ride, details) {
  const sid = process.env.TWILIO_WHATSAPP_SOS_TEMPLATE_SID;
  if (!sid) return undefined;

  return {
    sid,
    variables: {
      1: user.name,
      2: `${ride.from} إلى ${ride.to}`,
      3: details.replace(/\n/g, " | ") || "-",
    },
  };
}

function readLocation(value) {
  const lat = Number(value?.lat);
  const lng = Number(value?.lng);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return undefined;
  }

  const accuracy = Number(value?.accuracy);
  return {
    lat,
    lng,
    accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null,
  };
}

/**
 * زر الطوارئ: يسجّل الحالة للإدارة، ويرسل لجهة الطوارئ التي حددها المستخدم
 * رابط تتبع وموقعه. الاتصال بالشرطة يتم من الواجهة مباشرة (tel:) ولا ينتظر هذا الطلب.
 */
export async function POST(request, { params }) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "sos");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    const { id } = await params;

    if (!OBJECT_ID_PATTERN.test(id)) {
      return apiError("الرحلة غير موجودة", "NOT_FOUND", 404);
    }

    const ride = await Ride.findById(id).select(
      "driver status date expectedArrival from to",
    );

    if (!ride) {
      return apiError("الرحلة غير موجودة", "NOT_FOUND", 404);
    }

    const role = await getRideParticipantRole(ride, userId);

    if (!role) {
      return apiError("زر الطوارئ متاح لسائق الرحلة وركابها المقبولين", "FORBIDDEN", 403);
    }

    const body = await request.json().catch(() => ({}));
    const location = readLocation(body.location);

    const alert = await SosAlert.create({
      ride: ride._id,
      user: userId,
      role,
      location,
    });

    const [user, admins] = await Promise.all([
      User.findById(userId).select("name phone emergencyContact"),
      User.find({ role: "admin", status: { $ne: "suspended" } }).select(
        "_id email",
      ),
    ]);

    if (admins.length > 0) {
      await notify(
        admins.map((admin) => admin._id),
        {
          ride: ride._id,
          type: "sos",
          message: `🆘 طلب طوارئ من ${user?.name || "مستخدم"} في رحلة ${ride.from} إلى ${ride.to}`,
        },
      );
    }

    const contact = user?.emergencyContact;
    const hasContact = Boolean(contact?.phone);
    // لا نعد المستخدم بوصول التنبيه إن لم تكن هناك قناة رسائل مضبوطة أصلاً.
    const contactReachable = hasContact && phoneMessagingConfigured();
    // رابط التتبع يُنشأ هنا لا في after() حتى تعيده الواجهة للمستخدم فوراً.
    const shareUrl =
      ride.status === "active"
        ? trackingUrl(await createTrackingLink(ride, userId))
        : "";

    after(async () => {
      const mapLink = location
        ? `https://www.google.com/maps?q=${location.lat},${location.lng}`
        : "";
      const details = [
        mapLink && `الموقع: ${mapLink}`,
        shareUrl && `تتبّع الرحلة: ${shareUrl}`,
      ]
        .filter(Boolean)
        .join("\n");

      await Promise.all([
        hasContact &&
          sendExternalNotification({
            phone: contact.phone,
            whatsappTemplate: sosTemplate(user, ride, details),
            subject: "طلب طوارئ من وصلني",
            message: `${user.name} ضغط زر الطوارئ أثناء رحلة ${ride.from} إلى ${ride.to}.\n${details}`,
          }),
        ...admins.map((admin) =>
          sendExternalNotification({
            email: admin.email,
            subject: "🆘 طلب طوارئ في وصلني",
            message: `طلب طوارئ رقم ${alert._id} من ${user?.name} (${role === "driver" ? "سائق" : "راكب"}) في رحلة ${ride.from} إلى ${ride.to}.\n${details}`,
          }),
        ),
      ]);
    });

    return Response.json(
      {
        message: contactReachable
          ? `أُبلغت إدارة وصلني و${contact.name}`
          : hasContact
            ? `أُبلغت إدارة وصلني، لكن تعذر إبلاغ ${contact.name} الآن. اتصل به مباشرة`
            : "أُبلغت إدارة وصلني",
        trackingUrl: shareUrl,
        emergencyContact: contactReachable ? contact.name : "",
        emergencyContactNotified: contactReachable,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);
    return apiError("تعذر إرسال طلب الطوارئ. اتصل بالطوارئ مباشرة", "SERVER_ERROR", 500);
  }
}
