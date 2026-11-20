import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import User from "@/app/models/User";
import { EMAIL_VERIFICATION_REQUIRED } from "@/app/lib/features";
import { validateLoginInput, validateRegisterInput } from "@waselni/shared/validation";

// منطق الحساب المشترك بين الموقع (ملف ارتباط) وتطبيق الجوال (توكنات).
// كل دالة تعيد { user } عند النجاح أو { error: Response } عند الرفض.

// تُقارن كلمة المرور بها عند عدم وجود الحساب حتى يتساوى زمن الرد، فلا يكشف
// التوقيت أي البريدات مسجلة.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("waselni-dummy-password", 10);

function fail(message, status, code) {
  return { error: Response.json({ message, code }, { status }) };
}

export function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email };
}

// يعيد { email } بعد التحقق من الشكل (لتطبيق حد الحساب قبل bcrypt)، ثم
// checkPassword للمقارنة الفعلية.
export function parseLogin(body) {
  const validation = validateLoginInput(body);
  return validation.error
    ? fail(validation.error, 400, "VALIDATION_FAILED")
    : { value: validation.value };
}

export async function checkPassword({ email, password }) {
  const user = await User.findOne({ email });
  const isPasswordCorrect = await bcrypt.compare(
    password,
    user?.password || DUMMY_PASSWORD_HASH,
  );

  if (!user || !isPasswordCorrect) {
    return fail(
      "البريد الإلكتروني أو كلمة المرور غير صحيحة",
      401,
      "INVALID_CREDENTIALS",
    );
  }

  // تُفحص بعد كلمة المرور، وإلا كشفت أي كلمة مرور خاطئة أن الحساب موجود.
  if (user.status === "suspended") {
    return fail(
      "تم تعليق هذا الحساب. تواصل مع الإدارة.",
      403,
      "ACCOUNT_SUSPENDED",
    );
  }

  // التأكيد مفروض: لا دخول قبل إدخال رمز البريد. الإدارة مستثناة حتى لا يُقفل
  // حساب مدير لم يُؤكد بريده. العميل يفتح شاشة الرمز ويطلب رمزاً جديداً.
  if (
    EMAIL_VERIFICATION_REQUIRED &&
    !user.emailVerified &&
    user.role !== "admin"
  ) {
    return fail(
      "أكّد بريدك الإلكتروني أولاً. سنرسل إليك رمز التأكيد",
      403,
      "EMAIL_NOT_VERIFIED",
    );
  }

  return { user };
}

export async function registerAccount(body) {
  const validation = validateRegisterInput(body);

  if (validation.error) {
    return fail(validation.error, 400, "VALIDATION_FAILED");
  }

  const { name, email, password, phone, gender } = validation.value;

  if (await User.exists({ email })) {
    return fail("البريد الإلكتروني مستخدم مسبقاً", 400, "EMAIL_TAKEN");
  }

  try {
    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      phone,
      gender,
      privacy: { showEmail: true, showPhone: false },
    });

    return { user };
  } catch (error) {
    // طلبان متزامنان بالبريد نفسه: الثاني يصطدم بالفهرس الفريد.
    if (error?.code === 11000) {
      return fail("البريد الإلكتروني مستخدم مسبقاً", 409, "EMAIL_TAKEN");
    }

    throw error;
  }
}

/**
 * حساب لبريد أكّده مزوّد OAuth (Google/Apple): يُنشأ إن لم يوجد.
 * حساب محلي لم يُؤكَّد بريده قد يكون أنشأه شخص آخر، فتُبطل كلمة مروره
 * وجلساته قبل تسليمه لمالك البريد الحقيقي.
 */
export async function findOrCreateOAuthUser({ email, name, image }) {
  let user = await User.findOne({ email });

  if (user?.status === "suspended") {
    return fail(
      "تم تعليق هذا الحساب. تواصل مع الإدارة.",
      403,
      "ACCOUNT_SUSPENDED",
    );
  }

  if (!user) {
    user = await User.create({
      name: name || email.split("@")[0],
      email,
      password: await bcrypt.hash(`${email}-${crypto.randomUUID()}`, 10),
      profileImage: image || "",
      emailVerified: true,
    });
  } else if (!user.emailVerified || (!user.profileImage && image)) {
    if (!user.emailVerified) {
      user.password = await bcrypt.hash(`${email}-${crypto.randomUUID()}`, 10);
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      user.emailVerified = true;
    }
    user.profileImage = user.profileImage || image || "";
    await user.save();
  }

  return { user };
}
