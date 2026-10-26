import connectDB from "@/app/lib/db";
import Notification from "@/app/models/Notification";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { validateSameOrigin } from "@/app/lib/security";
import { afterCursor, pageOf, readPagination } from "@/app/lib/queryBuilders";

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

    const page = readPagination(new URL(request.url).searchParams);
    if (page.error) {
      return Response.json(
        { message: "رابط الصفحة التالية غير صالح", code: "INVALID_CURSOR" },
        { status: 400 },
      );
    }

    // بلا limit/cursor: آخر 50 كما يعرضها الموقع.
    const limit = page.paginated ? page.limit : 50;
    const docs = await Notification.find({
      recipient: userId,
      ...afterCursor("createdAt", page.cursor),
    })
      .populate("ride", "from to date")
      .sort({ createdAt: -1, _id: -1 })
      .limit(page.paginated ? limit + 1 : limit);

    if (!page.paginated) {
      return Response.json({ notifications: docs, unreadCount });
    }

    const { items, nextCursor } = pageOf(docs, limit, "createdAt");
    return Response.json({ notifications: items, unreadCount, nextCursor });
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
