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
