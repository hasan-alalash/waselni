import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import Ride from "@/app/models/Ride";
import Booking from "@/app/models/Booking";

import { getAuthenticatedUserId } from "@/app/lib/auth";

export async function GET() {
  try {
    await connectDB();

    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 }
      );
    }

    const user = await User.findById(userId).select(
      "name rating totalRides"
    );

    if (!user) {
      return Response.json(
        { message: "المستخدم غير موجود" },
        { status: 404 }
      );
    }

    const ridesCount = await Ride.countDocuments({
      driver: userId,
    });

    const bookingsCount = await Booking.countDocuments({
      passenger: userId,
    });

    const userRides = await Ride.find({
      driver: userId,
    }).select("_id");

    const rideIds = userRides.map(
      (ride) => ride._id
    );

    const pendingRequestsCount =
      await Booking.countDocuments({
        ride: { $in: rideIds },
        status: "pending",
      });

    return Response.json(
      {
        user,
        ridesCount,
        bookingsCount,
        pendingRequestsCount,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(error);

    return Response.json(
      { message: "حدث خطأ في الخادم" },
      { status: 500 }
    );
  }
}