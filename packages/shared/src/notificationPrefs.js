// فئات إشعارات الهاتف (Push) التي يتحكم بها المستخدم.
// الإشعار داخل التطبيق يُحفظ دائماً؛ التفضيلات تحدد فقط هل يصل إلى الهاتف.
export const NOTIFICATION_CATEGORIES = {
  messages: "رسائل المحادثات",
  bookings: "الحجوزات وتغييرات الرحلات",
  alerts: "تنبيهات الرحلات والسائقين المتابَعين",
  announcements: "إعلانات وصلني",
};

const TYPE_CATEGORY = {
  "new-message": "messages",
  "booking-created": "bookings",
  "booking-status": "bookings",
  "ride-updated": "bookings",
  "ride-cancelled": "bookings",
  "ride-tracking": "bookings",
  "ride-question": "bookings",
  "review-request": "bookings",
  "ride-alert": "alerts",
  "favorite-driver": "alerts",
  announcement: "announcements",
  // sos وdriver-verification بلا فئة: تصل دائماً ولا يمكن إيقافها.
};

export function notificationCategory(type) {
  return TYPE_CATEGORY[type] || null;
}

// يحوّل أي مدخل إلى كائن كامل؛ الحقل الغائب يعني «مفعّل».
export function normalizeNotificationPrefs(input) {
  const source = input && typeof input === "object" ? input : {};

  return Object.fromEntries(
    Object.keys(NOTIFICATION_CATEGORIES).map((key) => [
      key,
      source[key] !== false,
    ]),
  );
}

export function allowsPush(prefs, type) {
  const category = notificationCategory(type);
  return !category || prefs?.[category] !== false;
}
