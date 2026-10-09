import connectDB from "@/app/lib/db";
import { logoutMobileSession } from "@/app/lib/mobileAuth";

// يلغي جلسة هذا الجهاز. ينجح دائماً حتى لو كانت الجلسة منتهية أصلاً.
export async function POST(request) {
  try {
    await connectDB();

    const { refreshToken } = await request.json().catch(() => ({}));
    await logoutMobileSession(refreshToken);

    return Response.json({ message: "تم تسجيل الخروج" });
  } catch (error) {
    console.error(error);
    return Response.json(
      { message: "حدث خطأ في الخادم", code: "SERVER_ERROR" },
      { status: 500 },
    );
  }
}
