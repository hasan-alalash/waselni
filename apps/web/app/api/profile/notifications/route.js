import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import {
  NOTIFICATION_CATEGORIES,
  normalizeNotificationPrefs,
} from "@waselni/shared/notificationPrefs";

function unauthenticated() {
  return Response.json(
    { message: "يجب تسجيل الدخول أولاً", code: "UNAUTHENTICATED" },
    { status: 401 },
  );
}

// تفضيلات إشعارات الهاتف: { prefs: { messages, bookings, alerts, announcements } }.
export async function GET() {
  try {
    await connectDB();
    const userId = await getAuthenticatedUserId();
    if (!userId) return unauthenticated();

    const user = await User.findById(userId).select("notificationPrefs").lean();

    return Response.json({
      prefs: normalizeNotificationPrefs(user?.notificationPrefs),
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "تعذر جلب إعدادات الإشعارات" },
      { status: 500 },
    );
  }
}

// يقبل بعض الفئات فقط ({ messages: false }) ويُبقي الباقي كما هو.
export async function PATCH(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "favorite");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();
    if (!userId) return unauthenticated();

    let body;
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const update = {};
    for (const key of Object.keys(NOTIFICATION_CATEGORIES)) {
      if (typeof body?.[key] === "boolean") {
        update[`notificationPrefs.${key}`] = body[key];
      }
    }

    if (Object.keys(update).length === 0) {
      return Response.json(
        { message: "لا توجد إعدادات لتحديثها", code: "INVALID_PREFS" },
        { status: 400 },
      );
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: update },
      { new: true },
    )
      .select("notificationPrefs")
      .lean();

    return Response.json({
      message: "تم حفظ إعدادات الإشعارات",
      prefs: normalizeNotificationPrefs(user?.notificationPrefs),
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "تعذر حفظ إعدادات الإشعارات" },
      { status: 500 },
    );
  }
}
