import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import { escapeRegex } from "@waselni/shared/validation";

const MAX_SUGGESTIONS = 8;

// تكمّل الاقتراحات حين تكون الرحلات قليلة، حتى لا تبقى القائمة فارغة.
const CITIES = [
  "دمشق",
  "حلب",
  "حمص",
  "حماة",
  "اللاذقية",
  "طرطوس",
  "إدلب",
  "دير الزور",
  "الرقة",
  "الحسكة",
  "القامشلي",
  "درعا",
  "السويداء",
  "القنيطرة",
  "منبج",
  "جبلة",
  "بانياس",
  "تدمر",
];

// اقتراحات أماكن البحث من الرحلات القادمة فعلاً، فلا يُقترح مكان بلا رحلات.
// بدون q تُعاد أكثر الأماكن رحلاتٍ.
export async function GET(request) {
  try {
    const q = (new URL(request.url).searchParams.get("q") || "")
      .trim()
      .slice(0, 60);

    await connectDB();

    const pattern = q ? new RegExp(escapeRegex(q), "i") : null;
    const places = await Ride.aggregate([
      { $match: { status: "active", date: { $gt: new Date() } } },
      { $project: { place: { $concatArrays: [["$from", "$to"], "$stops"] } } },
      { $unwind: "$place" },
      ...(pattern ? [{ $match: { place: pattern } }] : []),
      { $group: { _id: "$place", rides: { $sum: 1 } } },
      { $sort: { rides: -1, _id: 1 } },
      { $limit: MAX_SUGGESTIONS },
    ]);

    const suggestions = places.map((item) => ({
      name: item._id,
      rides: item.rides,
    }));
    const known = new Set(suggestions.map((item) => item.name));
    for (const city of CITIES) {
      if (suggestions.length >= MAX_SUGGESTIONS) break;
      if (!known.has(city) && (!pattern || pattern.test(city))) {
        suggestions.push({ name: city, rides: 0 });
      }
    }

    return Response.json(
      { places: suggestions },
      { headers: { "Cache-Control": "public, max-age=60" } },
    );
  } catch (error) {
    console.error(error);
    return Response.json(
      { places: [], message: "تعذر جلب الأماكن", code: "SERVER_ERROR" },
      { status: 500 },
    );
  }
}
