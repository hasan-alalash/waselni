import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import RideQuestion from "@/app/models/RideQuestion";
import { notify } from "@/app/lib/notify";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { validateQuestionText } from "@waselni/shared/validation";
import { apiError } from "@/app/lib/apiError";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const notFound = () =>
  apiError("السؤال غير موجود", "NOT_FOUND", 404);

async function load(request, params) {
  const originError = validateSameOrigin(request);
  if (originError) return { error: originError };

  const rateLimitError = await enforceRateLimit(request, "write");
  if (rateLimitError) return { error: rateLimitError };

  await connectDB();
  const userId = await getAuthenticatedUserId();

  if (!userId) {
    return {
      error: apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401),
    };
  }

  const { id, questionId } = await params;

  if (!OBJECT_ID_PATTERN.test(id) || !OBJECT_ID_PATTERN.test(questionId)) {
    return { error: notFound() };
  }

  const [ride, question] = await Promise.all([
    Ride.findById(id).select("driver from to"),
    RideQuestion.findOne({ _id: questionId, ride: id }),
  ]);

  if (!ride || !question) return { error: notFound() };

  return { userId, ride, question };
}

// السائق يجيب عن السؤال (أو يعدّل إجابته).
export async function PATCH(request, { params }) {
  try {
    const { error, userId, ride, question } = await load(request, params);
    if (error) return error;

    if (ride.driver.toString() !== userId) {
      return apiError("الإجابة متاحة لسائق الرحلة فقط", "FORBIDDEN", 403);
    }

    const validation = validateQuestionText((await request.json()).answer);

    if (validation.error) {
      return apiError("اكتب إجابة من 3 أحرف على الأقل", "VALIDATION_FAILED", 400);
    }

    const firstAnswer = !question.answeredAt;
    question.answer = validation.value;
    question.answeredAt = question.answeredAt || new Date();
    await question.save();

    if (firstAnswer) {
      await notify(question.asker, {
        ride: ride._id,
        type: "ride-question",
        message: `أجاب السائق عن سؤالك في رحلة ${ride.from} إلى ${ride.to}`,
      });
    }

    return Response.json({ message: "تم نشر الإجابة", question });
  } catch (error) {
    console.error(error);
    return apiError("تعذر حفظ الإجابة", "SERVER_ERROR", 500);
  }
}

// السائل يسحب سؤاله، أو السائق يحذف سؤالاً غير لائق.
export async function DELETE(request, { params }) {
  try {
    const { error, userId, ride, question } = await load(request, params);
    if (error) return error;

    if (
      question.asker.toString() !== userId &&
      ride.driver.toString() !== userId
    ) {
      return apiError("غير مصرح لك بحذف هذا السؤال", "FORBIDDEN", 403);
    }

    await question.deleteOne();

    return Response.json({ message: "تم حذف السؤال" });
  } catch (error) {
    console.error(error);
    return apiError("تعذر حذف السؤال", "SERVER_ERROR", 500);
  }
}
