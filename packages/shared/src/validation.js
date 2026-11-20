import {
  DRIVER_CANCEL_REASONS,
  PASSENGER_CANCEL_REASONS,
} from "./cancelReasons.js";

export function validateRegisterInput(input = {}) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const email = normalizeEmail(input.email);
  const password = typeof input.password === "string" ? input.password : "";
  const phone = normalizeText(input.phone);
  const gender = normalizeGender(input.gender);

  if (!name || !email || !password) {
    return { error: "الاسم والبريد الإلكتروني وكلمة المرور مطلوبة" };
  }

  if (!email.includes("@") || email.length > 254) {
    return { error: "البريد الإلكتروني غير صالح" };
  }

  if (password.length < 8) {
    return { error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل" };
  }

  if (!gender) {
    return { error: "اختر الجنس" };
  }

  return { value: { name, email, password, phone, gender } };
}

export function validateLoginInput(input = {}) {
  const email = normalizeEmail(input.email);
  const password = typeof input.password === "string" ? input.password : "";

  if (!email || !password) {
    return { error: "البريد الإلكتروني وكلمة المرور مطلوبان" };
  }

  return { value: { email, password } };
}

export function validateRideInput(input = {}, options = {}) {
  const from = normalizeText(input.from);
  const to = normalizeText(input.to);
  const carType = normalizeText(input.carType);
  const carModel = normalizeText(input.carModel);
  const carColor = normalizeText(input.carColor);
  const date = input.date;
  const expectedArrival = input.expectedArrival;
  const returnDate = input.returnDate;
  const tripType = input.tripType === "round-trip" ? "round-trip" : "one-way";
  const seats = Number(input.seats);
  const price = Number(input.price);
  const luggageLimit = Number(input.luggageLimit ?? 0);
  const fromLocation = normalizeLocation(input.fromLocation);
  const toLocation = normalizeLocation(input.toLocation);
  const recurrence = normalizeRecurrence(input.recurrence);

  if (!from || !to || !carType || !carModel || !carColor || !date) {
    return { error: "جميع الحقول المطلوبة يجب إدخالها" };
  }

  if (from.toLocaleLowerCase() === to.toLocaleLowerCase()) {
    return { error: "نقطة الانطلاق والوجهة يجب أن تكونا مختلفتين" };
  }

  if (options.requireLocations && (!fromLocation || !toLocation)) {
    return { error: "يجب تحديد نقطة الانطلاق والوجهة من الخريطة" };
  }

  if (input.recurrence?.enabled === true && !recurrence.enabled) {
    return { error: "حدد أيام التكرار وتاريخ نهايته بشكل صحيح" };
  }

  if (!Number.isInteger(seats) || seats < 1) {
    return { error: "عدد المقاعد يجب أن يكون رقماً صحيحاً أكبر من صفر" };
  }

  if (!Number.isInteger(price) || price < 0) {
    return { error: "السعر يجب أن يكون رقماً صحيحاً غير سالب" };
  }

  const dateValue = new Date(date);

  if (Number.isNaN(dateValue.getTime())) {
    return { error: "التاريخ غير صالح" };
  }

  if (dateValue.getTime() <= Date.now()) {
    return { error: "تاريخ الرحلة يجب أن يكون في المستقبل" };
  }

  const arrivalValue = expectedArrival ? new Date(expectedArrival) : null;
  const returnValue = returnDate ? new Date(returnDate) : null;

  if (arrivalValue && Number.isNaN(arrivalValue.getTime())) {
    return { error: "وقت الوصول المتوقع غير صالح" };
  }

  if (arrivalValue && arrivalValue.getTime() < dateValue.getTime()) {
    return { error: "وقت الوصول يجب أن يكون بعد وقت الانطلاق" };
  }

  if (tripType === "round-trip" && (!returnValue || returnValue <= dateValue)) {
    return { error: "رحلة العودة يجب أن تكون بعد رحلة الذهاب" };
  }

  if (!Number.isInteger(luggageLimit) || luggageLimit < 0) {
    return { error: "عدد الأمتعة يجب أن يكون رقماً صحيحاً غير سالب" };
  }

  if (recurrence.enabled && recurrence.endDate < dateValue) {
    return { error: "نهاية التكرار يجب أن تكون بعد تاريخ الرحلة" };
  }

  return {
    value: {
      from,
      to,
      date: dateValue,
      expectedArrival: arrivalValue,
      tripType,
      returnDate: returnValue,
      seats,
      price,
      luggageLimit,
      carType,
      carModel,
      carColor,
      fromLocation,
      toLocation,
      recurrence,
      allowsSmoking: input.allowsSmoking === true,
      allowsPets: input.allowsPets === true,
      allowsMusic: input.allowsMusic !== false,
      womenOnly: input.womenOnly === true,
      bookingMode: input.bookingMode === "automatic" ? "automatic" : "manual",
      waitlistEnabled: input.waitlistEnabled !== false,
      notes: normalizeText(input.notes, 1000),
      ...normalizeStops(input.stops),
    },
  };
}

