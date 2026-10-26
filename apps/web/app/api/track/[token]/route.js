import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import TrackingLink from "@/app/models/TrackingLink";
import { enforceRateLimit } from "@/app/lib/security";
import { hashTrackingToken, isTrackingTokenFormat } from "@/app/lib/tracking";

// بعد هذه المدة بلا تحديث يُعتبر الموقع قديماً، كما في مسار تتبع الركاب.
const STALE_AFTER_MS = 2 * 60 * 1000;

const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "";

// صفحة التتبع العامة لا تحتاج حساباً؛ الرمز العشوائي الطويل هو الصلاحية.
// تُعاد أقل بيانات ممكنة: الاسم الأول فقط، ولا هاتف ولا بريد.
export async function GET(request, { params }) {
  try {
    const rateLimitError = await enforceRateLimit(request, "track");
    if (rateLimitError) return rateLimitError;

    const { token } = await params;

    if (!isTrackingTokenFormat(token)) {
      return Response.json({ message: "رابط التتبع غير صالح" }, { status: 404 });
    }

    await connectDB();

    const link = await TrackingLink.findOne({
      tokenHash: hashTrackingToken(token),
    }).populate("user", "name");

    if (!link) {
      return Response.json({ message: "رابط التتبع غير صالح" }, { status: 404 });
    }

    if (link.revokedAt || link.expiresAt < new Date()) {
      return Response.json(
        { message: "انتهت صلاحية رابط التتبع" },
        { status: 410 },
      );
    }

    const ride = await Ride.findById(link.ride)
      .select(
        "from to date expectedArrival fromLocation toLocation stopPoints status carType carModel carColor driver +liveLocation",
      )
      .populate("driver", "name profileImage isVerifiedDriver vehicle.plate");

    if (!ride) {
      return Response.json({ message: "الرحلة غير موجودة" }, { status: 404 });
    }

    const location = ride.status === "active" ? ride.liveLocation : null;

    return Response.json(
      {
        sharedBy: firstName(link.user?.name),
        expiresAt: link.expiresAt,
        ride: {
          from: ride.from,
          to: ride.to,
          date: ride.date,
          expectedArrival: ride.expectedArrival,
          fromLocation: ride.fromLocation,
          toLocation: ride.toLocation,
          stopPoints: ride.stopPoints,
          status: ride.status,
          car: [ride.carType, ride.carModel, ride.carColor]
            .filter(Boolean)
            .join(" · "),
          plate: ride.driver?.vehicle?.plate || "",
          driver: {
            name: firstName(ride.driver?.name),
            profileImage: ride.driver?.profileImage || "",
            isVerifiedDriver: Boolean(ride.driver?.isVerifiedDriver),
          },
        },
        live: location
          ? {
              lat: location.lat,
              lng: location.lng,
              updatedAt: location.updatedAt,
              stale: Date.now() - location.updatedAt.getTime() > STALE_AFTER_MS,
            }
          : null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر جلب الرحلة" }, { status: 500 });
  }
}
