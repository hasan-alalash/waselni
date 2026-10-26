import mongoose from "mongoose";
import Review from "@/app/models/Review";
import Ride from "@/app/models/Ride";
import { REVIEW_ASPECTS } from "@waselni/shared/validation";
import { driverReliabilityMatch } from "@/app/lib/queryBuilders";

// النسبة لا تُعرض قبل هذا العدد من الرحلات؛ إلغاء واحد من رحلتين ليس مؤشراً.
const MIN_RIDES_FOR_RATE = 3;

// نسبة إلغاء السائق: من الرحلات التي حجز فيها ركاب فعلاً، كم ألغاها السائق؟
export async function getDriverReliability(driverId) {
  const [row] = await Ride.aggregate([
    {
      $match: driverReliabilityMatch(
        new mongoose.Types.ObjectId(String(driverId)),
      ),
    },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        cancelled: {
          $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
        },
      },
    },
  ]);

  const total = row?.total || 0;
  const cancelled = row?.cancelled || 0;

  return {
    ridesWithPassengers: total,
    cancelledRides: cancelled,
    cancellationRate:
      total >= MIN_RIDES_FOR_RATE ? Math.round((cancelled / total) * 100) : null,
  };
}

// متوسط كل جانب من التقييم التفصيلي (الوقت، القيادة، النظافة) وعدد من قيّمه.
export async function getReviewBreakdown(userId) {
  const group = { _id: null };

  for (const aspect of Object.keys(REVIEW_ASPECTS)) {
    group[aspect] = { $avg: `$details.${aspect}` };
    group[`${aspect}Count`] = {
      $sum: { $cond: [{ $gt: [`$details.${aspect}`, null] }, 1, 0] },
    };
  }

  const [row] = await Review.aggregate([
    { $match: { reviewedUser: new mongoose.Types.ObjectId(String(userId)) } },
    { $group: group },
  ]);

  return Object.keys(REVIEW_ASPECTS)
    .map((aspect) => ({
      aspect,
      average: row?.[aspect] ? Number(row[aspect].toFixed(1)) : null,
      count: row?.[`${aspect}Count`] || 0,
    }))
    .filter((item) => item.count > 0);
}
