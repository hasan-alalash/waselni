import connectDB from "@/app/lib/db";
import Booking from "@/app/models/Booking";
import Review from "@/app/models/Review";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { apiError } from "@/app/lib/apiError";

const MAX_PENDING = 50;

// التقييمات التي ينتظرها المستخدم: ركاب رحلاته المكتملة كسائق، وسائقو رحلاته
// المكتملة كراكب، ممن لم يقيّمهم بعد. الأحدث أولاً.
export async function GET() {
  try {
    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    const [asPassenger, driverRides, given] = await Promise.all([
      Booking.find({ passenger: userId, status: "completed" })
        .sort({ updatedAt: -1 })
        .limit(MAX_PENDING * 2)
        .populate({
          path: "ride",
          select: "from to date driver",
          populate: { path: "driver", select: "name profileImage" },
        })
        .lean(),
      Ride.find({ driver: userId, status: "completed" })
        .sort({ date: -1 })
        .limit(MAX_PENDING)
        .select("from to date")
        .lean(),
      Review.find({ reviewer: userId }).select("ride reviewedUser").lean(),
    ]);

    const reviewed = new Set(
      given.map((review) => `${review.ride}:${review.reviewedUser}`),
    );

    const driverBookings = driverRides.length
      ? await Booking.find({
          ride: { $in: driverRides.map((ride) => ride._id) },
          status: "completed",
        })
          .populate("passenger", "name profileImage")
          .lean()
      : [];
    const rideById = new Map(driverRides.map((ride) => [String(ride._id), ride]));

    const pending = [
      // قيّم السائق (الراكب يضيف تفاصيل الوقت والقيادة والنظافة).
      ...asPassenger
        .filter((booking) => booking.ride?.driver)
        .map((booking) => ({
          rideId: booking.ride._id,
          from: booking.ride.from,
          to: booking.ride.to,
          date: booking.ride.date,
          asPassenger: true,
          user: booking.ride.driver,
        })),
      // قيّم الراكب.
      ...driverBookings
        .filter((booking) => booking.passenger && rideById.has(String(booking.ride)))
        .map((booking) => {
          const ride = rideById.get(String(booking.ride));
          return {
            rideId: ride._id,
            from: ride.from,
            to: ride.to,
            date: ride.date,
            asPassenger: false,
            user: booking.passenger,
          };
        }),
    ]
      .filter((item) => !reviewed.has(`${item.rideId}:${item.user._id}`))
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, MAX_PENDING);

    return Response.json({ pending });
  } catch (error) {
    console.error(error);
    return apiError("حدث خطأ في الخادم", "SERVER_ERROR", 500);
  }
}
