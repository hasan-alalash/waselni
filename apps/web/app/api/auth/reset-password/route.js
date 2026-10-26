import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import connectDB from "@/app/lib/db";
import { getAuthenticatedUserId, setSessionCookie } from "@/app/lib/auth";
import User from "@/app/models/User";
import {
  EMAIL_CODE_MAX_ATTEMPTS,
  isEmailCodeMatch,
} from "@/app/lib/emailCodes";
import { normalizeEmail } from "@waselni/shared/validation";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "password");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const body = await request.json();
    const email = normalizeEmail(body.email);
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const { newPassword } = body;

    if (
      !email ||
      !/^\d{6}$/.test(code) ||
      typeof newPassword !== "string" ||
      newPassword.length < 8
    ) {
      return Response.json(
        {
          message:
            "أدخل البريد والرمز المكوّن من 6 أرقام وكلمة مرور من 8 أحرف على الأقل",
        },
        { status: 400 },
      );
    }

    const invalidResponse = Response.json(
      { message: "الرمز غير صحيح أو منتهي. اطلب رمزاً جديداً." },
      { status: 400 },
    );
    const accountLimitError = await enforceRateLimit(request, "code-account", email);
    if (accountLimitError) return accountLimitError;

    // تُحجز المحاولة ذرياً قبل مقارنة الرمز؛ القراءة ثم الزيادة في خطوتين كانت
    // تسمح لطلبات متزامنة كثيرة بتجاوز حد المحاولات الخمس.
    const user = await User.findOneAndUpdate(
      {
        email,
        passwordResetExpires: { $gt: new Date() },
        passwordResetAttempts: { $not: { $gte: EMAIL_CODE_MAX_ATTEMPTS } },
      },
      { $inc: { passwordResetAttempts: 1 } },
      { new: true },
    );

    if (
      !user ||
      !isEmailCodeMatch(user.passwordResetTokenHash, user._id, "reset", code)
    ) {
      return invalidResponse;
    }

    // يُقرأ قبل رفع tokenVersion، وإلا سقطت الجلسة الحالية أيضاً.
    const sessionUserId = await getAuthenticatedUserId();

    // الشرط على الهاش يجعل الرمز صالحاً لاستخدام واحد حتى مع طلبين متزامنين.
    const updatedUser = await User.findOneAndUpdate(
      { _id: user._id, passwordResetTokenHash: user.passwordResetTokenHash },
      {
        $set: {
          password: await bcrypt.hash(newPassword, 10),
          passwordResetTokenHash: "",
          passwordResetExpires: null,
          passwordResetAttempts: 0,
          // وصول الرمز إلى البريد يثبت ملكيته.
          emailVerified: true,
        },
        $inc: { tokenVersion: 1 },
      },
      { new: true },
    );

    if (!updatedUser) {
      return invalidResponse;
    }

    // من استعاد كلمة مروره من داخل حسابه يبقى مسجلاً على هذا الجهاز فقط،
    // وتسقط جلساته على الأجهزة الأخرى.
    const staysSignedIn = sessionUserId === user._id.toString();
    const response = NextResponse.json({
      message: "تمت استعادة كلمة المرور بنجاح",
      staysSignedIn,
    });

    return staysSignedIn ? setSessionCookie(response, updatedUser) : response;
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "تعذر استعادة كلمة المرور" },
      { status: 500 },
    );
  }
}
