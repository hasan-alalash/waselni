import mongoose from "mongoose";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import Block from "@/app/models/Block";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { apiError } from "@/app/lib/apiError";

export async function POST(request, { params }) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const rateLimitError = await enforceRateLimit(request, "write");
  if (rateLimitError) return rateLimitError;

  return updateBlock(request, params, "add");
}

export async function DELETE(request, { params }) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const rateLimitError = await enforceRateLimit(request, "write");
  if (rateLimitError) return rateLimitError;

  return updateBlock(request, params, "remove");
}

async function updateBlock(request, params, action) {
  try {
    await connectDB();
    const userId = await getAuthenticatedUserId();
    const { id: blockedId } = await params;

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    if (!mongoose.Types.ObjectId.isValid(blockedId) || userId === blockedId) {
      return apiError("المستخدم غير صالح", "VALIDATION_FAILED", 400);
    }

    const blockedUser = await User.exists({ _id: blockedId });

    if (!blockedUser) {
      return apiError("المستخدم غير موجود", "NOT_FOUND", 404);
    }

    if (action === "add") {
      await Block.updateOne(
        { blocker: userId, blocked: blockedId },
        { $setOnInsert: { blocker: userId, blocked: blockedId } },
        { upsert: true },
      );
      await User.findByIdAndUpdate(userId, {
        $addToSet: { blockedUsers: blockedId },
      });
    } else {
      await Block.deleteOne({ blocker: userId, blocked: blockedId });
      await User.findByIdAndUpdate(userId, {
        $pull: { blockedUsers: blockedId },
      });
    }

    return Response.json({
      message: action === "add" ? "تم حظر المستخدم" : "تم إلغاء حظر المستخدم",
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر تحديث الحظر", "SERVER_ERROR", 500);
  }
}
