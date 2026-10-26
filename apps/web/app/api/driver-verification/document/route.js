import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { readDriverDocument } from "@/app/lib/driverDocuments";
import { apiError } from "@/app/lib/apiError";

export const runtime = "nodejs";

// صورة الرخصة تُعرض لصاحبها وللمدير فقط.
export async function GET(request) {
  try {
    await connectDB();
    const viewerId = await getAuthenticatedUserId();

    if (!viewerId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    const requestedId = new URL(request.url).searchParams.get("userId");
    const ownerId = requestedId || viewerId;

    if (!/^[a-f\d]{24}$/i.test(ownerId)) {
      return apiError("المعرف غير صالح", "INVALID_ID", 400);
    }

    if (ownerId !== viewerId) {
      const isAdmin = await User.exists({
        _id: viewerId,
        role: "admin",
        status: { $ne: "suspended" },
      });

      if (!isAdmin) {
        return apiError("غير مصرح لك", "FORBIDDEN", 403);
      }
    }

    const owner = await User.findById(ownerId)
      .select("driverVerification.licenseImage")
      .lean();
    const document = owner?.driverVerification?.licenseImage
      ? await readDriverDocument(owner.driverVerification.licenseImage)
      : null;

    if (!document) {
      return apiError("الملف غير موجود", "NOT_FOUND", 404);
    }

    return new Response(document.buffer, {
      headers: {
        "Content-Type": document.contentType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر جلب الملف", "SERVER_ERROR", 500);
  }
}
