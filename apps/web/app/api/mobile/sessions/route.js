import connectDB from "@/app/lib/db";
import MobileSession from "@/app/models/MobileSession";
import { getAuthenticatedSession } from "@/app/lib/auth";
import { revokeMobileSessions } from "@/app/lib/mobileAuth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { apiError } from "@/app/lib/apiError";

function unauthenticated() {
  return Response.json(
    { message: "يجب تسجيل الدخول أولاً", code: "UNAUTHENTICATED" },
    { status: 401 },
  );
}

// «الأجهزة المسجّلة»: جلسات تطبيق الجوال الفعّالة، من الموقع أو التطبيق.
export async function GET() {
  try {
    await connectDB();
    const auth = await getAuthenticatedSession();

    if (!auth) return unauthenticated();

    const sessions = await MobileSession.find({
      user: auth.userId,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .select("deviceName platform appVersion lastUsedAt createdAt")
      .sort({ lastUsedAt: -1 })
      .lean();

    return Response.json({
      sessions: sessions.map((session) => ({
        ...session,
        current: session._id.toString() === auth.sessionId,
      })),
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر جلب الأجهزة", "SERVER_ERROR", 500);
  }
}

// ?id=<جلسة> يلغي جهازاً واحداً، و?others=1 يلغي كل الأجهزة عدا الحالي.
export async function DELETE(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "write");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const auth = await getAuthenticatedSession();

    if (!auth) return unauthenticated();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (searchParams.get("others") === "1") {
      await revokeMobileSessions(
        {
          user: auth.userId,
          ...(auth.sessionId ? { _id: { $ne: auth.sessionId } } : {}),
        },
        "user",
      );
      return Response.json({ message: "سُجّل الخروج من الأجهزة الأخرى" });
    }

    if (!/^[a-f\d]{24}$/i.test(id || "")) {
      return apiError("الجهاز غير موجود", "NOT_FOUND", 404);
    }

    await revokeMobileSessions({ _id: id, user: auth.userId }, "user");
    return Response.json({ message: "سُجّل الخروج من الجهاز" });
  } catch (error) {
    console.error(error);
    return apiError("تعذر تسجيل الخروج", "SERVER_ERROR", 500);
  }
}
