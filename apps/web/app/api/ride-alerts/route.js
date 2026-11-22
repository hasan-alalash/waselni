import connectDB from "@/app/lib/db";
import RideAlert from "@/app/models/RideAlert";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { escapeRegex, validateRideAlertInput } from "@waselni/shared/validation";
import { alertDayRange } from "@/app/lib/rideAlerts";
import { apiError } from "@/app/lib/apiError";

const MAX_ALERTS_PER_USER = 10;

function unauthenticated() {
  return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
}

function placeFilter(field, value) {
  const pattern = { $regex: escapeRegex(value), $options: "i" };
  return { $or: [{ [field]: pattern }, { stops: pattern }] };
}

// تنبيهات المستخدم مع عدد الرحلات المتاحة الآن لكل مسار.
export async function GET() {
  try {
    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return unauthenticated();
    }

    const now = new Date();
    // التنبيه بيوم مضى لم يعد مفيداً؛ يُعطَّل بدل حذفه حتى يراه صاحبه.
    await RideAlert.updateMany(
      { user: userId, active: true, dateEnd: { $ne: null, $lt: now } },
      { $set: { active: false } },
    );

    const alerts = await RideAlert.find({ user: userId })
      .sort({ createdAt: -1 })
      .lean();

    const counts = await Promise.all(
      alerts.map((alert) =>
        Ride.countDocuments({
          status: "active",
          availableSeats: { $gt: 0 },
          date: alert.dateStart
            ? { $gte: alert.dateStart > now ? alert.dateStart : now, $lte: alert.dateEnd }
            : { $gte: now },
          ...(alert.womenOnly ? { womenOnly: true } : {}),
          $and: [placeFilter("from", alert.from), placeFilter("to", alert.to)],
        }),
      ),
    );

    return Response.json({
      alerts: alerts.map((alert, index) => ({
        ...alert,
        availableNow: counts[index],
      })),
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر جلب التنبيهات", "SERVER_ERROR", 500);
  }
}

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "alert");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return unauthenticated();
    }

    const validation = validateRideAlertInput(await request.json());

    if (validation.error) {
      return apiError(validation.error, "VALIDATION_FAILED", 400);
    }

    const { from, to, fromKey, toKey, date, womenOnly } = validation.value;
    const range = alertDayRange(date);

    if (!range || (range.dateEnd && range.dateEnd < new Date())) {
      return apiError("اختر تاريخاً قادماً أو اترك التاريخ فارغاً", "VALIDATION_FAILED", 400);
    }

    const count = await RideAlert.countDocuments({ user: userId, active: true });

    if (count >= MAX_ALERTS_PER_USER) {
      return apiError(`لديك ${MAX_ALERTS_PER_USER} تنبيهات فعّالة. احذف أحدها أولاً`, "LIMIT_REACHED", 400);
    }

    // نفس المسار واليوم مرة ثانية يعيد تفعيل التنبيه القديم بدل تكراره.
    const alert = await RideAlert.findOneAndUpdate(
      { user: userId, fromKey, toKey, date },
      {
        $set: { from, to, womenOnly, active: true, ...range },
        $setOnInsert: { user: userId, fromKey, toKey, date },
      },
      { returnDocument: "after", upsert: true },
    );

    return Response.json(
      {
        message: "سنبلغك فور نشر رحلة على هذا المسار",
        alert,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);
    return apiError("تعذر حفظ التنبيه", "SERVER_ERROR", 500);
  }
}
