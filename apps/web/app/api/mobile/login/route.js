import connectDB from "@/app/lib/db";
import { checkPassword, parseLogin, publicUser } from "@/app/lib/accounts";
import { createMobileSession } from "@/app/lib/mobileAuth";
import { enforceRateLimit } from "@/app/lib/security";
import { normalizeClientInfo } from "@waselni/shared/validation";

// دخول تطبيق الجوال: يعيد توكن وصول قصير وتوكن تجديد بدل ملف الارتباط.
export async function POST(request) {
  try {
    const rateLimitError = await enforceRateLimit(request, "mobile-login");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    const body = await request.json();
    const parsed = parseLogin(body);
    if (parsed.error) return parsed.error;

    const accountLimitError = await enforceRateLimit(
      request,
      "login-account",
      parsed.value.email,
    );
    if (accountLimitError) return accountLimitError;

    const { user, error } = await checkPassword(parsed.value);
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
