import bcrypt from "bcryptjs";
import { after, NextResponse } from "next/server";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { clearSessionCookies, getAuthenticatedUserId } from "@/app/lib/auth";
import { deleteUserAccount, isLastActiveAdmin } from "@/app/lib/adminActions";
import { sendEmail } from "@/app/lib/mailer";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import {
  DELETE_ACCOUNT_PHRASE,
  isDeleteConfirmation,
} from "@waselni/shared/validation";
import {
  EMAIL_CODE_MAX_ATTEMPTS,
  EMAIL_CODE_TTL_MS,
  generateEmailCode,
  hashEmailCode,
  isEmailCodeMatch,
  isWithinResendCooldown,
} from "@/app/lib/emailCodes";
import { apiError } from "@/app/lib/apiError";

const PURPOSE = "delete-account";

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

  const rateLimitError = await enforceRateLimit(
    request,
    "account-delete",
    userId,
  );
  if (rateLimitError) return { error: rateLimitError };

  return { userId };
}

// يرسل رمز تأكيد إلى البريد لمن دخل عبر Google أو Apple ولا يعرف كلمة مروره.
export async function POST(request) {
  try {
    const { error, userId } = await authorize(request);
    if (error) return error;

    const user = await User.findById(userId).select(
      "email accountDeletionExpires",
    );

    if (isWithinResendCooldown(user.accountDeletionExpires)) {
      return apiError("انتظر دقيقة قبل طلب رمز جديد", "RATE_LIMITED", 429);
    }

    const code = generateEmailCode();
    user.accountDeletionTokenHash = hashEmailCode(userId, PURPOSE, code);
    user.accountDeletionExpires = new Date(Date.now() + EMAIL_CODE_TTL_MS);
    user.accountDeletionAttempts = 0;
    await user.save();

    after(() =>
      sendEmail({
        to: user.email,
        subject: "رمز تأكيد حذف حسابك في وصلني",
        text: `رمز تأكيد حذف حسابك: ${code}\nصالح 15 دقيقة. إن لم تطلب حذف حسابك فتجاهل هذه الرسالة وغيّر كلمة مرورك.`,
      }),
    );

    return Response.json({ message: "أرسلنا رمز التأكيد إلى بريدك" });
  } catch (error) {
    console.error(error);
    return apiError("تعذر إرسال الرمز", "SERVER_ERROR", 500);
  }
}

/**
 * حذف الحساب نهائياً (متطلب Google Play). يحتاج كتابة العبارة حرفياً، مع كلمة
 * المرور أو رمز البريد، حتى لا يحذفه من يجد الجهاز مفتوحاً.
 */
export async function DELETE(request) {
  try {
    const { error, userId } = await authorize(request);
    if (error) return error;

    const { confirmation, password, code } = await request.json();

    if (!isDeleteConfirmation(confirmation)) {
      return apiError(`اكتب «${DELETE_ACCOUNT_PHRASE}» للتأكيد`, "VALIDATION_FAILED", 400);
    }

    const user = await User.findById(userId).select(
      "password role accountDeletionTokenHash accountDeletionExpires accountDeletionAttempts",
    );

    let verified = false;

    if (typeof password === "string" && password) {
      verified = await bcrypt.compare(password, user.password);
    } else if (typeof code === "string" && code) {
      // المحاولة تُحجز ذرياً قبل المقارنة كما في رموز البريد الأخرى.
      const reserved = await User.findOneAndUpdate(
        {
          _id: userId,
          accountDeletionTokenHash: { $ne: "" },
          accountDeletionExpires: { $gt: new Date() },
          accountDeletionAttempts: { $lt: EMAIL_CODE_MAX_ATTEMPTS },
        },
        { $inc: { accountDeletionAttempts: 1 } },
        { returnDocument: "after" },
      ).select("accountDeletionTokenHash");

      verified = Boolean(
        reserved &&
          isEmailCodeMatch(
            reserved.accountDeletionTokenHash,
            userId,
            PURPOSE,
            code.trim(),
          ),
      );
    }

    if (!verified) {
      return apiError("كلمة المرور أو الرمز غير صحيح", "INVALID_CODE", 400);
    }

    if (user.role === "admin" && (await isLastActiveAdmin(userId))) {
      return apiError("أنت المدير الوحيد. عيّن مديراً آخر قبل حذف حسابك", "LAST_ADMIN", 409);
    }

    await deleteUserAccount(userId);

    return clearSessionCookies(
      NextResponse.json({ message: "تم حذف حسابك وكل بياناتك" }),
    );
  } catch (error) {
    console.error(error);
    return apiError("تعذر حذف الحساب", "SERVER_ERROR", 500);
  }
}
