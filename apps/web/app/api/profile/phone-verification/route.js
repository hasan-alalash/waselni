import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { sendExternalNotification } from "@/app/lib/externalNotifications";
import { normalizePhoneNumber } from "@waselni/shared/validation";
import {
  EMAIL_CODE_MAX_ATTEMPTS,
  EMAIL_CODE_TTL_MS,
  generateEmailCode,
  hashEmailCode,
  isEmailCodeMatch,
  isWithinResendCooldown,
} from "@/app/lib/emailCodes";

// الرمز مربوط بالمستخدم وبالرقم نفسه: تغيير الرقم بعد إرسال الرمز يبطله.
const purposeFor = (phone) => `phone:${phone}`;

function smsConfigured() {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_PHONE,
  );
}

async function authorize(request) {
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

  return { userId };
}

// يرسل رمزاً من 6 أرقام برسالة نصية إلى رقم الملف الشخصي.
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
      return Response.json(
        { message: "احفظ رقم هاتف صحيحاً في ملفك أولاً، مثل 09xxxxxxxx" },
        { status: 400 },
      );
    }

    if (user.phoneVerified) {
      return Response.json({ message: "رقمك موثّق مسبقاً" });
    }

    if (isWithinResendCooldown(user.phoneVerificationExpires)) {
      return Response.json(
        { message: "انتظر دقيقة قبل طلب رمز جديد" },
        { status: 429 },
      );
    }

    if (!smsConfigured() && process.env.NODE_ENV === "production") {
      return Response.json(
        { message: "توثيق الهاتف غير متاح حالياً" },
        { status: 503 },
      );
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

    if (smsConfigured()) {
      const delivered = await sendExternalNotification({ phone, message });

      if (!delivered) {
        return Response.json(
          { message: "تعذر إرسال الرسالة. تأكد من الرقم وحاول لاحقاً" },
          { status: 502 },
        );
      }
    } else {
      // في التطوير بلا Twilio يُطبع الرمز في طرفية الخادم، كما يفعل البريد.
      console.info(`\n[sms] لا يوجد مزوّد رسائل مضبوط. إلى ${phone}: ${message}\n`);
    }

    return Response.json({ message: "أرسلنا رمزاً إلى هاتفك" });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر إرسال الرمز" }, { status: 500 });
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
      { new: true },
    ).select("phone phoneVerificationTokenHash");

    if (!user) {
      return Response.json(
        { message: "الرمز منتهي أو استُنفدت المحاولات. اطلب رمزاً جديداً" },
        { status: 400 },
      );
    }

    const phone = normalizePhoneNumber(user.phone);
    const matches = isEmailCodeMatch(
      user.phoneVerificationTokenHash,
      userId,
      purposeFor(phone),
      typeof code === "string" ? code.trim() : "",
    );

    if (!matches) {
      return Response.json({ message: "الرمز غير صحيح" }, { status: 400 });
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
    return Response.json({ message: "تعذر توثيق الرقم" }, { status: 500 });
  }
}
