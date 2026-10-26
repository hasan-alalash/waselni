import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { validateSameOrigin } from "@/app/lib/security";
import {
  normalizeGender,
  profileImagePattern,
  validateEmergencyContact,
} from "@waselni/shared/validation";

// حقول داخلية لا تُرسل إلى المتصفح.
const PRIVATE_USER_FIELDS =
  "-password -tokenVersion -blockedUsers " +
  "-passwordResetTokenHash -passwordResetExpires -passwordResetAttempts " +
  "-emailVerificationTokenHash -emailVerificationExpires -emailVerificationAttempts " +
  "-phoneVerificationTokenHash -phoneVerificationExpires -phoneVerificationAttempts " +
  "-accountDeletionTokenHash -accountDeletionExpires -accountDeletionAttempts " +
  "-driverVerification.licenseImage";

export async function GET() {
  try {
    await connectDB();

    const userId = await getAuthenticatedUserId();

    // الزائر حالة عادية يسأل عنها UserProvider في كل صفحة؛ إرجاع 401 هنا
    // كان يطبع خطأً أحمر في كونسول المتصفح لكل زائر.
    if (!userId) {
      return Response.json({ user: null }, { status: 200 });
    }

    const user = await User.findById(userId).select(PRIVATE_USER_FIELDS);

    if (!user) {
      return Response.json(
        {
          message: "المستخدم غير موجود",
        },
        {
          status: 404,
        },
      );
    }

    return Response.json(
      {
        user,
      },
      {
        status: 200,
      },
    );
  } catch (error) {
    console.error(error);

    return Response.json(
      {
        message: "التوكن غير صالح أو منتهي الصلاحية",
      },
      {
        status: 401,
      },
    );
  }
}

export async function PATCH(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    await connectDB();

    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        {
          message: "غير مصرح لك",
        },
        {
          status: 401,
        },
      );
    }

    const body = await request.json();

    const { profileImage, privacy } = body;
    const gender = normalizeGender(body.gender);
    // قيمة غير نصية كانت تُسقط الطلب بخطأ خادم؛ والحدود تمنع نصوصاً ضخمة.
    const text = (value, max) =>
      typeof value === "string" ? value.trim().slice(0, max) : "";
    const name = text(body.name, 80);
    const phone = text(body.phone, 30);
    const city = text(body.city, 80);
    const bio = typeof body.bio === "string" ? body.bio.trim() : "";

    if (!name) {
      return Response.json(
        {
          message: "الاسم مطلوب",
        },
        {
          status: 400,
        },
      );
    }

    if (bio && bio.length > 500) {
      return Response.json(
        {
          message: "النبذة يجب ألا تتجاوز 500 حرف",
        },
        {
          status: 400,
        },
      );
    }

    const emergencyContact =
      body.emergencyContact === undefined
        ? null
        : validateEmergencyContact(body.emergencyContact);

    if (emergencyContact?.error) {
      return Response.json(
        { message: emergencyContact.error },
        { status: 400 },
      );
    }

    const user = await User.findById(userId);

    if (!user) {
      return Response.json(
        {
          message: "المستخدم غير موجود",
        },
        {
          status: 404,
        },
      );
    }

    // التوثيق يخص الرقم نفسه؛ رقم جديد يحتاج توثيقاً جديداً.
    if (phone !== user.phone) {
      user.phoneVerified = false;
      user.phoneVerificationTokenHash = "";
      user.phoneVerificationExpires = null;
    }

    if (emergencyContact) {
      user.emergencyContact = emergencyContact.value;
    }

    user.name = name;
    user.phone = phone;
    user.city = city;
    user.bio = bio;
    // الصورة تُقبل فقط إن كانت الحالية أو ملفاً رفعه هذا المستخدم نفسه.
    const nextImage =
      typeof profileImage === "string" ? profileImage.trim() : "";
    if (
      nextImage === "" ||
      nextImage === user.profileImage ||
      // نمط كامل لا بادئة فقط: "/uploads/profile-<id>-/../../api/x" كانت
      // تُقبل وتجعل متصفح كل زائر يطلب مساراً يختاره المستخدم.
      profileImagePattern(userId).test(nextImage)
    ) {
      user.profileImage = nextImage;
    }

    // الجنس يُحدَّد مرة واحدة لأن الرحلات النسائية تعتمد عليه.
    if (gender && !user.gender) {
      user.gender = gender;
    }

    if (privacy && typeof privacy === "object") {
      user.privacy = {
        showEmail: privacy.showEmail !== false,
        showPhone: privacy.showPhone === true,
      };
    }

    await user.save();

    const updatedUser = await User.findById(userId).select(PRIVATE_USER_FIELDS);

    return Response.json(
      {
        message: "تم تحديث الملف الشخصي بنجاح",
        user: updatedUser,
      },
      {
        status: 200,
      },
    );
  } catch (error) {
    console.error(error);

    return Response.json(
      {
        message: "حدث خطأ في الخادم",
      },
      {
        status: 500,
      },
    );
  }
}
