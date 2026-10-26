import connectDB from "@/app/lib/db";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit } from "@/app/lib/security";
import {
  allowedChannels,
  createRealtimeTokenRequest,
  isRealtimeEnabled,
  parseRequestedChannels,
} from "@/app/lib/realtime";
import { apiError } from "@/app/lib/apiError";

/**
 * طلب توكن Ably للاستماع إلى القنوات المسموحة فقط.
 * ?channels=booking:<id>,ride:<id>:location — قناة user:<id> تُضاف دائماً.
 * بدون ABLY_API_KEY يعيد 404 بالرمز REALTIME_DISABLED فتبقى الواجهة على الاستطلاع.
 */
export async function GET(request) {
  try {
    if (!isRealtimeEnabled()) {
      return Response.json(
        { message: "الاتصال الفوري غير مفعّل", code: "REALTIME_DISABLED" },
        { status: 404 },
      );
    }

    const rateLimitError = await enforceRateLimit(request, "realtime");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        { message: "يجب تسجيل الدخول أولاً", code: "UNAUTHENTICATED" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const channels = await allowedChannels(
      userId,
      parseRequestedChannels(searchParams.get("channels")),
    );

    return Response.json(
      {
        tokenRequest: await createRealtimeTokenRequest(userId, channels),
        channels,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(error);
    return apiError("تعذر تجهيز الاتصال الفوري", "SERVER_ERROR", 500);
  }
}
