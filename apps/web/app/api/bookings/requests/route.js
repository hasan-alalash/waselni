import connectDB from "@/app/lib/db";
import Booking from "@/app/models/Booking";
import Ride from "@/app/models/Ride";
import User from "@/app/models/User";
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

    const rideIds = await Ride.find({ driver: userId }).distinct("_id");

    const bookings = await Booking.find({ ride: { $in: rideIds } })
      .populate({
        path: "ride",
        populate: {
          path: "driver",
          select: "name email rating",
        },
      })
      .populate("passenger", "name email phone rating privacy profileImage")
      .sort({ createdAt: -1 });

    const driverBookings = bookings.filter((booking) => booking.ride !== null);

    for (const booking of driverBookings) {
      // بيانات التواصل تظهر للسائق فقط بعد قبول الراكب.
      if (
        ["pending", "waitlisted", "rejected", "cancelled"].includes(
          booking.status,
        )
      ) {
        if (booking.passenger) {
          booking.passenger.email = undefined;
          booking.passenger.phone = undefined;
        }
      } else if (booking.passenger) {
        if (booking.passenger.privacy?.showEmail === false) {
          booking.passenger.email = undefined;
        }
        if (booking.passenger.privacy?.showPhone !== true) {
          booking.passenger.phone = undefined;
        }
      }

      // إعدادات خصوصية الراكب تُستخدم هنا فقط ولا تُرسل للسائق.
      if (booking.passenger) {
        booking.passenger.privacy = undefined;
      }
    }

    return Response.json({ bookings: driverBookings }, { status: 200 });
  } catch (error) {
    console.error(error);

    return Response.json({ message: "حدث خطأ في الخادم" }, { status: 500 });
  }
}
