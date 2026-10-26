import Booking from "@/app/models/Booking";
import Message from "@/app/models/Message";
import Notification from "@/app/models/Notification";
import Report from "@/app/models/Report";
import Review from "@/app/models/Review";
import Ride from "@/app/models/Ride";
import User from "@/app/models/User";
import Block from "@/app/models/Block";
import Favorite from "@/app/models/Favorite";
import MobileSession from "@/app/models/MobileSession";
import DeviceToken from "@/app/models/DeviceToken";
import PushTicket from "@/app/models/PushTicket";
import RideAlert from "@/app/models/RideAlert";
import RideQuestion from "@/app/models/RideQuestion";
import SosAlert from "@/app/models/SosAlert";
import SupportTicket from "@/app/models/SupportTicket";
import TrackingLink from "@/app/models/TrackingLink";
import { deleteDriverDocument } from "@/app/lib/driverDocuments";
import { deleteObject } from "@/app/lib/storage";
import { profileImagePattern } from "@waselni/shared/validation";
import { notifyRidePassengers } from "@/app/lib/rideNotifications";
import { notify } from "@/app/lib/notify";
import { channels, publishAfter } from "@/app/lib/realtimePublish";

const OPEN_BOOKING_STATUSES = ["pending", "accepted", "waitlisted"];

// يمنع ترك التطبيق بلا مدير فعّال بعد تعليق أو حذف أو إزالة صلاحية.
export async function isLastActiveAdmin(userId) {
  const otherAdmins = await User.countDocuments({
    _id: { $ne: userId },
    role: "admin",
    status: "active",
  });

  return otherAdmins === 0;
}

export async function recalculateRating(userId) {
  const [summary] = await Review.aggregate([
    { $match: { reviewedUser: userId } },
    { $group: { _id: null, average: { $avg: "$rating" } } },
  ]);

  await User.updateOne(
    { _id: userId },
    { rating: summary ? Number(summary.average.toFixed(2)) : 0 },
  );
}

export async function cancelRide(ride) {
  ride.status = "cancelled";
  await ride.save();
  await notifyRidePassengers(
    ride._id,
    "ride-cancelled",
    `ألغت إدارة وصلني الرحلة من ${ride.from} إلى ${ride.to}`,
  );
}

async function deleteRideWithBookings(ride) {
  if (ride.status === "active") {
    await notifyRidePassengers(
      ride._id,
      "ride-cancelled",
      `أُلغيت الرحلة من ${ride.from} إلى ${ride.to}`,
    );
  }

  const bookingIds = await Booking.find({ ride: ride._id }).distinct("_id");
  await Message.deleteMany({ booking: { $in: bookingIds } });
  await Booking.deleteMany({ ride: ride._id });
  await Promise.all([
    RideQuestion.deleteMany({ ride: ride._id }),
    TrackingLink.deleteMany({ ride: ride._id }),
    Favorite.deleteMany({ kind: "ride", ride: ride._id }),
    SosAlert.deleteMany({ ride: ride._id }),
  ]);
  await Ride.deleteOne({ _id: ride._id });
}

export async function deleteRide(rideId) {
  const ride = await Ride.findById(rideId);

  if (!ride) {
    return null;
  }

  await deleteRideWithBookings(ride);
  return ride;
}

// يغيّر حالة الحجز ويعيد مقاعده إلى الرحلة إن كان مقبولاً.
export async function closeBooking(bookingId, status, adminId) {
  const booking = await Booking.findOne({
    _id: bookingId,
    status: { $in: OPEN_BOOKING_STATUSES },
  });

  if (!booking) {
    return null;
  }

  if (booking.status === "accepted") {
    await Ride.updateOne(
      { _id: booking.ride, status: "active" },
      { $inc: { availableSeats: booking.seats } },
    );
  }

  booking.status = status;
  booking.statusHistory.push({ status, changedBy: adminId });
  await booking.save();

  await notify(booking.passenger, {
    ride: booking.ride,
    type: "booking-status",
    message:
      status === "rejected" ? "رفضت إدارة وصلني حجزك" : "ألغت إدارة وصلني حجزك",
  });
  publishAfter(channels.booking(booking._id.toString()), "booking", { status });

  return booking;
}

// حذف الحساب يزيل رحلاته وحجوزاته حتى لا تبقى بيانات تشير إلى مستخدم غير موجود.
export async function deleteUserAccount(userId) {
  const user = await User.findById(userId);

  if (!user) {
    return null;
  }

  const rides = await Ride.find({ driver: user._id });
  for (const ride of rides) {
    await deleteRideWithBookings(ride);
  }

  const bookings = await Booking.find({ passenger: user._id });
  for (const booking of bookings) {
    if (booking.status === "accepted") {
      await Ride.updateOne(
        { _id: booking.ride, status: "active" },
        { $inc: { availableSeats: booking.seats } },
      );
    }
  }
  await Message.deleteMany({
    booking: { $in: bookings.map((booking) => booking._id) },
  });
  await Booking.deleteMany({ passenger: user._id });

  const reviewedUsers = await Review.find({ reviewer: user._id }).distinct(
    "reviewedUser",
  );
  await Review.deleteMany({
    $or: [{ reviewer: user._id }, { reviewedUser: user._id }],
  });
  for (const reviewedUser of reviewedUsers) {
    await recalculateRating(reviewedUser);
  }

  await Notification.deleteMany({ recipient: user._id });
  await Report.deleteMany({
    $or: [{ reporter: user._id }, { reportedUser: user._id }],
  });
  await Block.deleteMany({
    $or: [{ blocker: user._id }, { blocked: user._id }],
  });
  await User.updateMany(
    { blockedUsers: user._id },
    { $pull: { blockedUsers: user._id } },
  );
  await Promise.all([
    RideAlert.deleteMany({ user: user._id }),
    MobileSession.deleteMany({ user: user._id }),
    DeviceToken.deleteMany({ user: user._id }),
    PushTicket.deleteMany({ user: user._id }),
    Favorite.deleteMany({ $or: [{ user: user._id }, { driver: user._id }] }),
    RideQuestion.deleteMany({ asker: user._id }),
    TrackingLink.deleteMany({ user: user._id }),
    SosAlert.deleteMany({ user: user._id }),
    SupportTicket.deleteMany({ user: user._id }),
  ]);
  await deleteDriverDocument(user.driverVerification?.licenseImage);

  const imageName = user.profileImage?.match(
    profileImagePattern(user._id.toString()),
  )?.[1];
  if (imageName) {
    await deleteObject(`uploads/${imageName}`).catch((error) =>
      console.error("[storage] تعذر حذف صورة الحساب:", error.message),
    );
  }

  await User.deleteOne({ _id: user._id });

  return user;
}
