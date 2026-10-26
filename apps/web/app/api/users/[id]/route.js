import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import Review from "@/app/models/Review";
import Booking from "@/app/models/Booking";
import Favorite from "@/app/models/Favorite";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { getDriverReliability, getReviewBreakdown } from "@/app/lib/driverStats";

export async function GET(request, { params }) {
  try {
    await connectDB();

    const { id } = await params;

    if (!/^[a-f\d]{24}$/i.test(id)) {
      return Response.json({ message: "المستخدم غير موجود" }, { status: 404 });
    }

    const user = await User.findById(id).select(
      "name city bio profileImage rating totalRides createdAt isVerifiedDriver phoneVerified",
    );

    if (!user) {
      return Response.json({ message: "المستخدم غير موجود" }, { status: 404 });
    }

    const [
      reviews,
      tripsAsPassenger,
      reliability,
      ratingBreakdown,
      viewerId,
    ] = await Promise.all([
      Review.find({ reviewedUser: id })
        .populate("reviewer", "name")
        .populate("ride", "from to date")
        .sort({ createdAt: -1 }),
      Booking.countDocuments({ passenger: id, status: "completed" }),
      getDriverReliability(id),
      getReviewBreakdown(id),
      getAuthenticatedUserId(),
    ]);

    const following =
      viewerId && viewerId !== id
        ? Boolean(
            await Favorite.exists({ user: viewerId, kind: "driver", driver: id }),
          )
        : false;

    return Response.json(
      {
        user,
        reviews,
        reviewsCount: reviews.length,
        tripsAsPassenger,
        reliability,
        ratingBreakdown,
        following,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error(error);

    return Response.json({ message: "حدث خطأ في الخادم" }, { status: 500 });
  }
}
