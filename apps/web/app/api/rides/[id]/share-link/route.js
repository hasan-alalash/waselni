import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import TrackingLink from "@/app/models/TrackingLink";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import {
  createTrackingLink,
  getRideParticipantRole,
  trackingUrl,
} from "@/app/lib/tracking";
import { apiError } from "@/app/lib/apiError";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const notFound = () =>
  apiError("الرحلة غير موجودة", "NOT_FOUND", 404);

async function authorize(request, params) {
  const originError = validateSameOrigin(request);
  if (originError) return { error: originError };

  await connectDB();
  const userId = await getAuthenticatedUserId();

  if (!userId) {
    return {
      error: apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401),
    };
  }

  const { id } = await params;
  if (!OBJECT_ID_PATTERN.test(id)) return { error: notFound() };

  return { userId, id };
}

// ينشئ رابط تتبع للعائلة. يُعرض الرابط مرة واحدة، وكل طلب جديد ينشئ رابطاً جديداً.
export async function POST(request, { params }) {
  try {
    const rateLimitError = await enforceRateLimit(request, "share");
    if (rateLimitError) return rateLimitError;

    const { error, userId, id } = await authorize(request, params);
    if (error) return error;

    const ride = await Ride.findById(id).select(
      "driver status date expectedArrival",
    );

    if (!ride) return notFound();

    if (!(await getRideParticipantRole(ride, userId))) {
      return apiError("المشاركة متاحة للسائق والركاب المقبولين فقط", "FORBIDDEN", 403);
    }

    if (ride.status !== "active") {
      return apiError("الرحلة لم تعد نشطة", "RIDE_NOT_ACTIVE", 409);
    }

    const token = await createTrackingLink(ride, userId);

    return Response.json({ url: trackingUrl(token) }, { status: 201 });
  } catch (error) {
    console.error(error);
    return apiError("تعذر إنشاء الرابط", "SERVER_ERROR", 500);
  }
}

// يوقف كل روابط التتبع التي أنشأها المستخدم لهذه الرحلة.
export async function DELETE(request, { params }) {
  try {
    const { error, userId, id } = await authorize(request, params);
    if (error) return error;

    const result = await TrackingLink.updateMany(
      { ride: id, user: userId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );

    return Response.json({
      message:
        result.modifiedCount > 0
          ? "أُوقفت روابط التتبع"
          : "لا توجد روابط فعّالة",
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر إيقاف الروابط", "SERVER_ERROR", 500);
  }
}
