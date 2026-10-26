import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import RideQuestion from "@/app/models/RideQuestion";
import Notification from "@/app/models/Notification";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { validateSameOrigin } from "@/app/lib/security";
import { validateQuestionText } from "@waselni/shared/validation";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const notFound = () =>
  Response.json({ message: "السؤال غير موجود" }, { status: 404 });

async function load(request, params) {
  const originError = validateSameOrigin(request);
  if (originError) return { error: originError };

  await connectDB();
  const userId = await getAuthenticatedUserId();

  if (!userId) {
    return {
      error: Response.json(
        { message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      ),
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
      return Response.json(
        { message: "الإجابة متاحة لسائق الرحلة فقط" },
        { status: 403 },
      );
    }

    const validation = validateQuestionText((await request.json()).answer);

    if (validation.error) {
      return Response.json(
        { message: "اكتب إجابة من 3 أحرف على الأقل" },
        { status: 400 },
      );
    }

    const firstAnswer = !question.answeredAt;
    question.answer = validation.value;
    question.answeredAt = question.answeredAt || new Date();
    await question.save();

    if (firstAnswer) {
      await Notification.create({
        recipient: question.asker,
        ride: ride._id,
        type: "ride-question",
        message: `أجاب السائق عن سؤالك في رحلة ${ride.from} إلى ${ride.to}`,
      });
    }

    return Response.json({ message: "تم نشر الإجابة", question });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر حفظ الإجابة" }, { status: 500 });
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
      return Response.json(
        { message: "غير مصرح لك بحذف هذا السؤال" },
        { status: 403 },
      );
    }

    await question.deleteOne();

    return Response.json({ message: "تم حذف السؤال" });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر حذف السؤال" }, { status: 500 });
  }
}
