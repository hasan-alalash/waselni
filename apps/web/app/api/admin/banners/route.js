import mongoose from "mongoose";
import connectDB from "@/app/lib/db";
import ActivityLog from "@/app/models/ActivityLog";
import Banner from "@/app/models/Banner";
import { getAdminUser } from "@/app/lib/admin";
import { getBannerInterval } from "@/app/lib/banners";
import { deleteObject } from "@/app/lib/storage";
import {
  enforceRateLimit,
  getRequestId,
  validateSameOrigin,
} from "@/app/lib/security";
import { validateBannerInput } from "@waselni/shared/validation";
import { apiError } from "@/app/lib/apiError";

async function guard(request, { write = false } = {}) {
  if (write) {
    const originError = validateSameOrigin(request);
    if (originError) return { error: originError };

    const rateLimitError = await enforceRateLimit(request, "admin");
    if (rateLimitError) return { error: rateLimitError };
  }

  await connectDB();
  const admin = await getAdminUser();

  return admin
    ? { admin }
    : { error: apiError("غير مصرح لك", "FORBIDDEN", 403) };
}

function log(request, admin, action, banner) {
  return ActivityLog.create({
    actor: admin._id,
    action,
    resourceType: "banner",
    resourceId: banner._id,
    metadata: { requestId: getRequestId(request), target: banner.title },
  });
}

// صورة الشريحة تُحذف من التخزين حين تُستبدل أو تُحذف الشريحة.
function removeImage(imageUrl) {
  const name = imageUrl?.match(/^\/uploads\/(banner-[\w-]+\.\w+)$/)?.[1];
  if (!name) return Promise.resolve();

  return deleteObject(`uploads/${name}`).catch((error) =>
    console.error("[banners] تعذر حذف الصورة:", error.message),
  );
}

export async function GET(request) {
  try {
    const { error } = await guard(request);
    if (error) return error;

    const [banners, intervalSeconds] = await Promise.all([
      Banner.find().sort({ order: 1, createdAt: -1 }).limit(100).lean(),
      getBannerInterval(),
    ]);

    return Response.json({ banners, intervalSeconds });
  } catch (error) {
    console.error(error);
    return apiError("تعذر جلب الشرائح", "SERVER_ERROR", 500);
  }
}

export async function POST(request) {
  try {
    const { error, admin } = await guard(request, { write: true });
    if (error) return error;

    const validation = validateBannerInput(await request.json());

    if (validation.error) {
      return apiError(validation.error, "VALIDATION_FAILED", 400);
    }

    const banner = await Banner.create({
      ...validation.value,
      createdBy: admin._id,
    });
    await log(request, admin, "banner-create", banner);

    return Response.json({ message: "أُضيفت الشريحة", banner }, { status: 201 });
  } catch (error) {
    console.error(error);
    return apiError("تعذر إضافة الشريحة", "SERVER_ERROR", 500);
  }
}

// تعديل شريحة كاملة، أو تفعيلها/إيقافها فقط بإرسال { id, active }.
export async function PATCH(request) {
  try {
    const { error, admin } = await guard(request, { write: true });
    if (error) return error;

    const body = await request.json();

    if (!mongoose.Types.ObjectId.isValid(body.id)) {
      return apiError("المعرف غير صالح", "INVALID_ID", 400);
    }

    const existing = await Banner.findById(body.id);

    if (!existing) {
      return apiError("الشريحة غير موجودة", "NOT_FOUND", 404);
    }

    if (Object.keys(body).length === 2 && typeof body.active === "boolean") {
      existing.active = body.active;
      await existing.save();
      await log(
        request,
        admin,
        body.active ? "banner-enable" : "banner-disable",
        existing,
      );

      return Response.json({
        message: body.active ? "فُعّلت الشريحة" : "أُوقفت الشريحة",
        banner: existing,
      });
    }

    const validation = validateBannerInput(body);

    if (validation.error) {
      return apiError(validation.error, "VALIDATION_FAILED", 400);
    }

    const previousImage = existing.imageUrl;
    existing.set(validation.value);
    await existing.save();

    if (previousImage && previousImage !== existing.imageUrl) {
      await removeImage(previousImage);
    }

    await log(request, admin, "banner-update", existing);

    return Response.json({ message: "حُفظت الشريحة", banner: existing });
  } catch (error) {
    console.error(error);
    return apiError("تعذر حفظ الشريحة", "SERVER_ERROR", 500);
  }
}

export async function DELETE(request) {
  try {
    const { error, admin } = await guard(request, { write: true });
    if (error) return error;

    const { id } = await request.json();

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return apiError("المعرف غير صالح", "INVALID_ID", 400);
    }

    const banner = await Banner.findByIdAndDelete(id);

    if (!banner) {
      return apiError("الشريحة غير موجودة", "NOT_FOUND", 404);
    }

    await removeImage(banner.imageUrl);
    await log(request, admin, "banner-delete", banner);

    return Response.json({ message: "حُذفت الشريحة" });
  } catch (error) {
    console.error(error);
    return apiError("تعذر حذف الشريحة", "SERVER_ERROR", 500);
  }
}
