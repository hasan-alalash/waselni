
import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import User from "@/app/models/User";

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

    const rides = await Ride.find({
      driver: userId,
    })
      .populate(
        "driver",
        "name email rating"
      )
      .sort({ date: -1 });

    return Response.json(
      { rides },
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

