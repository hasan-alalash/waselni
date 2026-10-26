import connectDB from "@/app/lib/db";
import Announcement from "@/app/models/Announcement";

// الإعلانات الفعّالة للجميع، تُعرض شريطاً أعلى الصفحات.
export async function GET() {
  try {
    await connectDB();

    const now = new Date();
    const announcements = await Announcement.find({
      active: true,
      $or: [{ endsAt: null }, { endsAt: { $gt: now } }],
    })
      .select("title body level createdAt")
      .sort({ createdAt: -1 })
      .limit(3)
      .lean();

    return Response.json(
      { announcements },
      // الإعلان نفسه للجميع؛ تخزين قصير يخفف الطلبات مع كل تنقل.
      { headers: { "Cache-Control": "public, max-age=60" } },
    );
  } catch (error) {
    console.error(error);
    return Response.json({ announcements: [] });
  }
}
