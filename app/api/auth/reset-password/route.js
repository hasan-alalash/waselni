import bcrypt from "bcryptjs";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { hashPasswordResetToken } from "@/app/lib/passwordReset";
import { validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    await connectDB();
    const { token, newPassword } = await request.json();

    if (
      typeof token !== "string" ||
      !token ||
      typeof newPassword !== "string" ||
      newPassword.length < 8
    ) {
      return Response.json(
        { message: "رمز الاستعادة وكلمة المرور الجديدة مطلوبان" },
        { status: 400 },
      );
    }

    const user = await User.findOne({
      passwordResetTokenHash: hashPasswordResetToken(token),
      passwordResetExpires: { $gt: new Date() },
    });

    if (!user) {
      return Response.json(
        { message: "رمز الاستعادة غير صالح أو منتهي" },
        { status: 400 },
      );
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.passwordResetTokenHash = "";
    user.passwordResetExpires = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    return Response.json({ message: "تمت استعادة كلمة المرور بنجاح" });
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "تعذر استعادة كلمة المرور" },
      { status: 500 },
    );
  }
}
