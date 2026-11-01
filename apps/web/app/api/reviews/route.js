import connectDB from "@/app/lib/db";
import mongoose from "mongoose";
import Review from "@/app/models/Review";
import Ride from "@/app/models/Ride";
import Booking from "@/app/models/Booking";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { validateReviewDetails } from "@waselni/shared/validation";
import { apiError } from "@/app/lib/apiError";

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "write");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    // 1. التحقق من تسجيل الدخول
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    // 2. قراءة البيانات
    const body = await request.json();

    const { rideId, reviewedUserId, rating, comment } = body;
    const details = validateReviewDetails(body.details);

    if (details.error) {
      return apiError(details.error, "VALIDATION_FAILED", 400);
    }

    // 3. التحقق من البيانات المطلوبة
    if (!rideId || !reviewedUserId || rating === undefined) {
      return apiError("البيانات المطلوبة ناقصة", "VALIDATION_FAILED", 400);
    }

    const numericRating = Number(rating);

    if (
      !Number.isInteger(numericRating) ||
      numericRating < 1 ||
      numericRating > 5
    ) {
      return apiError("التقييم يجب أن يكون بين 1 و5", "VALIDATION_FAILED", 400);
    }

    // 4. منع المستخدم من تقييم نفسه
    if (userId === reviewedUserId.toString()) {
      return apiError("لا يمكنك تقييم نفسك", "VALIDATION_FAILED", 400);
    }

    // 5. التحقق من صحة المعرفات
    if (!mongoose.Types.ObjectId.isValid(rideId)) {
      return apiError("معرّف الرحلة غير صالح", "INVALID_ID", 400);
    }

    if (!mongoose.Types.ObjectId.isValid(reviewedUserId)) {
      return apiError("معرّف المستخدم غير صالح", "INVALID_ID", 400);
    }

    // 6. التأكد من وجود الرحلة
    const ride = await Ride.findById(rideId);

    if (!ride) {
      return apiError("الرحلة غير موجودة", "NOT_FOUND", 404);
    }

    // 7. التأكد أن الرحلة مكتملة
    if (ride.status !== "completed") {
      return apiError("لا يمكن تقييم المستخدم قبل إكمال الرحلة", "VALIDATION_FAILED", 400);
    }

    // 8. التأكد أن الشخص الآخر شارك فعليًا بالرحلة
    const isDriver = ride.driver.toString() === userId;

    if (isDriver) {
      // السائق يريد تقييم الراكب
      const booking = await Booking.findOne({
        ride: rideId,
        passenger: reviewedUserId,
        status: "completed",
      });

      if (!booking) {
        return apiError("لا يمكنك تقييم شخص لم يشارك في هذه الرحلة", "FORBIDDEN", 403);
      }
    } else {
      // الراكب يريد تقييم السائق
      const booking = await Booking.findOne({
        ride: rideId,
        passenger: userId,
        status: "completed",
      });

      if (!booking || ride.driver.toString() !== reviewedUserId.toString()) {
        return apiError("لا يمكنك تقييم هذا المستخدم", "FORBIDDEN", 403);
      }
    }

    // 9. منع التقييم المكرر
    const existingReview = await Review.findOne({
      ride: rideId,
      reviewer: userId,
      reviewedUser: reviewedUserId,
    });

    if (existingReview) {
      return apiError("لقد قمت بتقييم هذا المستخدم لهذه الرحلة مسبقًا", "ALREADY_REVIEWED", 400);
    }

    // 10. إنشاء التقييم. طلبان متزامنان يتجاوزان الفحص السابق معاً؛ الفهرس
    // الفريد يرفض الثاني فيعود بالرمز نفسه بدل خطأ خادم.
    const review = await Review.create({
      ride: rideId,
      reviewer: userId,
      reviewedUser: reviewedUserId,
      rating: numericRating,
      comment: typeof comment === "string" ? comment.trim().slice(0, 1000) : "",
      // الوقت والقيادة والنظافة تخص السائق؛ تقييم السائق للراكب بلا تفاصيل.
      ...(isDriver ? {} : { details: details.value }),
    }).catch((error) => {
      if (error?.code === 11000) return null;
      throw error;
    });

    if (!review) {
      return apiError("لقد قمت بتقييم هذا المستخدم لهذه الرحلة مسبقًا", "ALREADY_REVIEWED", 400);
    }

    // 11. حساب متوسط تقييم المستخدم داخل قاعدة البيانات بدل تحميل كل التقييمات.
    const [{ averageRating }] = await Review.aggregate([
      {
        $match: {
          reviewedUser: new mongoose.Types.ObjectId(String(reviewedUserId)),
        },
      },
      { $group: { _id: null, averageRating: { $avg: "$rating" } } },
    ]);

    // 12. تحديث تقييم المستخدم
    await User.findByIdAndUpdate(reviewedUserId, {
      rating: Number(averageRating.toFixed(2)),
    });

    // 13. إرسال النتيجة
    return Response.json(
      {
        message: "تم إرسال التقييم بنجاح",
        review,
        rating: Number(averageRating.toFixed(2)),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);

    return apiError("حدث خطأ في الخادم", "SERVER_ERROR", 500);
  }
}

export async function GET(request) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);

    const targetUserId = searchParams.get("userId");
    const rideId = searchParams.get("rideId");
    const reviewedUserId = searchParams.get("reviewedUserId");

    // ==========================================
    // الحالة الأولى:
    // جلب جميع تقييمات مستخدم معين
    // /api/reviews?userId=...
    // ==========================================

    if (targetUserId) {
      if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
        return apiError("معرف المستخدم غير صالح", "INVALID_ID", 400);
      }

      const reviews = await Review.find({
        reviewedUser: targetUserId,
      })
        .populate("reviewer", "name")
        .populate("ride", "from to date")
        .sort({ createdAt: -1 });

      return Response.json(
        {
          reviews,
        },
        { status: 200 },
      );
    }

    // ==========================================
    // الحالة الثانية:
    // التحقق هل المستخدم الحالي قيّم بالفعل
    // /api/reviews?rideId=...&reviewedUserId=...
    // ==========================================

    if (rideId && reviewedUserId) {
      // التحقق من صحة معرف الرحلة

      if (!mongoose.Types.ObjectId.isValid(rideId)) {
        return apiError("معرف الرحلة غير صالح", "INVALID_ID", 400);
      }

      // التحقق من صحة معرف المستخدم

      if (!mongoose.Types.ObjectId.isValid(reviewedUserId)) {
        return apiError("معرف المستخدم غير صالح", "INVALID_ID", 400);
      }

      // التحقق من تسجيل الدخول

      const userId = await getAuthenticatedUserId();

      if (!userId) {
        return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
      }

      // البحث عن التقييم

      const review = await Review.findOne({
        ride: rideId,
        reviewer: userId,
        reviewedUser: reviewedUserId,
      });

      return Response.json(
        {
          hasReviewed: Boolean(review),
        },
        { status: 200 },
      );
    }

    // ==========================================
    // لا توجد parameters صحيحة
    // ==========================================

    return apiError("يجب إرسال userId أو rideId و reviewedUserId", "VALIDATION_FAILED", 400);
  } catch (error) {
    console.error(error);

    return apiError("حدث خطأ في الخادم", "SERVER_ERROR", 500);
  }
}
