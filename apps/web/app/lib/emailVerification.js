import User from "@/app/models/User";
import {
  EMAIL_CODE_TTL_MS,
  generateEmailCode,
  hashEmailCode,
} from "@/app/lib/emailCodes";
import { sendEmail } from "@/app/lib/mailer";
import { EMAIL_VERIFICATION_REQUIRED } from "@/app/lib/features";

// يحفظ رمزاً جديداً للمستخدم ويعيد دالة الإرسال ليستدعيها المسار بعد الاستجابة.
export async function issueEmailVerification(user) {
  const code = generateEmailCode();

  user.emailVerificationTokenHash = hashEmailCode(user._id, "verify", code);
  user.emailVerificationExpires = new Date(Date.now() + EMAIL_CODE_TTL_MS);
  user.emailVerificationAttempts = 0;
  await user.save();

  return {
    send: () =>
      sendEmail({
        to: user.email,
        subject: `${code} رمز تأكيد بريدك في وصلني`,
        text: [
          `مرحباً ${user.name}،`,
          `رمز تأكيد بريدك الإلكتروني في وصلني هو: ${code}`,
          "الرمز صالح لمدة 15 دقيقة. إذا لم تنشئ حساباً في وصلني فتجاهل هذه الرسالة.",
        ].join("\n\n"),
      }),
  };
}

export async function requireVerifiedEmail(userId) {
  if (!EMAIL_VERIFICATION_REQUIRED) {
    return null;
  }

  const user = await User.findById(userId).select("emailVerified").lean();

  if (user?.emailVerified) {
    return null;
  }

  return Response.json(
    {
      message: "أكّد بريدك الإلكتروني من صفحة الملف الشخصي أولاً",
      code: "EMAIL_NOT_VERIFIED",
    },
    { status: 403 },
  );
}
