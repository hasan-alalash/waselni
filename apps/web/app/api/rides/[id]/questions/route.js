import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import RideQuestion from "@/app/models/RideQuestion";
import { notify } from "@/app/lib/notify";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { blockedResponse, isBlockedBetween } from "@/app/lib/blocks";
import { validateQuestionText } from "@waselni/shared/validation";
import { apiError } from "@/app/lib/apiError";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const MAX_OPEN_QUESTIONS = 3;
const notFound = () =>
  apiError("الرحلة غير موجودة", "NOT_FOUND", 404);

// الأسئلة المُجابة للجميع، وغير المُجابة للسائل نفسه وللسائق.
export async function GET(request, { params }) {
  try {
    await connectDB();

    const { id } = await params;
    if (!OBJECT_ID_PATTERN.test(id)) return notFound();

    const [ride, userId] = await Promise.all([
      Ride.findById(id).select("driver").lean(),
      getAuthenticatedUserId(),
    ]);

    if (!ride) return notFound();

    const isDriver = userId === ride.driver.toString();
    const visibility = isDriver
      ? {}
      : {
          $or: [
            { answeredAt: { $ne: null } },
            ...(userId ? [{ asker: userId }] : []),
          ],
        };

    const questions = await RideQuestion.find({ ride: id, ...visibility })
      .populate("asker", "name profileImage")
      .sort({ createdAt: 1 })
      .limit(50)
      .lean();

    return Response.json({
      questions: questions.map((question) => ({
        ...question,
        mine: Boolean(userId) && question.asker?._id.toString() === userId,
      })),
      isDriver,
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر جلب الأسئلة", "SERVER_ERROR", 500);
  }
}

export async function POST(request, { params }) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "question");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    const { id } = await params;
    if (!OBJECT_ID_PATTERN.test(id)) return notFound();

    const ride = await Ride.findById(id).select("driver status date from to");

    if (!ride) return notFound();

    if (ride.driver.toString() === userId) {
      return apiError("لا يمكنك سؤال نفسك", "VALIDATION_FAILED", 400);
    }

    if (ride.status !== "active" || ride.date <= new Date()) {
      return apiError("هذه الرحلة لم تعد تستقبل أسئلة", "VALIDATION_FAILED", 400);
    }

    if (await isBlockedBetween(userId, ride.driver)) {
      return blockedResponse();
    }

    const validation = validateQuestionText((await request.json()).question);

    if (validation.error) {
      return apiError(validation.error, "VALIDATION_FAILED", 400);
    }

    const openQuestions = await RideQuestion.countDocuments({
      ride: id,
      asker: userId,
      answeredAt: null,
    });

    if (openQuestions >= MAX_OPEN_QUESTIONS) {
      return apiError("انتظر رد السائق على أسئلتك السابقة", "LIMIT_REACHED", 429);
    }

    const question = await RideQuestion.create({
      ride: id,
      asker: userId,
      question: validation.value,
    });

    await notify(ride.driver, {
      ride: ride._id,
      type: "ride-question",
      message: `سؤال جديد على رحلتك من ${ride.from} إلى ${ride.to}`,
    });

    return Response.json(
      { message: "أُرسل سؤالك إلى السائق", question },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);
    return apiError("تعذر إرسال السؤال", "SERVER_ERROR", 500);
  }
}
