import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { apiError } from "@/app/lib/apiError";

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
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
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
    return apiError("تعذر إرسال الطلب", "SERVER_ERROR", 500);
  }
}
