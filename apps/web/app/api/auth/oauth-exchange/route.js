import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import connectDB from "@/app/lib/db";
import { authOptions } from "../../../../authOptions";
import { setSessionCookie } from "@/app/lib/auth";
import { findOrCreateOAuthUser, publicUser } from "@/app/lib/accounts";
import { validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const session = await getServerSession(authOptions);
    const email = session?.user?.email?.trim().toLowerCase();

    if (!email) {
      return Response.json(
        { message: "جلسة OAuth غير صالحة أو منتهية" },
        { status: 401 },
      );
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
    return Response.json(
      { message: "تعذر إكمال تسجيل الدخول الاجتماعي" },
      { status: 500 },
    );
  }
}
