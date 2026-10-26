import crypto from "node:crypto";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { profileImagePattern } from "@waselni/shared/validation";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { deleteObject, putObject } from "@/app/lib/storage";
import {
  enforceRateLimit,
  hasValidImageSignature,
  rejectOversizedBody,
  validateSameOrigin,
} from "@/app/lib/security";
import { apiError } from "@/app/lib/apiError";

export const runtime = "nodejs";

// 5MB للصورة + هامش لحقول النموذج وحدوده.
const MAX_UPLOAD_BODY_BYTES = 5.5 * 1024 * 1024;

const allowedTypes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "upload");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    const sizeError = rejectOversizedBody(request, MAX_UPLOAD_BODY_BYTES);
    if (sizeError) return sizeError;

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file.arrayBuffer !== "function") {
      return apiError("ملف الصورة مطلوب", "VALIDATION_FAILED", 400);
    }

    if (!allowedTypes[file.type] || file.size > 5 * 1024 * 1024) {
      return apiError("الصورة يجب أن تكون JPG أو PNG أو WEBP أو GIF وبحجم أقصى 5MB", "VALIDATION_FAILED", 400);
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    if (!hasValidImageSignature(fileBuffer, file.type)) {
      return apiError("محتوى الصورة غير صالح", "VALIDATION_FAILED", 400);
    }

    const fileName = `profile-${userId}-${crypto.randomUUID()}${allowedTypes[file.type]}`;
    await putObject(`uploads/${fileName}`, fileBuffer);

    const profileImage = `/uploads/${fileName}`;
    const previous = await User.findByIdAndUpdate(userId, { profileImage })
      .select("profileImage")
      .lean();

    // الصورة السابقة تُحذف وإلا تراكمت الملفات مع كل رفع حتى يمتلئ القرص.
    // النمط الصارم يضمن حذف صورة هذا المستخدم فقط من مجلد الرفع.
    const previousName = previous?.profileImage?.match(
      profileImagePattern(userId),
    )?.[1];
    if (previousName) {
      await deleteObject(`uploads/${previousName}`).catch((error) =>
        console.error("[storage] تعذر حذف الصورة السابقة:", error.message),
      );
    }

    return Response.json({ message: "تم رفع الصورة بنجاح", profileImage });
  } catch (error) {
    console.error(error);
    return apiError("تعذر رفع الصورة", "SERVER_ERROR", 500);
  }
}
