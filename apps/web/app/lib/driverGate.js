import User from "@/app/models/User";
import { apiError } from "@/app/lib/apiError";

// نشر الرحلات للسائق الموثّق فقط: رخصة قيادة وافقت عليها الإدارة. الرحلات
// المنشورة قبل هذا الشرط تبقى كما هي، والتعديل عليها غير مشروط.
export async function requireVerifiedDriver(userId) {
  const user = await User.findById(userId)
    .select("isVerifiedDriver driverVerification.status")
    .lean();

  if (user?.isVerifiedDriver || user?.driverVerification?.status === "approved") {
    return null;
  }

  const status = user?.driverVerification?.status || "none";
  const message =
    status === "pending"
      ? "طلب توثيق رخصتك قيد المراجعة. ستتمكن من نشر الرحلات فور الموافقة"
      : status === "rejected"
        ? "رُفض طلب توثيق رخصتك. أعد إرساله لتتمكن من نشر الرحلات"
        : "وثّق رخصة القيادة أولاً لتتمكن من نشر الرحلات";

  return apiError(message, "DRIVER_NOT_VERIFIED", 403);
}
