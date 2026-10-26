import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import {
  EMAIL_CODE_MAX_ATTEMPTS,
  isEmailCodeMatch,
} from "@/app/lib/emailCodes";
import { normalizeEmail } from "@waselni/shared/validation";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "password");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const body = await request.json();
    const email = normalizeEmail(body.email);
    const code = typeof body.code === "string" ? body.code.trim() : "";

    if (!email || !/^\d{6}$/.test(code)) {
      return Response.json(
        { message: "أدخل البريد الإلكتروني والرمز المكوّن من 6 أرقام" },
        { status: 400 },
      );
    }

    const invalidResponse = Response.json(
      { message: "الرمز غير صحيح أو منتهي. اطلب رمزاً جديداً." },
      { status: 400 },
    );
    const accountLimitError = await enforceRateLimit(request, "code-account", email);
    if (accountLimitError) return accountLimitError;

    // حجز المحاولة ذرياً قبل المقارنة يمنع تجاوز حد المحاولات بطلبات متزامنة.
    // البريد المؤكد مسبقاً يأخذ نفس الرد العام حتى لا يُكشف وجود الحساب.
    const user = await User.findOneAndUpdate(
      {
        email,
        emailVerified: { $ne: true },
        emailVerificationExpires: { $gt: new Date() },
        emailVerificationAttempts: { $not: { $gte: EMAIL_CODE_MAX_ATTEMPTS } },
      },
      { $inc: { emailVerificationAttempts: 1 } },
      { new: true },
    );

    if (
      !user ||
      !isEmailCodeMatch(
        user.emailVerificationTokenHash,
        user._id,
        "verify",
        code,
      )
    ) {
      return invalidResponse;
    }

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          emailVerified: true,
          emailVerificationTokenHash: "",
          emailVerificationExpires: null,
          emailVerificationAttempts: 0,
        },
      },
    );

    return Response.json({ message: "تم تأكيد بريدك الإلكتروني بنجاح" });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر تأكيد البريد" }, { status: 500 });
  }
}
