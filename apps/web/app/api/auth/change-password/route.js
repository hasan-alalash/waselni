import bcrypt from "bcryptjs";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { NextResponse } from "next/server";
import { getAuthenticatedSession, setSessionCookie } from "@/app/lib/auth";
import {
  createMobileSession,
  revokeMobileSessions,
} from "@/app/lib/mobileAuth";
import MobileSession from "@/app/models/MobileSession";
import DeviceToken from "@/app/models/DeviceToken";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { apiError } from "@/app/lib/apiError";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "password");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const auth = await getAuthenticatedSession();
    const userId = auth?.userId;

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    const { currentPassword, newPassword } = await request.json();

    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      !currentPassword ||
      newPassword.length < 8
    ) {
      return apiError("كلمة المرور الحالية مطلوبة والجديدة 8 أحرف على الأقل", "VALIDATION_FAILED", 400);
    }

    const user = await User.findById(userId);
    const validPassword =
      user && (await bcrypt.compare(currentPassword, user.password));

    if (!validPassword) {
      return apiError("كلمة المرور الحالية غير صحيحة", "WRONG_PASSWORD", 400);
    }

    user.password = await bcrypt.hash(newPassword, 10);
    // يسجّل خروج كل الأجهزة الأخرى ويجدد جلسة الجهاز الحالي فقط.
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    // جلسات الجوال تسقط أيضاً. إن غُيّرت من التطبيق يأخذ هذا الجهاز توكنات جديدة.
    const current =
      auth.via === "bearer"
        ? await MobileSession.findById(auth.sessionId)
            .select("deviceName platform appVersion")
            .lean()
        : null;
    await revokeMobileSessions({ user: user._id }, "password");

    if (current) {
      const tokens = await createMobileSession(user, current);
      // توكن الإشعارات ينتقل مع الجهاز إلى جلسته الجديدة.
      await DeviceToken.updateMany(
        { session: auth.sessionId },
        { $set: { session: tokens.sessionId } },
      );
      return Response.json({
        message: "تم تغيير كلمة المرور بنجاح",
        ...tokens,
      });
    }

    return setSessionCookie(
      NextResponse.json({ message: "تم تغيير كلمة المرور بنجاح" }),
      user,
    );
  } catch (error) {
    console.error(error);
    return apiError("تعذر تغيير كلمة المرور", "SERVER_ERROR", 500);
  }
}
