import { after } from "next/server";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import {
  EMAIL_CODE_TTL_MS,
  generateEmailCode,
  hashEmailCode,
  isWithinResendCooldown,
} from "@/app/lib/emailCodes";
import { sendEmail } from "@/app/lib/mailer";
import { normalizeEmail } from "@waselni/shared/validation";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "email");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const email = normalizeEmail((await request.json()).email);

    if (!email) {
      return Response.json(
        { message: "البريد الإلكتروني مطلوب" },
        { status: 400 },
      );
    }

    // حد لكل بريد يمنع إغراق صاحبه برسائل الاستعادة من عناوين IP مختلفة.
    // يُطبق سواء وُجد الحساب أم لا، فلا يكشف رده شيئاً.
    const accountLimitError = await enforceRateLimit(request, "email-account", email);
    if (accountLimitError) return accountLimitError;

    const user = await User.findOne({ email });

    if (user && !isWithinResendCooldown(user.passwordResetExpires)) {
      const code = generateEmailCode();
      user.passwordResetTokenHash = hashEmailCode(user._id, "reset", code);
      user.passwordResetExpires = new Date(Date.now() + EMAIL_CODE_TTL_MS);
      user.passwordResetAttempts = 0;
      await user.save();

      // الإرسال بعد الاستجابة حتى لا يكشف زمن الرد وجود البريد من عدمه.
      after(() =>
        sendEmail({
          to: user.email,
          subject: `${code} رمز استعادة كلمة المرور في وصلني`,
          text: [
            `مرحباً ${user.name}،`,
            `رمز استعادة كلمة المرور لحسابك في وصلني هو: ${code}`,
            "الرمز صالح لمدة 15 دقيقة. إذا لم تطلب ذلك فتجاهل هذه الرسالة ولن يتغير شيء.",
          ].join("\n\n"),
        }),
      );
    }

    return Response.json({
      message: "إذا كان البريد مسجلاً فسيصلك رمز الاستعادة خلال لحظات",
    });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر معالجة الطلب" }, { status: 500 });
  }
}
