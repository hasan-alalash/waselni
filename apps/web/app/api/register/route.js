import { after, NextResponse } from "next/server";
import { setSessionCookie } from "@/app/lib/auth";
import { EMAIL_VERIFICATION_REQUIRED } from "@/app/lib/features";
import connectDB from "@/app/lib/db";
import { issueEmailVerification } from "@/app/lib/emailVerification";
import { publicUser, registerAccount } from "@/app/lib/accounts";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { apiError } from "@/app/lib/apiError";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "register");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    const { user, error } = await registerAccount(await request.json());
    if (error) return error;

    const payload = {
      message: "تم إنشاء الحساب بنجاح",
      verificationRequired: EMAIL_VERIFICATION_REQUIRED,
      user: publicUser(user),
    };

    if (EMAIL_VERIFICATION_REQUIRED) {
      const verification = await issueEmailVerification(user);
      after(verification.send);

      return Response.json(payload, { status: 201 });
    }

    // التأكيد موقوف: الحساب الجديد يدخل التطبيق مباشرة.
    return setSessionCookie(NextResponse.json(payload, { status: 201 }), user);
  } catch (error) {
    console.error(error);
    return apiError("حدث خطأ في الخادم", "SERVER_ERROR", 500);
  }
}
