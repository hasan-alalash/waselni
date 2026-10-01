import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { authOptions } from "../../../../authOptions";
import { setSessionCookie } from "@/app/lib/auth";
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

    let user = await User.findOne({ email });

    if (user?.status === "suspended") {
      return Response.json(
        { message: "تم تعليق هذا الحساب. تواصل مع الإدارة." },
        { status: 403 },
      );
    }

    if (!user) {
      user = await User.create({
        name: session.user.name || email.split("@")[0],
        email,
        password: await bcrypt.hash(`${email}-${crypto.randomUUID()}`, 10),
        profileImage: session.user.image || "",
        emailVerified: true,
      });
    } else if (
      !user.emailVerified ||
      (!user.profileImage && session.user.image)
    ) {
      if (!user.emailVerified) {
        // حساب محلي لم يُؤكَّد بريده قد يكون أنشأه شخص آخر؛ تُبطل كلمة مروره
        // وجلساته قبل تسليمه لمالك البريد الذي أكّده المزوّد.
        user.password = await bcrypt.hash(
          `${email}-${crypto.randomUUID()}`,
          10,
        );
        user.tokenVersion = (user.tokenVersion || 0) + 1;
        user.emailVerified = true;
      }
      user.profileImage = user.profileImage || session.user.image || "";
      await user.save();
    }

    const response = NextResponse.json({
      message: "تم تسجيل الدخول بنجاح",
      user: { id: user._id, name: user.name, email: user.email },
    });

    return setSessionCookie(response, user);
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "تعذر إكمال تسجيل الدخول الاجتماعي" },
      { status: 500 },
    );
  }
}
