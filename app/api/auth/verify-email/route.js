import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import {
  EMAIL_CODE_MAX_ATTEMPTS,
  isEmailCodeMatch,
} from "@/app/lib/emailCodes";
import { normalizeEmail } from "@/app/lib/validation";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(request, "login");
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
    const user = await User.findOne({ email });

    if (!user) {
      return invalidResponse;
    }

    if (user.emailVerified) {
      return Response.json({ message: "بريدك الإلكتروني مؤكد مسبقاً" });
    }

    if (
      !user.emailVerificationExpires ||
      user.emailVerificationExpires <= new Date() ||
      user.emailVerificationAttempts >= EMAIL_CODE_MAX_ATTEMPTS
    ) {
      return invalidResponse;
    }

    if (
      !isEmailCodeMatch(
        user.emailVerificationTokenHash,
        user._id,
        "verify",
        code,
      )
    ) {
      await User.updateOne(
        { _id: user._id },
        { $inc: { emailVerificationAttempts: 1 } },
      );
      return invalidResponse;
    }

    user.emailVerified = true;
    user.emailVerificationTokenHash = "";
    user.emailVerificationExpires = null;
    user.emailVerificationAttempts = 0;
    await user.save();

    return Response.json({ message: "تم تأكيد بريدك الإلكتروني بنجاح" });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر تأكيد البريد" }, { status: 500 });
  }
}
