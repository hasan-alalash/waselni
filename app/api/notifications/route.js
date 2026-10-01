import connectDB from "@/app/lib/db";
import Notification from "@/app/models/Notification";
import { getAuthenticatedUserId } from "@/app/lib/auth";

export async function GET() {
  try {
    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    const notifications = await Notification.find({ recipient: userId })
      .populate("ride", "from to date")
      .sort({ createdAt: -1 })
      .limit(50);

    return Response.json({ notifications });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر جلب الإشعارات" }, { status: 500 });
  }
}
