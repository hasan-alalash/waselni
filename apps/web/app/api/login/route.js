import { NextResponse } from "next/server";
import connectDB from "@/app/lib/db";
import { setSessionCookie } from "@/app/lib/auth";
import { checkPassword, parseLogin, publicUser } from "@/app/lib/accounts";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { apiError } from "@/app/lib/apiError";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "login");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    const parsed = parseLogin(await request.json());
    if (parsed.error) return parsed.error;

    const accountLimitError = await enforceRateLimit(
      request,
      "login-account",
      parsed.value.email,
    );
    if (accountLimitError) return accountLimitError;

    const { user, error } = await checkPassword(parsed.value);
    if (error) return error;

    return setSessionCookie(
      NextResponse.json({
        message: "تم تسجيل الدخول بنجاح",
        user: publicUser(user),
      }),
      user,
    );
  } catch (error) {
    console.error(error);
    return apiError("حدث خطأ في الخادم", "SERVER_ERROR", 500);
  }
}
