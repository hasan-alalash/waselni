import mongoose from "mongoose";
import connectDB from "@/app/lib/db";
import ActivityLog from "@/app/models/ActivityLog";
import Booking from "@/app/models/Booking";
import Report from "@/app/models/Report";
import Review from "@/app/models/Review";
import Ride from "@/app/models/Ride";
import User from "@/app/models/User";
import { getAdminUser } from "@/app/lib/admin";
import { enforceRateLimit, getRequestId, validateSameOrigin } from "@/app/lib/security";

export async function GET() {
  try {
    await connectDB();
    const admin = await getAdminUser();

    if (!admin) {
      return Response.json({ message: "غير مصرح لك" }, { status: 403 });
    }

    const [users, rides, bookings, reports, reviews, revenue, recentActivity] =
      await Promise.all([
        User.countDocuments(),
        Ride.countDocuments(),
        Booking.countDocuments(),
        Report.countDocuments({ status: "open" }),
        Review.countDocuments(),
        Booking.aggregate([
          { $match: { status: { $in: ["accepted", "completed"] } } },
          {
            $lookup: {
              from: "rides",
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
        ActivityLog.find()
          .populate("actor", "name email")
          .sort({ createdAt: -1 })
          .limit(30),
      ]);

    const [
      recentUsers,
      recentRides,
      recentBookings,
      openReports,
      recentReviews,
    ] = await Promise.all([
      User.find()
        .select("name email role status createdAt")
        .sort({ createdAt: -1 })
        .limit(20),
      Ride.find()
        .populate("driver", "name email")
        .sort({ createdAt: -1 })
        .limit(20),
      Booking.find()
        .populate("passenger", "name email")
        .populate("ride", "from to date price")
        .sort({ createdAt: -1 })
        .limit(20),
      Report.find({ status: "open" })
        .populate("reporter reportedUser", "name email")
        .sort({ createdAt: -1 })
        .limit(20),
      Review.find()
        .populate("reviewer reviewedUser", "name email")
        .sort({ createdAt: -1 })
        .limit(20),
    ]);

    const blockedUsers = await User.find({
      blockedUsers: { $exists: true, $not: { $size: 0 } },
    })
      .select("name email blockedUsers")
      .populate("blockedUsers", "name email");

    return Response.json({
      stats: {
        users,
        rides,
        bookings,
        reports,
        reviews,
        revenue: revenue[0]?.total || 0,
      },
      recentUsers,
      recentRides,
      recentBookings,
      openReports,
      recentReviews,
      blockedUsers,
      recentActivity,
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "تعذر تحميل لوحة المدير" },
      { status: 500 },
    );
  }
}

export async function PATCH(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(request, "admin");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const admin = await getAdminUser();

    if (!admin) {
      return Response.json({ message: "غير مصرح لك" }, { status: 403 });
    }

    const { resource, id, action } = await request.json();

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return Response.json({ message: "المعرف غير صالح" }, { status: 400 });
    }

    let result;
    if (
      resource === "user" &&
      ["suspend", "activate", "delete"].includes(action)
    ) {
      if (id === admin._id.toString()) {
        return Response.json(
          { message: "لا يمكنك تعديل حسابك من هنا" },
          { status: 400 },
        );
      }
      if (action === "delete") result = await User.findByIdAndDelete(id);
      else
        result = await User.findByIdAndUpdate(
          id,
          { status: action === "suspend" ? "suspended" : "active" },
          { new: true },
        );
    } else if (resource === "ride" && ["cancel", "delete"].includes(action)) {
      if (action === "delete") result = await Ride.findByIdAndDelete(id);
      else
        result = await Ride.findByIdAndUpdate(
          id,
          { status: "cancelled" },
          { new: true },
        );
    } else if (
      resource === "booking" &&
      ["reject", "cancel"].includes(action)
    ) {
      result = await Booking.findByIdAndUpdate(
        id,
        {
          status: action === "reject" ? "rejected" : "cancelled",
          $push: {
            statusHistory: {
              status: action === "reject" ? "rejected" : "cancelled",
              changedBy: admin._id,
            },
          },
        },
        { new: true },
      );
    } else if (
      resource === "report" &&
      ["reviewed", "dismissed"].includes(action)
    ) {
      result = await Report.findByIdAndUpdate(
        id,
        { status: action },
        { new: true },
      );
    } else if (resource === "review" && action === "delete") {
      result = await Review.findByIdAndDelete(id);
    } else {
      return Response.json({ message: "الإجراء غير صالح" }, { status: 400 });
    }

    if (!result) {
      return Response.json({ message: "العنصر غير موجود" }, { status: 404 });
    }

    await ActivityLog.create({
      actor: admin._id,
      action,
      resourceType: resource,
      resourceId: id,
      metadata: {
        requestId: getRequestId(request),
        userAgent: request.headers.get("user-agent") || "",
      },
    });

    return Response.json({ message: "تم تنفيذ الإجراء بنجاح" });
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "تعذر تنفيذ إجراء المدير" },
      { status: 500 },
    );
  }
}
