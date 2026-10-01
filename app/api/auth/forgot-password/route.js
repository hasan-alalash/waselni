import { after } from "next/server";
import connectDB from "@/app/lib/db";
import {
  isEmailDeliveryConfigured,
  sendExternalNotification,
} from "@/app/lib/externalNotifications";
import User from "@/app/models/User";
import { createPasswordResetToken } from "@/app/lib/passwordReset";
import { normalizeEmail } from "@/app/lib/validation";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(request, "login");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const email = normalizeEmail((await request.json()).email);
    const responseBody = {
      message:
        "إذا كان البريد مسجلاً، ستتوفر تعليمات استعادة كلمة المرور قريباً",
    };

    if (!email) {
      return Response.json(
        { message: "البريد الإلكتروني مطلوب" },
        { status: 400 },
      );
    }

    const user = await User.findOne({ email });

    if (user) {
      const reset = createPasswordResetToken();
      user.passwordResetTokenHash = reset.hash;
      user.passwordResetExpires = reset.expires;
      await user.save();

      const origin =
        process.env.APP_ORIGIN ||
        process.env.NEXTAUTH_URL ||
        new URL(request.url).origin;
      const resetUrl = `${origin}/reset-password?token=${reset.token}`;

      if (isEmailDeliveryConfigured()) {
        // الإرسال بعد الاستجابة حتى لا يكشف زمن الرد وجود البريد من عدمه.
        after(() =>
          sendExternalNotification({
            email: user.email,
            subject: "استعادة كلمة المرور في وصلني",
            message: [
              "وصلنا طلب لاستعادة كلمة المرور لحسابك في وصلني.",
              `افتح الرابط التالي خلال 15 دقيقة لتعيين كلمة مرور جديدة:\n${resetUrl}`,
              "إذا لم تطلب ذلك فتجاهل هذه الرسالة.",
            ].join("\n\n"),
          }),
        );
      } else if (process.env.NODE_ENV === "production") {
        console.error(
          "[forgot-password] RESEND_API_KEY و NOTIFICATION_FROM_EMAIL غير مضبوطين، لم يُرسل بريد الاستعادة",
        );
      }

      if (process.env.NODE_ENV !== "production") {
        responseBody.resetToken = reset.token;
      }
    }

    return Response.json(responseBody);
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر معالجة الطلب" }, { status: 500 });
  }
}
