import connectDB from "@/app/lib/db";
import RideAlert from "@/app/models/RideAlert";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { validateSameOrigin } from "@/app/lib/security";

const notFound = () =>
  Response.json({ message: "التنبيه غير موجود" }, { status: 404 });

async function authorize(request, params) {
  const originError = validateSameOrigin(request);
  if (originError) return { error: originError };

  await connectDB();
  const userId = await getAuthenticatedUserId();

  if (!userId) {
    return {
      error: Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      ),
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
      { new: true },
    );

    if (!alert) return notFound();

    return Response.json({
      message: alert.active ? "تم تفعيل التنبيه" : "تم إيقاف التنبيه",
      alert,
    });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر تحديث التنبيه" }, { status: 500 });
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
    return Response.json({ message: "تعذر حذف التنبيه" }, { status: 500 });
  }
}
