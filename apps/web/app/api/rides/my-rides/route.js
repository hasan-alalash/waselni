import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import User from "@/app/models/User";
import { afterCursor, pageOf, readPagination } from "@/app/lib/queryBuilders";
import { apiError } from "@/app/lib/apiError";

export async function GET(request) {
  try {
    await connectDB();

    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    const page = readPagination(new URL(request.url).searchParams);
    if (page.error) {
      return Response.json(
        { message: "رابط الصفحة التالية غير صالح", code: "INVALID_CURSOR" },
        { status: 400 },
      );
    }

    // مرتبة بموعد الرحلة، الأحدث أولاً.
    const query = Ride.find({
      driver: userId,
      ...afterCursor("date", page.cursor),
    })
      .populate("driver", "name email rating")
      .sort({ date: -1, _id: -1 });

    if (!page.paginated) {
      return Response.json({ rides: await query }, { status: 200 });
    }

    const { items, nextCursor } = pageOf(
      await query.limit(page.limit + 1),
      page.limit,
      "date",
    );
    return Response.json({ rides: items, nextCursor }, { status: 200 });
  } catch (error) {
    console.error(error);

    return apiError("حدث خطأ في الخادم", "SERVER_ERROR", 500);
  }
}
