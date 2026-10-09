import { after, NextResponse } from "next/server";
import { setSessionCookie } from "@/app/lib/auth";
import { EMAIL_VERIFICATION_REQUIRED } from "@/app/lib/features";
import connectDB from "@/app/lib/db";
import { issueEmailVerification } from "@/app/lib/emailVerification";
import User from "@/app/models/User";
import bcrypt from "bcryptjs";
import { validateRegisterInput } from "@/app/lib/validation";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "register");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    const body = await request.json();

    const validation = validateRegisterInput(body);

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

    const { name, email, password, phone, gender } = validation.value;

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return Response.json(
        {
          message: "البريد الإلكتروني مستخدم مسبقاً",
        },
        {
          status: 400,
        },
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      phone,
      gender,
      privacy: {
        showEmail: true,
        showPhone: false,
      },
    });

    const payload = {
      message: "تم إنشاء الحساب بنجاح",
      verificationRequired: EMAIL_VERIFICATION_REQUIRED,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    };

    if (EMAIL_VERIFICATION_REQUIRED) {
      const verification = await issueEmailVerification(user);
      after(verification.send);

      return Response.json(payload, { status: 201 });
    }

    // التأكيد موقوف: الحساب الجديد يدخل التطبيق مباشرة.
    return setSessionCookie(NextResponse.json(payload, { status: 201 }), user);
  } catch (error) {
    console.error(error);

    if (error?.code === 11000) {
      return Response.json(
        {
          message: "البريد الإلكتروني مستخدم مسبقاً",
        },
        {
          status: 409,
        },
      );
    }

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
