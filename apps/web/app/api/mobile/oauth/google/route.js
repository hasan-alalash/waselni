import connectDB from "@/app/lib/db";
import { findOrCreateOAuthUser, publicUser } from "@/app/lib/accounts";
import { verifyGoogleIdToken } from "@/app/lib/googleIdToken";
import { createMobileSession } from "@/app/lib/mobileAuth";
import { enforceRateLimit } from "@/app/lib/security";
import { normalizeClientInfo } from "@waselni/shared/validation";

// الدخول بـ Google من التطبيق: التطبيق يحصل على idToken من Google مباشرة،
// ونحن نتحقق من توقيعه وجمهوره قبل إصدار توكناتنا.
export async function POST(request) {
  try {
    const rateLimitError = await enforceRateLimit(request, "mobile-login");
    if (rateLimitError) return rateLimitError;

    const body = await request.json();
    const profile = await verifyGoogleIdToken(body.idToken);

    if (!profile) {
      return Response.json(
        { message: "تعذر التحقق من حساب Google", code: "INVALID_GOOGLE_TOKEN" },
        { status: 401 },
      );
    }

    await connectDB();

    const { user, error } = await findOrCreateOAuthUser(profile);
    if (error) return error;

    return Response.json({
      message: "تم تسجيل الدخول بنجاح",
      user: publicUser(user),
      ...(await createMobileSession(user, normalizeClientInfo(body.client))),
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "حدث خطأ في الخادم", code: "SERVER_ERROR" },
      { status: 500 },
    );
  }
}
