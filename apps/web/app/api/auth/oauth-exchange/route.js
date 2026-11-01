import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import connectDB from "@/app/lib/db";
import { authOptions } from "../../../../authOptions";
import { setSessionCookie } from "@/app/lib/auth";
import { findOrCreateOAuthUser, publicUser } from "@/app/lib/accounts";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { apiError } from "@/app/lib/apiError";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "write");
    if (rateLimitError) return rateLimitError;

    const session = await getServerSession(authOptions);
    const email = session?.user?.email?.trim().toLowerCase();

    if (!email) {
      return apiError("جلسة OAuth غير صالحة أو منتهية", "UNAUTHENTICATED", 401);
    }

    await connectDB();

    const { user, error } = await findOrCreateOAuthUser({
      email,
      name: session.user.name,
      image: session.user.image,
    });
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
    return apiError("تعذر إكمال تسجيل الدخول الاجتماعي", "SERVER_ERROR", 500);
  }
}
