import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { setSessionCookie } from "@/app/lib/auth";
import { validateLoginInput } from "@/app/lib/validation";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

// تُقارن كلمة المرور بها عند عدم وجود الحساب حتى يتساوى زمن الرد، فلا يكشف
// التوقيت أي البريدات مسجلة.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("waselni-dummy-password", 10);

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "login");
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

    const accountLimitError = await enforceRateLimit(request, "login-account", email);
    if (accountLimitError) return accountLimitError;

    const user = await User.findOne({ email });
    const isPasswordCorrect = await bcrypt.compare(
      password,
      user?.password || DUMMY_PASSWORD_HASH,
    );

    if (!user || !isPasswordCorrect) {
      return Response.json(
        {
          message: "البريد الإلكتروني أو كلمة المرور غير صحيحة",
        },
        {
          status: 401,
        },
      );
    }

    // تُفحص بعد كلمة المرور، وإلا كشفت أي كلمة مرور خاطئة أن الحساب موجود.
    if (user.status === "suspended") {
      return Response.json(
        { message: "تم تعليق هذا الحساب. تواصل مع الإدارة." },
        { status: 403 },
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
