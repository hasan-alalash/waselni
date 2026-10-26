import { after } from "next/server";
import connectDB from "@/app/lib/db";
import { EMAIL_VERIFICATION_REQUIRED } from "@/app/lib/features";
import { issueEmailVerification } from "@/app/lib/emailVerification";
import { publicUser, registerAccount } from "@/app/lib/accounts";
import { createMobileSession } from "@/app/lib/mobileAuth";
import { enforceRateLimit } from "@/app/lib/security";
import { normalizeClientInfo } from "@waselni/shared/validation";

export async function POST(request) {
  try {
    const rateLimitError = await enforceRateLimit(request, "mobile-register");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    const body = await request.json();
    const { user, error } = await registerAccount(body);
    if (error) return error;

    const payload = {
      message: "تم إنشاء الحساب بنجاح",
      verificationRequired: EMAIL_VERIFICATION_REQUIRED,
      user: publicUser(user),
    };

    // عند فرض تأكيد البريد لا تُصدر توكنات حتى يُدخل المستخدم الرمز.
    if (EMAIL_VERIFICATION_REQUIRED) {
      const verification = await issueEmailVerification(user);
      after(verification.send);
      return Response.json(payload, { status: 201 });
    }

    return Response.json(
      {
        ...payload,
        ...(await createMobileSession(user, normalizeClientInfo(body.client))),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "حدث خطأ في الخادم", code: "SERVER_ERROR" },
      { status: 500 },
    );
  }
}
