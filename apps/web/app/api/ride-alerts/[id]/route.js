import connectDB from "@/app/lib/db";
import RideAlert from "@/app/models/RideAlert";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { apiError } from "@/app/lib/apiError";

const notFound = () =>
  apiError("التنبيه غير موجود", "NOT_FOUND", 404);

async function authorize(request, params) {
  const originError = validateSameOrigin(request);
  if (originError) return { error: originError };

  const rateLimitError = await enforceRateLimit(request, "write");
  if (rateLimitError) return { error: rateLimitError };

  await connectDB();
  const userId = await getAuthenticatedUserId();

  if (!userId) {
    return {
      error: apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401),
    };
  }

  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) return { error: notFound() };

  return { userId, id };
}

// إيقاف التنبيه مؤقتاً أو إعادة تفعيله.
export async function PATCH(request, { params }) {
  try {
    const { error, userId, id } = await authorize(request, params);
    if (error) return error;

    const { active } = await request.json();
    const alert = await RideAlert.findOneAndUpdate(
      { _id: id, user: userId },
      { $set: { active: active === true } },
      { returnDocument: "after" },
    );

    if (!alert) return notFound();

    return Response.json({
      message: alert.active ? "تم تفعيل التنبيه" : "تم إيقاف التنبيه",
      alert,
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر تحديث التنبيه", "SERVER_ERROR", 500);
  }
}

export async function DELETE(request, { params }) {
  try {
    const { error, userId, id } = await authorize(request, params);
    if (error) return error;

    const result = await RideAlert.deleteOne({ _id: id, user: userId });

    if (result.deletedCount === 0) return notFound();

    return Response.json({ message: "تم حذف التنبيه" });
  } catch (error) {
    console.error(error);
    return apiError("تعذر حذف التنبيه", "SERVER_ERROR", 500);
  }
}
