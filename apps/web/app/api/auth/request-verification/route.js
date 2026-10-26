import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";

// المستخدم يطلب من الإدارة تأكيد بريده يدوياً (بدون رمز).
export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "email");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    await User.updateOne(
      {
        _id: userId,
        emailVerified: { $ne: true },
        emailVerificationRequestedAt: null,
      },
      { emailVerificationRequestedAt: new Date() },
    );

    return Response.json({ message: "أُرسل طلبك إلى الإدارة" });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر إرسال الطلب" }, { status: 500 });
  }
}
