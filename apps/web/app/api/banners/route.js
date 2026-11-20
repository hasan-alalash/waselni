import connectDB from "@/app/lib/db";
import Banner from "@/app/models/Banner";
import { getBannerInterval } from "@/app/lib/banners";
import { BANNER_INTERVAL_DEFAULT } from "@waselni/shared/validation";

// شرائح الشريط الإعلاني الفعّالة الآن (عامة) ومدة ظهور كل شريحة بالثواني.
export async function GET() {
  try {
    await connectDB();

    const now = new Date();
    const [banners, intervalSeconds] = await Promise.all([
      Banner.find({
        active: true,
        $and: [
          { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
          { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] },
        ],
      })
        .select("title subtitle ctaLabel sponsor theme imageUrl linkUrl")
        .sort({ order: 1, createdAt: -1 })
        .limit(10)
        .lean(),
      getBannerInterval(),
    ]);

    return Response.json(
      { banners, intervalSeconds },
      { headers: { "Cache-Control": "public, max-age=60" } },
    );
  } catch (error) {
    console.error(error);
    // عطل هنا لا يجب أن يكسر الرئيسية: تبقى الشريحة الافتراضية.
    return Response.json({
      banners: [],
      intervalSeconds: BANNER_INTERVAL_DEFAULT,
    });
  }
}
