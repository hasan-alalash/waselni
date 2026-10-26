import connectDB from "@/app/lib/db";
import Booking from "@/app/models/Booking";
import Ride from "@/app/models/Ride";
import User from "@/app/models/User";
import { getAdminUser } from "@/app/lib/admin";
import { apiError } from "@/app/lib/apiError";

const PAGE_SIZE = 20;
const STATUSES = [
  "pending",
  "accepted",
  "waitlisted",
  "rejected",
  "cancelled",
  "completed",
];

export async function GET(request) {
  try {
    await connectDB();

    if (!(await getAdminUser())) {
      return apiError("غير مصرح لك", "FORBIDDEN", 403);
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page"), 10) || 1,
    );
    const filter = STATUSES.includes(status) ? { status } : {};

    const [total, bookings] = await Promise.all([
      Booking.countDocuments(filter),
      Booking.find(filter)
        .select("seats status createdAt")
        .populate({ path: "passenger", model: User, select: "name email" })
        .populate({ path: "ride", model: Ride, select: "from to date price" })
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE),
    ]);

    return Response.json({
      bookings,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر جلب الحجوزات", "SERVER_ERROR", 500);
  }
}
