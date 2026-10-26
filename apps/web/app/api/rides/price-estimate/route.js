import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";

const MIN_SAMPLES = 3;
const EARTH_RADIUS_KM = 6371;

// المسافة على خط مستقيم بين نقطتي الرحلة داخل قاعدة البيانات (haversine).
const straightLineKm = {
  $let: {
    vars: {
      lat1: { $degreesToRadians: "$fromLocation.lat" },
      lat2: { $degreesToRadians: "$toLocation.lat" },
      dLat: {
        $degreesToRadians: {
          $subtract: ["$toLocation.lat", "$fromLocation.lat"],
        },
      },
      dLng: {
        $degreesToRadians: {
          $subtract: ["$toLocation.lng", "$fromLocation.lng"],
        },
      },
    },
    in: {
      $multiply: [
        2 * EARTH_RADIUS_KM,
        {
          $asin: {
            $sqrt: {
              $add: [
                { $pow: [{ $sin: { $divide: ["$$dLat", 2] } }, 2] },
                {
                  $multiply: [
                    { $cos: "$$lat1" },
                    { $cos: "$$lat2" },
                    { $pow: [{ $sin: { $divide: ["$$dLng", 2] } }, 2] },
                  ],
                },
              ],
            },
          },
        },
      ],
    },
  },
};

// رقم سهل القراءة: 48,730 ← 49,000.
function roundNicely(value) {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 1);
  return Math.max(step, Math.round(value / step) * step);
}

// سعر مقترح للمقعد من وسيط "السعر لكل كيلومتر" في رحلات الموقع الفعلية،
// فيتبع أسعار السوق المحلية تلقائياً بدل رقم ثابت في الكود.
export async function GET(request) {
  try {
    const distanceKm = Number(
      new URL(request.url).searchParams.get("distanceKm"),
    );

    if (!Number.isFinite(distanceKm) || distanceKm < 1 || distanceKm > 3000) {
      return Response.json({ suggested: null });
    }

    await connectDB();

    const samples = await Ride.aggregate([
      {
        $match: {
          price: { $gt: 0 },
          "fromLocation.lat": { $type: "number" },
          "toLocation.lat": { $type: "number" },
        },
      },
      { $sort: { createdAt: -1 } },
      { $limit: 300 },
      { $project: { price: 1, km: straightLineKm } },
      // الرحلات القصيرة جداً داخل المدينة تشوّه سعر الكيلومتر.
      { $match: { km: { $gte: 5 } } },
      { $project: { perKm: { $divide: ["$price", "$km"] } } },
      { $sort: { perKm: 1 } },
    ]);

    if (samples.length < MIN_SAMPLES) {
      return Response.json({ suggested: null, samples: samples.length });
    }

    const perKm = samples[Math.floor(samples.length / 2)].perKm;

    return Response.json(
      {
        suggested: roundNicely(perKm * distanceKm),
        samples: samples.length,
      },
      { headers: { "Cache-Control": "public, max-age=300" } },
    );
  } catch (error) {
    console.error(error);
    return Response.json(
      { suggested: null, message: "تعذر حساب السعر المقترح", code: "SERVER_ERROR" },
      { status: 500 },
    );
  }
}