const MAX_STOPS = 8;

// المحطة تُرسل كنص (اسم فقط) أو ككائن { name, lat, lng } مختار من الخريطة.
// `stops` تحفظ الأسماء بالترتيب، و`stopPoints` تحفظ ما له إحداثيات صالحة.
function normalizeStops(value) {
  const stops = [];
  const stopPoints = [];

  for (const item of Array.isArray(value) ? value.slice(0, MAX_STOPS) : []) {
    const name = normalizeText(typeof item === "string" ? item : item?.name);

    if (!name) {
      continue;
    }

    stops.push(name);

    const location = typeof item === "string" ? null : normalizeLocation(item);

    if (location) {
      stopPoints.push({ name, ...location });
    }
  }

  return { stops, stopPoints };
}

export function validateBookingInput(input = {}) {
  const rideId = normalizeText(input.rideId);
  const seats = Number(input.seats);

  if (!/^[a-f\d]{24}$/i.test(rideId) || !Number.isInteger(seats) || seats < 1) {
    return { error: "معرف الرحلة وعدد المقاعد يجب أن يكونا صالحين" };
  }

  return { value: { rideId, seats } };
}

// سبب الإلغاء إلزامي، والملاحظة اختيارية إلا مع «سبب آخر».
export function validateCancelReason(input, kind = "passenger") {
  const labels =
    kind === "driver" ? DRIVER_CANCEL_REASONS : PASSENGER_CANCEL_REASONS;
  const code = typeof input?.code === "string" ? input.code : "";
  const note = normalizeText(input?.note, 300);

  if (!Object.hasOwn(labels, code)) {
    return { error: "اختر سبب الإلغاء" };
  }

  if (code === "other" && !note) {
    return { error: "اكتب سبب الإلغاء" };
  }

  return { value: { code, note } };
}

// تنبيه «أبلغني عند توفر رحلة» يطابق البحث نفسه: جزء من اسم المكان.
export function validateRideAlertInput(input = {}) {
  const from = normalizeText(input.from, 80);
  const to = normalizeText(input.to, 80);
  const date = typeof input.date === "string" ? input.date.trim() : "";

  if (!from || !to) {
    return { error: "حدّد مكان الانطلاق والوجهة" };
  }

  if (normalizePlaceKey(from) === normalizePlaceKey(to)) {
    return { error: "نقطة الانطلاق والوجهة يجب أن تكونا مختلفتين" };
  }

  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { error: "التاريخ غير صالح" };
  }

  return {
    value: {
      from,
      to,
      fromKey: normalizePlaceKey(from),
      toKey: normalizePlaceKey(to),
      date,
      womenOnly: input.womenOnly === true,
    },
  };
}

export function normalizePlaceKey(value) {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase()
    .replace(/\s+/g, " ");
}

// فترات اليوم بساعات المنطقة الزمنية للتطبيق؛ «الليل» يلتف بعد منتصف الليل.
export const TIME_OF_DAY_RANGES = {
  morning: [5, 12],
  afternoon: [12, 17],
  evening: [17, 22],
  night: [22, 5],
};

