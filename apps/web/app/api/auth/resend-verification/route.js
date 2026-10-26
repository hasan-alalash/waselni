import { after } from "next/server";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { isWithinResendCooldown } from "@/app/lib/emailCodes";
import { issueEmailVerification } from "@/app/lib/emailVerification";
import { normalizeEmail } from "@waselni/shared/validation";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "email");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    // المستخدم المسجَّل يطلب الرمز لحسابه، والزائر القادم من صفحة التسجيل يرسل بريده.
    const body = await request.json().catch(() => ({}));
    const userId = await getAuthenticatedUserId();
    const email = normalizeEmail(body?.email);
    const user = userId
      ? await User.findById(userId)
      : email
        ? await User.findOne({ email })
        : null;

    if (!userId && !email) {
      return Response.json(
        { message: "البريد الإلكتروني مطلوب" },
        { status: 400 },
      );
    }

    // الرد نفسه سواء وُجد الحساب أم لا حتى لا يُكشف وجود البريد.
    const responseBody = {
      message: "إذا كان البريد مسجلاً فسيصلك رمز التأكيد خلال لحظات",
    };

    if (!userId) {
      const accountLimitError = await enforceRateLimit(
        request,
        "email-account",
        email,
      );
      if (accountLimitError) return accountLimitError;
    }

    if (!user || user.emailVerified) {
      return Response.json(responseBody);
    }

    if (isWithinResendCooldown(user.emailVerificationExpires)) {
      // للزائر يُرد بالرد العام؛ رسالة "انتظر" كانت تكشف أن البريد مسجل.
      if (!userId) return Response.json(responseBody);

      return Response.json(
        { message: "انتظر دقيقة قبل طلب رمز جديد" },
        { status: 429 },
      );
    }

    const verification = await issueEmailVerification(user);
    after(verification.send);

    return Response.json(responseBody);
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "تعذر إرسال رمز التأكيد" },
      { status: 500 },
    );
  }
}
