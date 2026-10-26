import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import Ride from "@/app/models/Ride";
import Booking from "@/app/models/Booking";

import { getAuthenticatedUserId } from "@/app/lib/auth";
import { countByPeriod, lastMonths } from "@/app/lib/stats";

const CHART_MONTHS = 6;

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

    const user = await User.findById(userId).select("name rating totalRides");

    if (!user) {
      return Response.json({ message: "المستخدم غير موجود" }, { status: 404 });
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

    const rideIds = userRides.map((ride) => ride._id);

    const pendingRequestsCount = await Booking.countDocuments({
      ride: { $in: rideIds },
      status: "pending",
    });

    const months = lastMonths(CHART_MONTHS);
    const since = new Date(`${months[0]}-01T00:00:00Z`);
    // هامش يوم قبل بداية الشهر لتغطية فرق المنطقة الزمنية.
    since.setUTCDate(since.getUTCDate() - 1);

    const [monthlyRides, monthlyBookings, completedRides, earnings, spending] =
      await Promise.all([
        countByPeriod(Ride, {
          match: { driver: user._id, status: { $ne: "cancelled" } },
          field: "date",
          since,
          unit: "month",
        }),
        countByPeriod(Booking, {
          match: {
            passenger: user._id,
            status: { $in: ["accepted", "completed"] },
          },
          since,
          unit: "month",
        }),
        Ride.countDocuments({ driver: userId, status: "completed" }),
        Booking.aggregate([
          {
            $match: {
              ride: { $in: rideIds },
              status: { $in: ["accepted", "completed"] },
            },
          },
          {
            $lookup: {
              from: Ride.collection.name,
              localField: "ride",
              foreignField: "_id",
              as: "ride",
            },
          },
          { $unwind: "$ride" },
          {
            $group: {
              _id: null,
              total: { $sum: { $multiply: ["$seats", "$ride.price"] } },
              seats: { $sum: "$seats" },
            },
          },
        ]),
        Booking.aggregate([
          {
            $match: {
              passenger: user._id,
              status: { $in: ["accepted", "completed"] },
            },
          },
          {
            $lookup: {
              from: Ride.collection.name,
              localField: "ride",
              foreignField: "_id",
              as: "ride",
            },
          },
          { $unwind: "$ride" },
          {
            $group: {
              _id: null,
              total: { $sum: { $multiply: ["$seats", "$ride.price"] } },
            },
          },
        ]),
      ]);

    return Response.json(
      {
        user,
        ridesCount,
        bookingsCount,
        pendingRequestsCount,
        insights: {
          completedRides,
          earnings: earnings[0]?.total || 0,
          passengers: earnings[0]?.seats || 0,
          spending: spending[0]?.total || 0,
          monthly: months.map((key) => ({
            key,
            rides: monthlyRides[key] || 0,
            bookings: monthlyBookings[key] || 0,
          })),
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error(error);

    return Response.json({ message: "حدث خطأ في الخادم" }, { status: 500 });
  }
}