// يعيد شرط $expr يطابق الرحلات التي تنطلق في إحدى الفترات المطلوبة، أو null.
export function timeOfDayCondition(value, timezone) {
  const periods = [
    ...new Set(
      String(value ?? "")
        .split(",")
        .map((period) => period.trim())
        .filter((period) => Object.hasOwn(TIME_OF_DAY_RANGES, period)),
    ),
  ];

  if (periods.length === 0) {
    return null;
  }

  const hour = { $hour: { date: "$date", timezone } };
  const conditions = periods.map((period) => {
    const [start, end] = TIME_OF_DAY_RANGES[period];
    const range = [{ $gte: [hour, start] }, { $lt: [hour, end] }];
    return start < end ? { $and: range } : { $or: range };
  });

  return conditions.length === 1 ? conditions[0] : { $or: conditions };
}

export const REVIEW_ASPECTS = {
  punctuality: "الالتزام بالوقت",
  driving: "أسلوب القيادة",
  cleanliness: "نظافة السيارة",
};

// تفاصيل التقييم اختيارية؛ ما يُرسل منها يجب أن يكون رقماً صحيحاً من 1 إلى 5.
export function validateReviewDetails(input) {
  const details = {};

  if (input === undefined || input === null) {
    return { value: details };
  }

  if (typeof input !== "object") {
    return { error: "تفاصيل التقييم غير صالحة" };
  }

  for (const aspect of Object.keys(REVIEW_ASPECTS)) {
    const raw = input[aspect];

    if (raw === undefined || raw === null || raw === "") {
      continue;
    }

    const value = Number(raw);

    if (!Number.isInteger(value) || value < 1 || value > 5) {
      return { error: "تفاصيل التقييم يجب أن تكون بين 1 و5" };
    }

    details[aspect] = value;
  }

  return { value: details };
}

export function validateQuestionText(value) {
  const text = normalizeText(value, 500);

  if (text.length < 3) {
    return { error: "اكتب سؤالك (3 أحرف على الأقل)" };
  }

  return { value: text };
}

// نقطة الالتقاء المرسلة في المحادثة: إحداثيات صالحة ووصف قصير اختياري.
export function normalizeMeetingPoint(value) {
  const location = normalizeLocation(value);

  if (!location) {
    return null;
  }

  return { ...location, label: normalizeText(value?.label, 120) };
}

// رقم دولي لإرسال الرسائل النصية: 09xxxxxxxx السوري يصبح +9639xxxxxxxx.
export function normalizePhoneNumber(value) {
  let phone = typeof value === "string" ? value.replace(/[\s()-]/g, "") : "";

  if (phone.startsWith("00")) {
    phone = `+${phone.slice(2)}`;
  } else if (/^09\d{8}$/.test(phone)) {
    phone = `+963${phone.slice(1)}`;
  }

  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : "";
}

export function validateEmergencyContact(input) {
  const name = normalizeText(input?.name, 80);
  const rawPhone = normalizeText(input?.phone, 30);

  if (!name && !rawPhone) {
    return { value: { name: "", phone: "" } };
  }

  const phone = normalizePhoneNumber(rawPhone);

  if (!name || !phone) {
    return { error: "اكتب اسم جهة الطوارئ ورقماً صحيحاً مثل 09xxxxxxxx" };
  }

  return { value: { name, phone } };
}

export const SUPPORT_CATEGORIES = {
  account: "الحساب وتسجيل الدخول",
  booking: "الحجوزات والرحلات",
  safety: "السلامة أو بلاغ عاجل",
  payment: "الدفع والأسعار",
  deletion: "حذف الحساب أو البيانات",
  other: "أخرى",
};

export function validateSupportInput(input = {}) {
  const name = normalizeText(input.name, 80);
  const email = normalizeEmail(input.email).slice(0, 254);
  const message = normalizeText(input.message, 2000);
  const category = Object.hasOwn(SUPPORT_CATEGORIES, input.category)
    ? input.category
    : "other";

  if (!name || !email || !message) {
    return { error: "الاسم والبريد ونص الرسالة مطلوبة" };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "البريد الإلكتروني غير صالح" };
  }

  if (message.length < 10) {
    return { error: "اشرح طلبك في 10 أحرف على الأقل" };
  }

  return { value: { name, email, category, message } };
}

