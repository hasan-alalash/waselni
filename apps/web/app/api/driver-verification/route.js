import crypto from "node:crypto";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import {
  deleteDriverDocument,
  saveDriverDocument,
} from "@/app/lib/driverDocuments";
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
};

function readText(formData, key, maxLength) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "upload");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    const user = await User.findById(userId);

    if (["pending", "approved"].includes(user.driverVerification?.status)) {
      return Response.json(
        {
          message:
            user.driverVerification.status === "approved"
              ? "حسابك موثّق مسبقاً"
              : "طلبك قيد المراجعة حالياً",
        },
        { status: 409 },
      );
    }

    const sizeError = rejectOversizedBody(request, MAX_UPLOAD_BODY_BYTES);
    if (sizeError) return sizeError;

    const formData = await request.formData();
    const licenseNumber = readText(formData, "licenseNumber", 40);
    const vehicle = {
      type: readText(formData, "carType", 60),
      model: readText(formData, "carModel", 60),
      color: readText(formData, "carColor", 40),
      plate: readText(formData, "plateNumber", 20),
    };
    const file = formData.get("licenseImage");

    if (
      !licenseNumber ||
      !vehicle.type ||
      !vehicle.model ||
      !vehicle.color ||
      !vehicle.plate
    ) {
      return Response.json(
        { message: "أدخل رقم الرخصة وبيانات السيارة ورقم اللوحة" },
        { status: 400 },
      );
    }

    if (!file || typeof file.arrayBuffer !== "function") {
      return Response.json(
        { message: "صورة رخصة القيادة مطلوبة" },
        { status: 400 },
      );
    }

    if (!allowedTypes[file.type] || file.size > 5 * 1024 * 1024) {
      return Response.json(
        { message: "الصورة يجب أن تكون JPG أو PNG أو WEBP وبحجم أقصى 5MB" },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    if (!hasValidImageSignature(buffer, file.type)) {
      return Response.json(
        { message: "محتوى الصورة غير صالح" },
        { status: 400 },
      );
    }

    const fileName = `license-${userId}-${crypto.randomUUID()}${allowedTypes[file.type]}`;
    const previousFile = user.driverVerification?.licenseImage;

    await saveDriverDocument(fileName, buffer);

    user.vehicle = vehicle;
    user.driverVerification = {
      status: "pending",
      licenseNumber,
      licenseImage: fileName,
      note: "",
      submittedAt: new Date(),
      reviewedAt: null,
    };
    await user.save();
    await deleteDriverDocument(previousFile);

    return Response.json(
      { message: "تم إرسال طلب التوثيق وسيراجعه فريق وصلني" },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "تعذر إرسال طلب التوثيق" },
      { status: 500 },
    );
  }
}
