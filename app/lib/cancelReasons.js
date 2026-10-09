// أسباب الإلغاء مشتركة بين الواجهة والخادم. المفتاح يُحفظ في قاعدة البيانات،
// والنص يُعرض للطرف الآخر وفي الإشعار.
export const PASSENGER_CANCEL_REASONS = {
  "plans-changed": "تغيّرت خططي",
  "found-alternative": "وجدت وسيلة نقل أخرى",
  "time-unsuitable": "الموعد لم يعد مناسباً",
  "driver-asked": "طلب السائق مني الإلغاء",
  other: "سبب آخر",
};

export const DRIVER_CANCEL_REASONS = {
  "car-problem": "عطل في السيارة",
  "plans-changed": "تغيّرت خططي",
  emergency: "ظرف طارئ",
  "road-weather": "حالة الطريق أو الطقس",
  "few-passengers": "عدد الركاب قليل",
  other: "سبب آخر",
};

export function cancelReasonLabel(reason, kind = "passenger") {
  const labels =
    kind === "driver" ? DRIVER_CANCEL_REASONS : PASSENGER_CANCEL_REASONS;
  return labels[reason?.code] || "";
}
