import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { setSessionCookie } from "@/app/lib/auth";
import { validateLoginInput } from "@/app/lib/validation";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(request, "login");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    const body = await request.json();

    const validation = validateLoginInput(body);

    if (validation.error) {
      return Response.json(
        {
          message: validation.error,
        },
        {
          status: 400,
        },
      );
    }

    const { email, password } = validation.value;

    const user = await User.findOne({ email });

    if (!user) {
      return Response.json(
        {
          message: "البريد الإلكتروني أو كلمة المرور غير صحيحة",
        },
        {
          status: 401,
        },
      );
    }

    if (user.status === "suspended") {
      return Response.json(
        { message: "تم تعليق هذا الحساب. تواصل مع الإدارة." },
        { status: 403 },
      );
    }

    const isPasswordCorrect = await bcrypt.compare(password, user.password);

    if (!isPasswordCorrect) {
      return Response.json(
        {
          message: "البريد الإلكتروني أو كلمة المرور غير صحيحة",
        },
        {
          status: 401,
        },
      );
    }

    const response = NextResponse.json(
      {
        message: "تم تسجيل الدخول بنجاح",
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
        },
      },
      {
        status: 200,
      },
    );

    return setSessionCookie(response, user);
  } catch (error) {
    console.error(error);

    return Response.json(
      {
        message: "حدث خطأ في الخادم",
      },
      {
        status: 500,
      },
    );
  }
}
