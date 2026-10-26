// شروط استعلامات MongoDB المستخدمة في أكثر من مكان. الملف لا يستورد عبر
// الاسم المستعار @/ حتى تختبره اختبارات التكامل مباشرة.
import { normalizePlaceKey } from "@waselni/shared/validation";

// هل اسم المكان المحفوظ في التنبيه (حقل key) جزء من أحد أسماء الرحلة؟
// $literal يمنع تفسير اسم مكان يبدأ بـ $ كمسار حقل.
function placeMatches(key, places) {
  return {
    $or: places.map((place) => ({
      $gte: [{ $indexOfCP: [{ $literal: place }, key] }, 0],
    })),
  };
}

/**
 * تنبيهات «أبلغني» الفعّالة التي تطابق رحلة جديدة، بنفس منطق البحث: جزء من
 * اسم الانطلاق أو محطة، وجزء من اسم الوجهة أو محطة. التاريخ يُطابق لاحقاً لأن
 * الرحلات المتكررة تُنشر دفعة واحدة بتواريخ مختلفة.
 */
export function rideAlertFilter(ride) {
  const stops = ride.stops || [];
  const fromPlaces = [ride.from, ...stops].map(normalizePlaceKey);
  const toPlaces = [ride.to, ...stops].map(normalizePlaceKey);

  return {
    active: true,
    user: { $ne: ride.driver },
    // تنبيه «رحلات نسائية فقط» لا يطابق رحلة عادية.
    ...(ride.womenOnly ? {} : { womenOnly: false }),
    $expr: {
      $and: [
        placeMatches("$fromKey", fromPlaces),
        placeMatches("$toKey", toPlaces),
      ],
    },
  };
}

/**
 * رحلات السائق التي تدخل في نسبة الإلغاء: فيها مقاعد محجوزة، وإما اكتملت أو
 * ألغاها السائق بسبب. إلغاء الإدارة لا يحمل سبباً فلا يُحسب على السائق، والمقاعد
 * لا تُعاد عند إلغاء الرحلة فتبقى المحجوزة ظاهرة في availableSeats.
 */
export function driverReliabilityMatch(driverObjectId) {
  return {
    driver: driverObjectId,
    $or: [
      { status: "completed" },
      { status: "cancelled", "cancelReason.code": { $exists: true } },
    ],
    $expr: { $lt: ["$availableSeats", "$seats"] },
  };
}
