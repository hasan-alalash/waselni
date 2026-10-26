import mongoose from "mongoose";
import connectDB from "@/app/lib/db";
import Report from "@/app/models/Report";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { normalizeReportCategory } from "@waselni/shared/validation";
import { apiError } from "@/app/lib/apiError";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "report");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const reporter = await getAuthenticatedUserId();
    const { reportedUserId, reason, category } = await request.json();

    if (!reporter) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    if (
      !mongoose.Types.ObjectId.isValid(reportedUserId) ||
      reporter === reportedUserId ||
      typeof reason !== "string" ||
      !reason.trim()
    ) {
      return apiError("بيانات البلاغ غير صالحة", "VALIDATION_FAILED", 400);
    }

    if (!(await User.exists({ _id: reportedUserId }))) {
      return apiError("المستخدم غير موجود", "NOT_FOUND", 404);
    }

    // بلاغ مفتوح واحد لكل شخص ضد نفس المستخدم يكفي الإدارة، والتكرار إغراق.
    if (
      await Report.exists({
        reporter,
        reportedUser: reportedUserId,
        status: "open",
      })
    ) {
      return apiError("لديك بلاغ قيد المراجعة ضد هذا المستخدم", "CONFLICT", 409);
    }

    await Report.create({
      reporter,
      reportedUser: reportedUserId,
      category: normalizeReportCategory(category),
      reason: reason.trim().slice(0, 1000),
    });

    return Response.json({ message: "تم إرسال البلاغ" }, { status: 201 });
  } catch (error) {
    console.error(error);
    return apiError("تعذر إرسال البلاغ", "SERVER_ERROR", 500);
  }
}
