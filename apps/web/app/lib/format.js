// أرقام لاتينية داخل نص عربي حتى تتطابق مع الأسعار وحقول الإدخال.
const LOCALE = "ar-u-nu-latn";

export const CURRENCY_LABEL = "ل.س";

export function formatDateTime(value) {
  if (!value) return "";

  return new Date(value).toLocaleString(LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDate(value) {
  if (!value) return "";

  return new Date(value).toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatTime(value) {
  if (!value) return "";

  return new Date(value).toLocaleTimeString(LOCALE, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDay(value) {
  if (!value) return "";

  return new Date(value).toLocaleDateString(LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function formatPrice(value) {
  return `${Number(value || 0).toLocaleString("en-US")} ${CURRENCY_LABEL}`;
}

export function formatRating(value) {
  const rating = Number(value || 0);
  return rating > 0 ? rating.toFixed(1) : "جديد";
}

// قيمة لحقل datetime-local بتوقيت المتصفح (toISOString يحوّلها إلى UTC).
export function toLocalInputValue(value) {
  if (!value) return "";

  const date = new Date(value);
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export const bookingStatusLabels = {
  pending: "قيد الانتظار",
  accepted: "مقبول",
  waitlisted: "قائمة الانتظار",
  rejected: "مرفوض",
  cancelled: "ملغى",
  completed: "مكتمل",
};

export const rideStatusLabels = {
  active: "نشطة",
  completed: "مكتملة",
  cancelled: "ملغاة",
};

export const statusBadgeClass = {
  pending: "badge-amber",
  waitlisted: "badge-amber",
  accepted: "badge-green",
  active: "badge-green",
  completed: "badge-blue",
  rejected: "badge-red",
  cancelled: "badge-red",
};

// عدد الرحلات بصيغة عربية صحيحة: رحلة واحدة، رحلتان، 3 رحلات، 11 رحلة.
export function formatRideCount(count) {
  if (count === 1) return "رحلة واحدة";
  if (count === 2) return "رحلتان";
  if (count % 100 >= 3 && count % 100 <= 10) return `${count} رحلات`;
  return `${count} رحلة`;
}
