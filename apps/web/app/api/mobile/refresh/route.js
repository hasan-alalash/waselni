import connectDB from "@/app/lib/db";
import { refreshMobileSession } from "@/app/lib/mobileAuth";
import { enforceRateLimit } from "@/app/lib/security";

const messages = {
  INVALID_REFRESH: "انتهت الجلسة. سجّل الدخول من جديد",
  TOKEN_REUSED: "أُوقفت الجلسة لحماية حسابك. سجّل الدخول من جديد",
  ACCOUNT_UNAVAILABLE: "تغيّرت كلمة المرور أو عُلّق الحساب. سجّل الدخول من جديد",
};

// يبدّل توكن التجديد بزوج جديد. التوكن القديم لا يعود صالحاً.
export async function POST(request) {
  try {
    const rateLimitError = await enforceRateLimit(request, "mobile-refresh");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    const { refreshToken } = await request.json();
    const result = await refreshMobileSession(refreshToken);

    if (result.error) {
      return Response.json(
        { message: messages[result.error], code: result.error },
        { status: 401 },
      );
    }

    return Response.json(result.tokens, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "حدث خطأ في الخادم", code: "SERVER_ERROR" },
      { status: 500 },
    );
  }
}
