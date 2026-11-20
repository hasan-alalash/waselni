import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import Review from "@/app/models/Review";
import Booking from "@/app/models/Booking";
import Favorite from "@/app/models/Favorite";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import {
  getDriverReliability,
  getPassengerReliability,
  getReviewBreakdown,
} from "@/app/lib/driverStats";
import { apiError } from "@/app/lib/apiError";

export async function GET(request, { params }) {
  try {
    await connectDB();

    const { id } = await params;

    if (!/^[a-f\d]{24}$/i.test(id)) {
      return apiError("المستخدم غير موجود", "NOT_FOUND", 404);
    }

    const user = await User.findById(id).select(
      "name city bio profileImage rating totalRides createdAt isVerifiedDriver phoneVerified",
    );

    if (!user) {
      return apiError("المستخدم غير موجود", "NOT_FOUND", 404);
    }

    const [
      reviews,
      tripsAsPassenger,
      reliability,
      passengerReliability,
      ratingBreakdown,
      viewerId,
    ] = await Promise.all([
      Review.find({ reviewedUser: id })
        .populate("reviewer", "name")
        .populate("ride", "from to date")
        .sort({ createdAt: -1 }),
      Booking.countDocuments({ passenger: id, status: "completed" }),
      getDriverReliability(id),
      getPassengerReliability(id),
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
        passengerReliability,
        ratingBreakdown,
        following,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error(error);

    return apiError("حدث خطأ في الخادم", "SERVER_ERROR", 500);
  }
}