export function validateAnnouncementInput(input = {}) {
  const title = normalizeText(input.title, 120);
  const body = normalizeText(input.body, 600);
  const level = input.level === "warning" ? "warning" : "info";
  const endsAt = input.endsAt ? new Date(input.endsAt) : null;

  if (!title) {
    return { error: "عنوان الإعلان مطلوب" };
  }

  if (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= new Date())) {
    return { error: "تاريخ انتهاء الإعلان يجب أن يكون في المستقبل" };
  }

  return {
    value: { title, body, level, endsAt, notify: input.notify === true },
  };
}

// ألوان شرائح الشريط الإعلاني في الرئيسية. المفتاح يُحفظ، والتطبيق يرسم التدرج.
export const BANNER_THEMES = {
  blue: "أزرق (وصلني)",
  amber: "كهرماني",
  green: "أخضر",
  purple: "بنفسجي",
  dark: "داكن",
};

export const BANNER_INTERVAL_MIN = 3;
export const BANNER_INTERVAL_MAX = 30;
export const BANNER_INTERVAL_DEFAULT = 5;

// صور الشريط تُرفع إلى uploads/ باسم banner-<uuid>.<ext> ويُحفظ مسارها النسبي.
export const BANNER_IMAGE_PATTERN =
  /^\/uploads\/banner-[0-9a-f-]{36}\.(?:jpg|png|webp|gif)$/;

export function validateBannerInterval(value) {
  const seconds = Math.round(Number(value));

  if (
    !Number.isFinite(seconds) ||
    seconds < BANNER_INTERVAL_MIN ||
    seconds > BANNER_INTERVAL_MAX
  ) {
    return {
      error: `مدة ظهور الشريحة بين ${BANNER_INTERVAL_MIN} و${BANNER_INTERVAL_MAX} ثانية`,
    };
  }

  return { value: seconds };
}

// شريحة في الشريط الإعلاني (إعلان شركة أو رسالة من الإدارة). تحتاج عنواناً
// أو صورة على الأقل، والرابط https فقط حتى لا يُستغل الشريط لفتح روابط خطرة.
export function validateBannerInput(input = {}) {
  const title = normalizeText(input.title, 80);
  const subtitle = normalizeText(input.subtitle, 200);
  const ctaLabel = normalizeText(input.ctaLabel, 24);
  const sponsor = normalizeText(input.sponsor, 60);
  const theme = Object.hasOwn(BANNER_THEMES, input.theme) ? input.theme : "blue";
  const imageUrl = typeof input.imageUrl === "string" ? input.imageUrl.trim() : "";
  const linkUrl = typeof input.linkUrl === "string" ? input.linkUrl.trim() : "";
  const order = Number.isFinite(Number(input.order))
    ? Math.min(Math.max(Math.round(Number(input.order)), 0), 999)
    : 0;
  const startsAt = input.startsAt ? new Date(input.startsAt) : null;
  const endsAt = input.endsAt ? new Date(input.endsAt) : null;

  if (!title && !imageUrl) {
    return { error: "اكتب عنواناً للشريحة أو أضف صورة" };
  }

  if (imageUrl && !BANNER_IMAGE_PATTERN.test(imageUrl)) {
    return { error: "الصورة غير صالحة. ارفعها من لوحة الإدارة" };
  }

  if (linkUrl) {
    let parsed = null;

    try {
      parsed = new URL(linkUrl);
    } catch {
      parsed = null;
    }

    if (!parsed || parsed.protocol !== "https:" || linkUrl.length > 500) {
      return { error: "الرابط يجب أن يبدأ بـ https://" };
    }
  }

  if (startsAt && Number.isNaN(startsAt.getTime())) {
    return { error: "تاريخ البدء غير صالح" };
  }

  if (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= new Date())) {
    return { error: "تاريخ انتهاء الشريحة يجب أن يكون في المستقبل" };
  }

  if (startsAt && endsAt && endsAt <= startsAt) {
    return { error: "تاريخ الانتهاء يجب أن يلي تاريخ البدء" };
  }

  return {
    value: {
      title,
      subtitle,
      ctaLabel,
      sponsor,
      theme,
      imageUrl,
      linkUrl,
      order,
      startsAt,
      endsAt,
    },
  };
}

