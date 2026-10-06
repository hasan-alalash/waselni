import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import connectDB from "@/app/lib/db";
import { getAuthenticatedUserId, setSessionCookie } from "@/app/lib/auth";
import User from "@/app/models/User";
import {
  EMAIL_CODE_MAX_ATTEMPTS,
  isEmailCodeMatch,
} from "@/app/lib/emailCodes";
import { normalizeEmail } from "@/app/lib/validation";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(request, "login");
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
    const user = await User.findOne({ email });

    if (
      !user ||
      !user.passwordResetExpires ||
      user.passwordResetExpires <= new Date() ||
      user.passwordResetAttempts >= EMAIL_CODE_MAX_ATTEMPTS
    ) {
      return invalidResponse;
    }

    if (
      !isEmailCodeMatch(user.passwordResetTokenHash, user._id, "reset", code)
    ) {
      await User.updateOne(
        { _id: user._id },
        { $inc: { passwordResetAttempts: 1 } },
      );
      return invalidResponse;
    }

    // يُقرأ قبل رفع tokenVersion، وإلا سقطت الجلسة الحالية أيضاً.
    const sessionUserId = await getAuthenticatedUserId();

    user.password = await bcrypt.hash(newPassword, 10);
    user.passwordResetTokenHash = "";
    user.passwordResetExpires = null;
    user.passwordResetAttempts = 0;
    // وصول الرمز إلى البريد يثبت ملكيته.
    user.emailVerified = true;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    // من استعاد كلمة مروره من داخل حسابه يبقى مسجلاً على هذا الجهاز فقط،
    // وتسقط جلساته على الأجهزة الأخرى.
    const staysSignedIn = sessionUserId === user._id.toString();
    const response = NextResponse.json({
      message: "تمت استعادة كلمة المرور بنجاح",
      staysSignedIn,
    });

    return staysSignedIn ? setSessionCookie(response, user) : response;
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "تعذر استعادة كلمة المرور" },
      { status: 500 },
    );
  }
}
