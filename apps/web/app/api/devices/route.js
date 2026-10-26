import connectDB from "@/app/lib/db";
import DeviceToken from "@/app/models/DeviceToken";
import { getAuthenticatedSession } from "@/app/lib/auth";
import { isExpoPushToken } from "@/app/lib/push";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

const PLATFORMS = ["android", "ios", "other"];

function error(message, code, status) {
  return Response.json({ message, code }, { status });
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

/**
 * يسجّل توكن Push لجهاز التطبيق الحالي. يُستدعى بعد كل دخول وكلما تغيّر
 * التوكن. التوكن مربوط بجلسة الجوال: تسجيل الخروج أو إلغاء الجهاز يوقف إشعاراته.
 * { token: "ExponentPushToken[...]", platform, appVersion }
 */
export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "device");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const auth = await getAuthenticatedSession();

    if (!auth) {
      return error("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    if (auth.via !== "bearer" || !auth.sessionId) {
      return error("التسجيل متاح من التطبيق فقط", "MOBILE_ONLY", 403);
    }

    const body = await readBody(request);
    const token = typeof body.token === "string" ? body.token.trim() : "";

    if (!isExpoPushToken(token)) {
      return error("توكن الإشعارات غير صالح", "INVALID_PUSH_TOKEN", 400);
    }

    const platform = PLATFORMS.includes(body.platform) ? body.platform : "other";
    const appVersion =
      typeof body.appVersion === "string" ? body.appVersion.slice(0, 20) : "";

    // الجهاز نفسه قد ينتقل إلى حساب آخر: التوكن يتبع آخر من سجّله.
    await DeviceToken.findOneAndUpdate(
      { token },
      {
        $set: {
          user: auth.userId,
          session: auth.sessionId,
          provider: "expo",
          platform,
          appVersion,
          lastSeenAt: new Date(),
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
    // لكل جلسة توكن واحد؛ إعادة تثبيت التطبيق تعطي توكناً جديداً.
    await DeviceToken.deleteMany({
      session: auth.sessionId,
      token: { $ne: token },
    });

    return Response.json({ message: "تم تفعيل الإشعارات على هذا الجهاز" });
  } catch (err) {
    if (err?.code === 11000) {
      return Response.json({ message: "تم تفعيل الإشعارات على هذا الجهاز" });
    }
    console.error(err);
    return Response.json(
      { message: "تعذر تسجيل الجهاز للإشعارات" },
      { status: 500 },
    );
  }
}

// يوقف إشعارات هذا الجهاز ({ token }) أو كل أجهزة الجلسة الحالية بلا توكن.
export async function DELETE(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    await connectDB();
    const auth = await getAuthenticatedSession();

    if (!auth) {
      return error("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    const body = await readBody(request);
    const token = typeof body.token === "string" ? body.token.trim() : "";

    if (token) {
      await DeviceToken.deleteOne({ token, user: auth.userId });
    } else if (auth.sessionId) {
      await DeviceToken.deleteMany({ session: auth.sessionId });
    } else {
      return error("حدد توكن الجهاز", "INVALID_PUSH_TOKEN", 400);
    }

    return Response.json({ message: "تم إيقاف الإشعارات على هذا الجهاز" });
  } catch (err) {
    console.error(err);
    return Response.json(
      { message: "تعذر إيقاف إشعارات الجهاز" },
      { status: 500 },
    );
  }
}
