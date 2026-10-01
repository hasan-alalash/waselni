import mongoose from "mongoose";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import Block from "@/app/models/Block";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { validateSameOrigin } from "@/app/lib/security";

export async function POST(request, { params }) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  return updateBlock(request, params, "add");
}

export async function DELETE(request, { params }) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  return updateBlock(request, params, "remove");
}

async function updateBlock(request, params, action) {
  try {
    await connectDB();
    const userId = await getAuthenticatedUserId();
    const { id: blockedId } = await params;

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    if (!mongoose.Types.ObjectId.isValid(blockedId) || userId === blockedId) {
      return Response.json({ message: "المستخدم غير صالح" }, { status: 400 });
    }

    const blockedUser = await User.exists({ _id: blockedId });

    if (!blockedUser) {
      return Response.json({ message: "المستخدم غير موجود" }, { status: 404 });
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
    return Response.json({ message: "تعذر تحديث الحظر" }, { status: 500 });
  }
}
