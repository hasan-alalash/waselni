import mongoose from "mongoose";
import connectDB from "@/app/lib/db";
import ActivityLog from "@/app/models/ActivityLog";
import Booking from "@/app/models/Booking";
import Notification from "@/app/models/Notification";
import Report from "@/app/models/Report";
import Review from "@/app/models/Review";
import Ride from "@/app/models/Ride";
import SosAlert from "@/app/models/SosAlert";
import SupportTicket from "@/app/models/SupportTicket";
import User from "@/app/models/User";
import { getAdminUser } from "@/app/lib/admin";
import {
  cancelRide,
  closeBooking,
  deleteRide,
  deleteUserAccount,
  isLastActiveAdmin,
  recalculateRating,
} from "@/app/lib/adminActions";
import {
  enforceRateLimit,
  getRequestId,
  validateSameOrigin,
} from "@/app/lib/security";
import { countByPeriod, lastDays } from "@/app/lib/stats";

const CHART_DAYS = 30;

// نظرة عامة: الإحصائيات وقوائم ما ينتظر قرار المدير. القوائم الكاملة
// للمستخدمين والرحلات والحجوزات لها مسارات فرعية مع بحث وصفحات.
export async function GET() {
  try {
    await connectDB();
    const admin = await getAdminUser();

    if (!admin) {
      return Response.json({ message: "غير مصرح لك" }, { status: 403 });
    }

    const [
      users,
      admins,
      suspendedUsers,
      verifiedDrivers,
      emailRequests,
      rides,
      activeRides,
      bookings,
      reviews,
      revenue,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ status: "suspended" }),
      User.countDocuments({ isVerifiedDriver: true }),
      User.countDocuments({
        emailVerified: { $ne: true },
        emailVerificationRequestedAt: { $ne: null },
      }),
      Ride.countDocuments(),
      Ride.countDocuments({ status: "active", date: { $gte: new Date() } }),
      Booking.countDocuments(),
      Review.countDocuments(),
      Booking.aggregate([
        { $match: { status: { $in: ["accepted", "completed"] } } },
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

    const [
      pendingVerifications,
      openReports,
      recentReviews,
      blockedUsers,
      recentActivity,
    ] = await Promise.all([
      User.find({ "driverVerification.status": "pending" })
        .select(
          "name email vehicle driverVerification.licenseNumber driverVerification.submittedAt",
        )
        .sort({ "driverVerification.submittedAt": 1 })
        .limit(50),
      Report.find({ status: "open" })
        .populate("reporter reportedUser", "name email status role")
        .sort({ createdAt: -1 })
        .limit(50),
      Review.find()
        .populate("reviewer reviewedUser", "name email")
        .sort({ createdAt: -1 })
        .limit(50),
      User.find({ blockedUsers: { $exists: true, $not: { $size: 0 } } })
        .select("name email blockedUsers")
        .populate("blockedUsers", "name email")
        .limit(50),
      ActivityLog.find()
        .populate("actor", "name email")
        .sort({ createdAt: -1 })
        .limit(50),
    ]);

    // كم بلاغاً سابقاً على كل مبلَّغ عنه: التكرار يرفع أولوية المراجعة.
    const reportHistory = await Report.aggregate([
      {
        $match: {
          reportedUser: {
            $in: openReports
              .map((report) => report.reportedUser?._id)
              .filter(Boolean),
          },
        },
      },
      { $group: { _id: "$reportedUser", count: { $sum: 1 } } },
    ]);
    const reportCounts = Object.fromEntries(
      reportHistory.map((row) => [row._id.toString(), row.count]),
    );

    const openSupport = await SupportTicket.find({ status: "open" })
      .sort({ createdAt: 1 })
      .limit(50);

    const openSos = await SosAlert.find({ status: "open" })
      .populate("user", "name phone emergencyContact")
      .populate("ride", "from to date status")
      .sort({ createdAt: -1 })
      .limit(50);

    const days = lastDays(CHART_DAYS);
    const since = new Date(Date.now() - CHART_DAYS * 86400000);
    const [dailyUsers, dailyRides, dailyBookings, bookingStatus, topRoutes] =
      await Promise.all([
        countByPeriod(User, { since }),
        countByPeriod(Ride, { since }),
        countByPeriod(Booking, { since }),
        Booking.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        Ride.aggregate([
          { $group: { _id: { from: "$from", to: "$to" }, count: { $sum: 1 } } },
          { $sort: { count: -1, "_id.from": 1 } },
          { $limit: 5 },
        ]),
      ]);

    return Response.json({
      charts: {
        daily: days.map((key) => ({
          key,
          users: dailyUsers[key] || 0,
          rides: dailyRides[key] || 0,
          bookings: dailyBookings[key] || 0,
        })),
        bookingStatus: bookingStatus.map((row) => ({
          status: row._id,
          count: row.count,
        })),
        topRoutes: topRoutes.map((row) => ({
          from: row._id.from,
          to: row._id.to,
          count: row.count,
        })),
      },
      adminId: admin._id,
      stats: {
        users,
        admins,
        suspendedUsers,
        verifiedDrivers,
        emailRequests,
        rides,
        activeRides,
        bookings,
        reviews,
        reports: openReports.length,
        pendingVerifications: pendingVerifications.length,
        sos: openSos.length,
        support: openSupport.length,
        revenue: revenue[0]?.total || 0,
      },
      openSos,
      openSupport,
      reportCounts,
      pendingVerifications,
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

function fail(message, status = 400) {
  return { error: Response.json({ message }, { status }) };
}

async function handleUserAction(admin, id, action) {
  if (id === admin._id.toString()) {
    return fail("لا يمكنك تنفيذ هذا الإجراء على حسابك");
  }

  const target = await User.findById(id).select("role status");

  if (!target) {
    return { result: null };
  }

  // تعليق أو حذف أو إزالة صلاحية مدير لا تُنفَّذ إن كان آخر مدير فعّال.
  if (
    target.role === "admin" &&
    ["suspend", "delete", "demote"].includes(action) &&
    (await isLastActiveAdmin(id))
  ) {
    return fail("لا يمكن إزالة آخر مدير فعّال");
  }

  switch (action) {
    case "suspend":
      return {
        result: await User.findByIdAndUpdate(id, { status: "suspended" }),
      };
    case "activate":
      return { result: await User.findByIdAndUpdate(id, { status: "active" }) };
    case "promote":
      return { result: await User.findByIdAndUpdate(id, { role: "admin" }) };
    case "demote":
      return {
        // تغيير الصلاحية يُسقط جلسات المدير السابق فوراً.
        result: await User.findByIdAndUpdate(id, {
          role: "user",
          $inc: { tokenVersion: 1 },
        }),
      };
    case "verify-email":
      return {
        result: await User.findByIdAndUpdate(id, {
          emailVerified: true,
          emailVerificationRequestedAt: null,
          emailVerificationTokenHash: "",
          emailVerificationExpires: null,
        }),
      };
    case "revoke-verification":
      return {
        result: await User.findByIdAndUpdate(id, {
          isVerifiedDriver: false,
          "driverVerification.status": "none",
          "driverVerification.note": "",
        }),
      };
    case "delete":
      return { result: await deleteUserAccount(id) };
    default:
      return fail("الإجراء غير صالح");
  }
}

async function handleVerification(id, action, note) {
  const approved = action === "approve";
  const rejectionNote =
    !approved && typeof note === "string" ? note.trim().slice(0, 300) : "";

  // الشرط على الحالة يمنع مراجعة الطلب نفسه مرتين.
  const result = await User.findOneAndUpdate(
    { _id: id, "driverVerification.status": "pending" },
    {
      $set: {
        "driverVerification.status": approved ? "approved" : "rejected",
        "driverVerification.note": rejectionNote,
        "driverVerification.reviewedAt": new Date(),
        isVerifiedDriver: approved,
      },
    },
    { new: true },
  );

  if (result) {
    await Notification.create({
      recipient: id,
      type: "driver-verification",
      message: approved
        ? "تم توثيق حسابك كسائق. ستظهر شارة التوثيق على رحلاتك."
        : `تعذر توثيق حسابك كسائق${rejectionNote ? `: ${rejectionNote}` : ""}. يمكنك إعادة إرسال الطلب.`,
    });
  }

  return { result };
}

export async function PATCH(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "admin");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const admin = await getAdminUser();

    if (!admin) {
      return Response.json({ message: "غير مصرح لك" }, { status: 403 });
    }

    const { resource, id, action, note } = await request.json();

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return Response.json({ message: "المعرف غير صالح" }, { status: 400 });
    }

    let outcome;

    if (resource === "user") {
      outcome = await handleUserAction(admin, id, action);
    } else if (
      resource === "verification" &&
      ["approve", "reject"].includes(action)
    ) {
      // المدير لا يوثّق نفسه؛ توثيقه يحتاج مديراً آخر.
      outcome =
        id === admin._id.toString()
          ? fail("لا يمكنك مراجعة طلب توثيق حسابك")
          : await handleVerification(id, action, note);
    } else if (resource === "ride" && action === "cancel") {
      const ride = await Ride.findOne({ _id: id, status: "active" });
      if (ride) await cancelRide(ride);
      outcome = { result: ride };
    } else if (resource === "ride" && action === "delete") {
      outcome = { result: await deleteRide(id) };
    } else if (
      resource === "booking" &&
      ["reject", "cancel"].includes(action)
    ) {
      outcome = {
        result: await closeBooking(
          id,
          action === "reject" ? "rejected" : "cancelled",
          admin._id,
        ),
      };
    } else if (
      resource === "report" &&
      ["reviewed", "dismissed"].includes(action)
    ) {
      outcome = {
        result: await Report.findOneAndUpdate(
          { _id: id, status: "open" },
          {
            status: action,
            adminNote: typeof note === "string" ? note.trim().slice(0, 1000) : "",
            resolvedBy: admin._id,
            resolvedAt: new Date(),
          },
        ),
      };
    } else if (resource === "support" && action === "close") {
      outcome = {
        result: await SupportTicket.findOneAndUpdate(
          { _id: id, status: "open" },
          {
            status: "closed",
            adminNote: typeof note === "string" ? note.trim().slice(0, 1000) : "",
            closedBy: admin._id,
            closedAt: new Date(),
          },
        ),
      };
    } else if (resource === "sos" && action === "resolve") {
      outcome = {
        result: await SosAlert.findOneAndUpdate(
          { _id: id, status: "open" },
          {
            $set: {
              status: "resolved",
              resolvedBy: admin._id,
              resolvedAt: new Date(),
            },
          },
        ),
      };
    } else if (resource === "review" && action === "delete") {
      const review = await Review.findByIdAndDelete(id);
      if (review) await recalculateRating(review.reviewedUser);
      outcome = { result: review };
    } else {
      outcome = fail("الإجراء غير صالح");
    }

    if (outcome.error) {
      return outcome.error;
    }

    if (!outcome.result) {
      return Response.json(
        { message: "العنصر غير موجود أو تغيّرت حالته" },
        { status: 404 },
      );
    }

    await ActivityLog.create({
      actor: admin._id,
      action,
      resourceType: resource,
      resourceId: id,
      metadata: {
        requestId: getRequestId(request),
        userAgent: request.headers.get("user-agent") || "",
        target:
          outcome.result.email ||
          (outcome.result.from
            ? `${outcome.result.from} ← ${outcome.result.to}`
            : ""),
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
