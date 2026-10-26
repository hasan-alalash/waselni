import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import User from "@/app/models/User";
import { getAdminUser } from "@/app/lib/admin";
import { escapeRegex } from "@waselni/shared/validation";
import { apiError } from "@/app/lib/apiError";

const PAGE_SIZE = 20;

export async function GET(request) {
  try {
    await connectDB();

    if (!(await getAdminUser())) {
      return apiError("غير مصرح لك", "FORBIDDEN", 403);
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const status = searchParams.get("status");
    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page"), 10) || 1,
    );
    const filter = {};

    if (q) {
      const pattern = { $regex: escapeRegex(q), $options: "i" };
      const driverIds = await User.find({
        $or: [{ name: pattern }, { email: pattern }],
      }).distinct("_id");

      filter.$or = [
        { from: pattern },
        { to: pattern },
        { driver: { $in: driverIds } },
      ];
    }

    if (["active", "completed", "cancelled"].includes(status)) {
      filter.status = status;
    }

    const [total, rides] = await Promise.all([
      Ride.countDocuments(filter),
      Ride.find(filter)
        .select("from to date status seats availableSeats price womenOnly")
        .populate("driver", "name email")
        .sort({ date: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE),
    ]);

    return Response.json({
      rides,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر جلب الرحلات", "SERVER_ERROR", 500);
  }
}
