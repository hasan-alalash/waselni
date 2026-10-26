import mongoose from "mongoose";
import connectDB from "@/app/lib/db";
import Booking from "@/app/models/Booking";
import Message from "@/app/models/Message";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";

const CHAT_STATUSES = ["accepted", "completed"];
const MAX_CONVERSATIONS = 50;

function readConversationLimit(request) {
  const limit = Number.parseInt(
    new URL(request.url).searchParams.get("limit"),
    10,
  );
  return Number.isInteger(limit) && limit > 0
    ? Math.min(limit, MAX_CONVERSATIONS)
    : MAX_CONVERSATIONS;
}

// قائمة محادثات المستخدم (كراكب أو كسائق)، أو عدد الرسائل غير المقروءة فقط.
export async function GET(request) {
  try {
    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);

    if (new URL(request.url).searchParams.get("count")) {
      const unreadCount = await Message.countDocuments({
        recipient: userObjectId,
        readAt: null,
      });

      return Response.json({ unreadCount });
    }

    const rideIds = await Ride.find({ driver: userId }).distinct("_id");
    const bookings = await Booking.find({
      $or: [{ passenger: userId }, { ride: { $in: rideIds } }],
      status: { $in: CHAT_STATUSES },
    })
      .select("ride passenger status updatedAt")
      .populate("passenger", "name profileImage")
      .populate({
        path: "ride",
        select: "from to date driver",
        populate: { path: "driver", select: "name profileImage" },
      })
      .sort({ updatedAt: -1 })
      // ترتيب المحادثات بآخر رسالة يُحسب بعد الجلب، فلا مؤشر هنا: أحدث 50
      // محادثة تكفي، و?limit= يقلل العدد للجوال.
      .limit(readConversationLimit(request));

    const bookingIds = bookings.map((booking) => booking._id);
    const [lastMessages, unreadCounts] = await Promise.all([
      Message.aggregate([
        { $match: { booking: { $in: bookingIds } } },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: "$booking",
            body: { $first: "$body" },
            sender: { $first: "$sender" },
            createdAt: { $first: "$createdAt" },
          },
        },
      ]),
      Message.aggregate([
        {
          $match: {
            booking: { $in: bookingIds },
            recipient: userObjectId,
            readAt: null,
          },
        },
        { $group: { _id: "$booking", count: { $sum: 1 } } },
      ]),
    ]);
    const lastByBooking = new Map(
      lastMessages.map((message) => [message._id.toString(), message]),
    );
    const unreadByBooking = new Map(
      unreadCounts.map((row) => [row._id.toString(), row.count]),
    );

    const conversations = bookings
      .filter((booking) => booking.ride?.driver && booking.passenger)
      .map((booking) => {
        const id = booking._id.toString();
        const isDriver = booking.ride.driver._id.toString() === userId;
        const last = lastByBooking.get(id);

        return {
          bookingId: id,
          role: isDriver ? "driver" : "passenger",
          other: isDriver ? booking.passenger : booking.ride.driver,
          ride: {
            _id: booking.ride._id,
            from: booking.ride.from,
            to: booking.ride.to,
            date: booking.ride.date,
          },
          lastMessage: last
            ? {
                body: last.body,
                mine: last.sender.toString() === userId,
                createdAt: last.createdAt,
              }
            : null,
          unread: unreadByBooking.get(id) || 0,
          activityAt: last?.createdAt || booking.updatedAt,
        };
      })
      .sort((a, b) => new Date(b.activityAt) - new Date(a.activityAt));

    return Response.json({ conversations });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر جلب المحادثات" }, { status: 500 });
  }
}
