import mongoose from "mongoose";
import connectDB from "@/app/lib/db";
import Report from "@/app/models/Report";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { validateSameOrigin } from "@/app/lib/security";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    await connectDB();
    const reporter = await getAuthenticatedUserId();
    const { reportedUserId, reason } = await request.json();

    if (!reporter) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    if (
      !mongoose.Types.ObjectId.isValid(reportedUserId) ||
      reporter === reportedUserId ||
      typeof reason !== "string" ||
      !reason.trim()
    ) {
      return Response.json(
        { message: "بيانات البلاغ غير صالحة" },
        { status: 400 },
      );
    }

    if (!(await User.exists({ _id: reportedUserId }))) {
      return Response.json({ message: "المستخدم غير موجود" }, { status: 404 });
    }

    await Report.create({
      reporter,
      reportedUser: reportedUserId,
      reason: reason.trim(),
    });

    return Response.json({ message: "تم إرسال البلاغ" }, { status: 201 });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر إرسال البلاغ" }, { status: 500 });
  }
}
