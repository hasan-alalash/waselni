import bcrypt from "bcryptjs";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { NextResponse } from "next/server";
import { getAuthenticatedUserId, setSessionCookie } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "password");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    const { currentPassword, newPassword } = await request.json();

    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      !currentPassword ||
      newPassword.length < 8
    ) {
      return Response.json(
        { message: "كلمة المرور الحالية مطلوبة والجديدة 8 أحرف على الأقل" },
        { status: 400 },
      );
    }

    const user = await User.findById(userId);
    const validPassword =
      user && (await bcrypt.compare(currentPassword, user.password));

    if (!validPassword) {
      return Response.json(
        { message: "كلمة المرور الحالية غير صحيحة" },
        { status: 400 },
      );
    }

    user.password = await bcrypt.hash(newPassword, 10);
    // يسجّل خروج كل الأجهزة الأخرى ويجدد جلسة الجهاز الحالي فقط.
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    return setSessionCookie(
      NextResponse.json({ message: "تم تغيير كلمة المرور بنجاح" }),
      user,
    );
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "تعذر تغيير كلمة المرور" },
      { status: 500 },
    );
  }
}
