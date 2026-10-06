import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { profileImagePattern } from "@/app/lib/validation";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import {
  enforceRateLimit,
  hasValidImageSignature,
  rejectOversizedBody,
  validateSameOrigin,
} from "@/app/lib/security";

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

    const rateLimitError = enforceRateLimit(request, "upload");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    const sizeError = rejectOversizedBody(request, MAX_UPLOAD_BODY_BYTES);
    if (sizeError) return sizeError;

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file.arrayBuffer !== "function") {
      return Response.json({ message: "ملف الصورة مطلوب" }, { status: 400 });
    }

    if (!allowedTypes[file.type] || file.size > 5 * 1024 * 1024) {
      return Response.json(
        {
          message:
            "الصورة يجب أن تكون JPG أو PNG أو WEBP أو GIF وبحجم أقصى 5MB",
        },
        { status: 400 },
      );
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    if (!hasValidImageSignature(fileBuffer, file.type)) {
      return Response.json(
        { message: "محتوى الصورة غير صالح" },
        { status: 400 },
      );
    }

    const fileName = `profile-${userId}-${crypto.randomUUID()}${allowedTypes[file.type]}`;
    const uploadDirectory = path.join(process.cwd(), "public", "uploads");
    const filePath = path.join(uploadDirectory, fileName);

    await fs.mkdir(uploadDirectory, { recursive: true });
    await fs.writeFile(filePath, fileBuffer, { flag: "wx" });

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
      await fs.rm(path.join(uploadDirectory, previousName), { force: true });
    }

    return Response.json({ message: "تم رفع الصورة بنجاح", profileImage });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر رفع الصورة" }, { status: 500 });
  }
}
