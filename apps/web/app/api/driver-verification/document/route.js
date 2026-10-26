import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { readDriverDocument } from "@/app/lib/driverDocuments";

export const runtime = "nodejs";

// صورة الرخصة تُعرض لصاحبها وللمدير فقط.
export async function GET(request) {
  try {
    await connectDB();
    const viewerId = await getAuthenticatedUserId();

    if (!viewerId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    const requestedId = new URL(request.url).searchParams.get("userId");
    const ownerId = requestedId || viewerId;

    if (!/^[a-f\d]{24}$/i.test(ownerId)) {
      return Response.json({ message: "المعرف غير صالح" }, { status: 400 });
    }

    if (ownerId !== viewerId) {
      const isAdmin = await User.exists({
        _id: viewerId,
        role: "admin",
        status: { $ne: "suspended" },
      });

      if (!isAdmin) {
        return Response.json({ message: "غير مصرح لك" }, { status: 403 });
      }
    }

    const owner = await User.findById(ownerId)
      .select("driverVerification.licenseImage")
      .lean();
    const document = owner?.driverVerification?.licenseImage
      ? await readDriverDocument(owner.driverVerification.licenseImage)
      : null;

    if (!document) {
      return Response.json({ message: "الملف غير موجود" }, { status: 404 });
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
    return Response.json({ message: "تعذر جلب الملف" }, { status: 500 });
  }
}
