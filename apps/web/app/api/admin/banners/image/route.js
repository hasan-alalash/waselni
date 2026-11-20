import crypto from "node:crypto";
import connectDB from "@/app/lib/db";
import { getAdminUser } from "@/app/lib/admin";
import { putObject } from "@/app/lib/storage";
import {
  enforceRateLimit,
  hasValidImageSignature,
  rejectOversizedBody,
  validateSameOrigin,
} from "@/app/lib/security";
import { apiError } from "@/app/lib/apiError";

export const runtime = "nodejs";

const MAX_UPLOAD_BODY_BYTES = 5.5 * 1024 * 1024;

const allowedTypes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

// رفع صورة شريحة. يعيد المسار الذي يُرسل لاحقاً مع بيانات الشريحة.
export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "upload");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    if (!(await getAdminUser())) {
      return apiError("غير مصرح لك", "FORBIDDEN", 403);
    }

    const sizeError = rejectOversizedBody(request, MAX_UPLOAD_BODY_BYTES);
    if (sizeError) return sizeError;

    const file = (await request.formData()).get("file");

    if (!file || typeof file.arrayBuffer !== "function") {
      return apiError("ملف الصورة مطلوب", "VALIDATION_FAILED", 400);
    }

    if (!allowedTypes[file.type] || file.size > 5 * 1024 * 1024) {
      return apiError(
        "الصورة يجب أن تكون JPG أو PNG أو WEBP أو GIF وبحجم أقصى 5MB",
        "VALIDATION_FAILED",
        400,
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    if (!hasValidImageSignature(buffer, file.type)) {
      return apiError("محتوى الصورة غير صالح", "VALIDATION_FAILED", 400);
    }

    const name = `banner-${crypto.randomUUID()}${allowedTypes[file.type]}`;
    await putObject(`uploads/${name}`, buffer);

    return Response.json({ imageUrl: `/uploads/${name}` });
  } catch (error) {
    console.error(error);
    return apiError("تعذر رفع الصورة", "SERVER_ERROR", 500);
  }
}
