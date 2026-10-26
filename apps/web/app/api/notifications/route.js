import connectDB from "@/app/lib/db";
import Notification from "@/app/models/Notification";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { validateSameOrigin } from "@/app/lib/security";

export async function GET(request) {
  try {
    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    const unreadCount = await Notification.countDocuments({
      recipient: userId,
      readAt: null,
    });

    // شريط التنقل يحتاج العدد فقط.
    if (new URL(request.url).searchParams.get("count") === "1") {
      return Response.json({ unreadCount });
    }

    const notifications = await Notification.find({ recipient: userId })
      .populate("ride", "from to date")
      .sort({ createdAt: -1 })
      .limit(50);

    return Response.json({ notifications, unreadCount });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر جلب الإشعارات" }, { status: 500 });
  }
}

// يعلّم كل إشعارات المستخدم كمقروءة.
export async function PATCH(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    await Notification.updateMany(
      { recipient: userId, readAt: null },
      { $set: { readAt: new Date() } },
    );

    return Response.json({ unreadCount: 0 });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر تحديث الإشعارات" }, { status: 500 });
  }
}
