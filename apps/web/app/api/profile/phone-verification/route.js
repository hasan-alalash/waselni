import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import {
  phoneMessagingConfigured,
  sendExternalNotification,
} from "@/app/lib/externalNotifications";
import { normalizePhoneNumber } from "@waselni/shared/validation";
import {
  EMAIL_CODE_MAX_ATTEMPTS,
  EMAIL_CODE_TTL_MS,
  generateEmailCode,
  hashEmailCode,
  isEmailCodeMatch,
  isWithinResendCooldown,
} from "@/app/lib/emailCodes";
import { apiError } from "@/app/lib/apiError";

// الرمز مربوط بالمستخدم وبالرقم نفسه: تغيير الرقم بعد إرسال الرمز يبطله.
const purposeFor = (phone) => `phone:${phone}`;

async function authorize(request) {
  const originError = validateSameOrigin(request);
  if (originError) return { error: originError };

  await connectDB();
  const userId = await getAuthenticatedUserId();

  if (!userId) {
    return {
      error: apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401),
    };
  }

  return { userId };
}

// يرسل رمزاً من 6 أرقام إلى رقم الملف الشخصي عبر واتساب (أو رسالة نصية احتياطاً).
export async function POST(request) {
  try {
    const { error, userId } = await authorize(request);
    if (error) return error;

    const rateLimitError =
      await enforceRateLimit(request, "email") ||
      await enforceRateLimit(request, "phone-code-account", userId);
    if (rateLimitError) return rateLimitError;

    const user = await User.findById(userId).select(
      "phone phoneVerified phoneVerificationExpires",
    );
    const phone = normalizePhoneNumber(user?.phone);

    if (!phone) {
      return apiError("احفظ رقم هاتف صحيحاً في ملفك أولاً، مثل 09xxxxxxxx", "VALIDATION_FAILED", 400);
    }

    if (user.phoneVerified) {
      return Response.json({ message: "رقمك موثّق مسبقاً" });
    }

    if (isWithinResendCooldown(user.phoneVerificationExpires)) {
      return apiError("انتظر دقيقة قبل طلب رمز جديد", "RATE_LIMITED", 429);
    }

    if (!phoneMessagingConfigured() && process.env.NODE_ENV === "production") {
      return apiError("توثيق الهاتف غير متاح حالياً", "SERVICE_UNAVAILABLE", 503);
    }

    const code = generateEmailCode();
    user.phoneVerificationTokenHash = hashEmailCode(
      userId,
      purposeFor(phone),
      code,
    );
    user.phoneVerificationExpires = new Date(Date.now() + EMAIL_CODE_TTL_MS);
    user.phoneVerificationAttempts = 0;
    await user.save();

    const message = `رمز توثيق هاتفك في وصلني: ${code}`;

    if (phoneMessagingConfigured()) {
      const delivered = await sendExternalNotification({
        phone,
        message,
        // قالب واتساب المعتمد لرمز التوثيق (المتغير 1 = الرمز)، إن وُجد.
        whatsappTemplate: process.env.TWILIO_WHATSAPP_OTP_TEMPLATE_SID
          ? {
              sid: process.env.TWILIO_WHATSAPP_OTP_TEMPLATE_SID,
              variables: { 1: code },
            }
          : undefined,
      });

      if (!delivered) {
        return apiError("تعذر إرسال الرسالة. تأكد من الرقم وحاول لاحقاً", "SERVER_ERROR", 502);
      }
    } else {
      // في التطوير بلا Twilio يُطبع الرمز في طرفية الخادم، كما يفعل البريد.
      console.info(`\n[whatsapp] لا يوجد مزوّد رسائل مضبوط. إلى ${phone}: ${message}\n`);
    }

    return Response.json({
      message: phoneMessagingConfigured()
        ? "أرسلنا رمزاً إلى واتساب على رقمك"
        : "أرسلنا رمزاً إلى هاتفك",
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر إرسال الرمز", "SERVER_ERROR", 500);
  }
}

export async function PUT(request) {
  try {
    const { error, userId } = await authorize(request);
    if (error) return error;

    const rateLimitError = await enforceRateLimit(
      request,
      "code-account",
      `phone:${userId}`,
    );
    if (rateLimitError) return rateLimitError;

    const { code } = await request.json();
    const now = new Date();

    // المحاولة تُحجز ذرياً قبل المقارنة، فلا تتجاوز الطلبات المتزامنة الحد.
    const user = await User.findOneAndUpdate(
      {
        _id: userId,
        phoneVerificationTokenHash: { $ne: "" },
        phoneVerificationExpires: { $gt: now },
        phoneVerificationAttempts: { $lt: EMAIL_CODE_MAX_ATTEMPTS },
      },
      { $inc: { phoneVerificationAttempts: 1 } },
      { returnDocument: "after" },
    ).select("phone phoneVerificationTokenHash");

    if (!user) {
      return apiError("الرمز منتهي أو استُنفدت المحاولات. اطلب رمزاً جديداً", "INVALID_CODE", 400);
    }

    const phone = normalizePhoneNumber(user.phone);
    const matches = isEmailCodeMatch(
      user.phoneVerificationTokenHash,
      userId,
      purposeFor(phone),
      typeof code === "string" ? code.trim() : "",
    );

    if (!matches) {
      return apiError("الرمز غير صحيح", "INVALID_CODE", 400);
    }

    await User.updateOne(
      { _id: userId, phone: user.phone },
      {
        $set: {
          phoneVerified: true,
          phoneVerificationTokenHash: "",
          phoneVerificationExpires: null,
          phoneVerificationAttempts: 0,
        },
      },
    );

    return Response.json({ message: "تم توثيق رقم هاتفك" });
  } catch (error) {
    console.error(error);
    return apiError("تعذر توثيق الرقم", "SERVER_ERROR", 500);
  }
}
