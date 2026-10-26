import mongoose from "mongoose";
import connectDB from "@/app/lib/db";
import Booking from "@/app/models/Booking";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { notifyRidePassengers } from "@/app/lib/rideNotifications";
import { isRealtimeEnabled } from "@/app/lib/realtime";
import { channels, publishAfter } from "@/app/lib/realtimePublish";

// السائق يستطيع بدء المشاركة قبل موعد الانطلاق بهذه المدة لا أكثر.
const SHARING_LEAD_MS = 3 * 60 * 60 * 1000;
// بعد هذه المدة بلا تحديث يُعتبر الموقع قديماً (انقطع الاتصال أو أُغلقت الصفحة).
const STALE_AFTER_MS = 2 * 60 * 1000;
// مع الاتصال الفوري يصل كل تحديث إلى الركاب عبر القناة، فيكفي حفظه في
// قاعدة البيانات كل 15 ثانية (للاستطلاع الاحتياطي ولمن يفتح الصفحة لاحقاً).
const REALTIME_SAVE_INTERVAL_MS = 15 * 1000;

function unauthenticated() {
  return Response.json({ message: "يجب تسجيل الدخول أولاً" }, { status: 401 });
}

async function findRide(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return null;
  }

  return Ride.findById(id).select(
    "driver status date from to fromLocation +liveLocation",
  );
}

function optionalNumber(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max ? value : null;
}

// موقع السائق يراه السائق نفسه والركاب المقبولون فقط.
export async function GET(request, { params }) {
  try {
    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return unauthenticated();
    }

    const { id } = await params;
    const ride = await findRide(id);

    if (!ride) {
      return Response.json({ message: "الرحلة غير موجودة" }, { status: 404 });
    }

    const isDriver = ride.driver.toString() === userId;

    if (!isDriver) {
      const accepted = await Booking.exists({
        ride: ride._id,
        passenger: userId,
        status: "accepted",
      });

      if (!accepted) {
        return Response.json(
          { message: "التتبع متاح بعد قبول حجزك" },
          { status: 403 },
        );
      }
    }

    const location = ride.status === "active" ? ride.liveLocation : null;

    if (!location) {
      return Response.json({ active: false });
    }

    return Response.json({
      active: true,
      stale: Date.now() - location.updatedAt.getTime() > STALE_AFTER_MS,
      location: {
        lat: location.lat,
        lng: location.lng,
        heading: location.heading,
        speed: location.speed,
      },
      startedAt: location.startedAt,
      updatedAt: location.updatedAt,
    });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر جلب موقع السائق" }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "location");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return unauthenticated();
    }

    const { id } = await params;
    const ride = await findRide(id);

    if (!ride) {
      return Response.json({ message: "الرحلة غير موجودة" }, { status: 404 });
    }

    if (ride.driver.toString() !== userId) {
      return Response.json(
        { message: "مشاركة الموقع متاحة لسائق الرحلة فقط" },
        { status: 403 },
      );
    }

    if (ride.status !== "active") {
      return Response.json({ message: "الرحلة لم تعد نشطة" }, { status: 409 });
    }

    if (ride.date.getTime() - Date.now() > SHARING_LEAD_MS) {
      return Response.json(
        { message: "يمكنك مشاركة موقعك قبل موعد الانطلاق بثلاث ساعات" },
        { status: 409 },
      );
    }

    const body = await request.json();
    const lat = optionalNumber(body.lat, -90, 90);
    const lng = optionalNumber(body.lng, -180, 180);

    if (lat === null || lng === null) {
      return Response.json({ message: "إحداثيات غير صالحة" }, { status: 400 });
    }

    const now = new Date();
    const isStarting = !ride.liveLocation;
    const liveLocation = {
      lat,
      lng,
      heading: optionalNumber(body.heading, 0, 360),
      speed: optionalNumber(body.speed, 0, 100),
      startedAt: ride.liveLocation?.startedAt || now,
      updatedAt: now,
    };
    const realtime = isRealtimeEnabled();
    const lastSavedAt = ride.liveLocation?.updatedAt?.getTime() || 0;

    if (
      !realtime ||
      isStarting ||
      now.getTime() - lastSavedAt >= REALTIME_SAVE_INTERVAL_MS
    ) {
      await Ride.updateOne({ _id: ride._id }, { $set: { liveLocation } });
    }

    // نفس شكل رد GET حتى تعرضه الواجهة مباشرة بلا طلب إضافي.
    publishAfter(channels.rideLocation(ride._id.toString()), "location", {
      active: true,
      stale: false,
      location: {
        lat,
        lng,
        heading: liveLocation.heading,
        speed: liveLocation.speed,
      },
      startedAt: liveLocation.startedAt,
      updatedAt: now,
    });

    if (isStarting) {
      await notifyRidePassengers(
        ride._id,
        "ride-tracking",
        `بدأ السائق مشاركة موقعه لرحلة ${ride.from} إلى ${ride.to}`,
        ["accepted"],
      );
    }

    return Response.json({ active: true, updatedAt: now });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر تحديث الموقع" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return unauthenticated();
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return Response.json({ message: "الرحلة غير موجودة" }, { status: 404 });
    }

    const result = await Ride.updateOne(
      { _id: id, driver: userId },
      { $unset: { liveLocation: 1 } },
    );

    if (result.matchedCount === 0) {
      return Response.json({ message: "الرحلة غير موجودة" }, { status: 404 });
    }

    publishAfter(channels.rideLocation(id), "location", { active: false });

    return Response.json({ active: false });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر إيقاف المشاركة" }, { status: 500 });
  }
}