// قوة كلمة المرور لمؤشر التسجيل: 1 ضعيفة (أقل من 8)، 2 متوسطة، 3 قوية
// (12 فأكثر بأرقام وغير أرقام). القبول الفعلي يحدده validateRegisterInput.
export function getPasswordStrength(password) {
  if (!password) return null;
  if (password.length < 8) return { label: "ضعيفة", level: 1 };
  if (password.length >= 12 && /\d/.test(password) && /\D/.test(password)) {
    return { label: "قوية", level: 3 };
  }
  return { label: "متوسطة", level: 2 };
}

export const REPORT_CATEGORIES = {
  safety: "خطر على السلامة",
  harassment: "تحرش أو إساءة",
  "no-show": "لم يحضر أو ألغى في آخر لحظة",
  fraud: "احتيال أو طلب مال إضافي",
  profile: "ملف شخصي مزيف أو مخالف",
  other: "أخرى",
};

export function normalizeReportCategory(value) {
  return Object.hasOwn(REPORT_CATEGORIES, value) ? value : "other";
}

// عبارة يكتبها المستخدم حرفياً قبل حذف حسابه، حتى لا يُحذف بضغطة خاطئة.
export const DELETE_ACCOUNT_PHRASE = "حذف حسابي";

export function isDeleteConfirmation(value) {
  return (
    typeof value === "string" &&
    value.trim().replace(/\s+/g, " ") === DELETE_ACCOUNT_PHRASE
  );
}

// بيانات الجهاز التي يرسلها تطبيق الجوال مع الدخول؛ تظهر في «الأجهزة المسجّلة».
export function normalizeClientInfo(input = {}) {
  const platform = ["android", "ios"].includes(input.platform)
    ? input.platform
    : "other";
  const appVersion = /^\d{1,3}(\.\d{1,3}){0,2}$/.test(input.appVersion || "")
    ? input.appVersion
    : "";

  return {
    deviceName: normalizeText(input.deviceName, 80),
    platform,
    appVersion,
  };
}

// يقارن رقمي نسختين مثل "1.4.2" و"1.10.0": سالب إن كانت الأولى أقدم.
export function compareVersions(a, b) {
  const left = String(a || "0").split(".").map(Number);
  const right = String(b || "0").split(".").map(Number);

  for (let index = 0; index < 3; index += 1) {
    const difference = (left[index] || 0) - (right[index] || 0);
    if (difference !== 0) return Math.sign(difference);
  }

  return 0;
}

export function normalizeGender(value) {
  return value === "male" || value === "female" ? value : "";
}

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

// مسار صورة رفعها المستخدم نفسه عبر /api/profile/image بالضبط، لا بادئة فقط.
export function profileImagePattern(userId) {
  return new RegExp(
    `^/uploads/(profile-${userId}-[0-9a-f-]{36}\\.(?:jpg|png|webp|gif))$`,
  );
}

// الحد الأقصى يمنع تخزين نصوص بحجم ميغابايتات تُعرض لاحقاً لكل الزوار.
function normalizeText(value, maxLength = 200) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function normalizeLocation(value) {
  const lat = Number(value?.lat);
  const lng = Number(value?.lng);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  return { lat, lng };
}

function normalizeRecurrence(value = {}) {
  const enabled = value.enabled === true;
  const days = Array.isArray(value.days)
    ? [
        ...new Set(
          value.days
            .map(Number)
            .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6),
        ),
      ]
    : [];
  const endDate = value.endDate ? new Date(value.endDate) : null;

  return {
    enabled:
      enabled && days.length > 0 && endDate && !Number.isNaN(endDate.getTime()),
    days,
    endDate: endDate && !Number.isNaN(endDate.getTime()) ? endDate : null,
    groupId: typeof value.groupId === "string" ? value.groupId : "",
  };
}
