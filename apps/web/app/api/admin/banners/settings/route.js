import connectDB from "@/app/lib/db";
import { getAdminUser } from "@/app/lib/admin";
import { setBannerInterval } from "@/app/lib/banners";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { validateBannerInterval } from "@waselni/shared/validation";
import { apiError } from "@/app/lib/apiError";

// مدة ظهور كل شريحة قبل الانتقال للتالية، بالثواني (تنطبق على كل المستخدمين).
export async function PUT(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "admin");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    if (!(await getAdminUser())) {
      return apiError("غير مصرح لك", "FORBIDDEN", 403);
    }

    const validation = validateBannerInterval(
      (await request.json()).intervalSeconds,
    );

    if (validation.error) {
      return apiError(validation.error, "VALIDATION_FAILED", 400);
    }

    await setBannerInterval(validation.value);

    return Response.json({
      message: "حُفظت مدة الظهور",
      intervalSeconds: validation.value,
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر حفظ المدة", "SERVER_ERROR", 500);
  }
}
