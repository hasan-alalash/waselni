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

/**
 * حجوزات الراكب التي تدخل في نسبة إلغائه: المكتملة، والمقبولة التي ألغاها هو
 * بسبب. إلغاء حجز لم يُقبل بعد (معلّق أو قائمة انتظار) لا يضرّ أحداً فلا يُحسب،
 * وكذلك الحجز على رحلة ألغاها السائق (يبقى مقبولاً ولا يحمل سبب إلغاء).
 */
export function passengerReliabilityMatch(passengerObjectId) {
  return {
    passenger: passengerObjectId,
    $or: [
      { status: "completed" },
      {
        status: "cancelled",
        "cancelReason.code": { $exists: true },
        "statusHistory.status": "accepted",
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// التحميل على دفعات بالمؤشر (cursor). المؤشر = آخر عنصر في الدفعة: قيمة حقل
// الترتيب (تاريخ) ومعرّفه معاً، حتى لا يضيع أو يتكرر عنصران لهما التاريخ نفسه.
// إن لم يرسل الطلب limit ولا cursor تبقى المسارات على ردها القديم للموقع.

export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 50;

const objectIdPattern = /^[a-f\d]{24}$/i;

export function encodeCursor(value, id) {
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Buffer.from(JSON.stringify([time, String(id)])).toString("base64url");
}

export function decodeCursor(cursor) {
  if (typeof cursor !== "string" || !cursor || cursor.length > 100) {
    return null;
  }

  try {
    const [time, id] = JSON.parse(Buffer.from(cursor, "base64url").toString());
    if (!Number.isFinite(time) || !objectIdPattern.test(id)) return null;
    return { value: new Date(time), id };
  } catch {
    return null;
  }
}

/**
 * يقرأ ?limit=&cursor= . يعيد { paginated: false } إن غابا،
 * و{ error: "INVALID_CURSOR" } لمؤشر تالف، وإلا { paginated, limit, cursor }.
 */
export function readPagination(searchParams) {
  const rawLimit = searchParams.get("limit");
  const rawCursor = searchParams.get("cursor");

  if (rawLimit === null && rawCursor === null) {
    return { paginated: false };
  }

  const cursor = rawCursor ? decodeCursor(rawCursor) : null;
  if (rawCursor && !cursor) {
    return { error: "INVALID_CURSOR" };
  }

  const parsed = Number.parseInt(rawLimit, 10);
  const limit =
    Number.isInteger(parsed) && parsed > 0
      ? Math.min(parsed, MAX_PAGE_LIMIT)
      : DEFAULT_PAGE_LIMIT;

  return { paginated: true, limit, cursor };
}

// شرط «بعد المؤشر» لترتيب تنازلي { [field]: -1, _id: -1 }.
export function afterCursor(field, cursor) {
  if (!cursor) return {};

  return {
    $or: [
      { [field]: { $lt: cursor.value } },
      { [field]: cursor.value, _id: { $lt: cursor.id } },
    ],
  };
}

// الاستعلام يطلب limit + 1: وجود العنصر الزائد يعني أن هناك دفعة تالية.
export function pageOf(docs, limit, field) {
  const items = docs.slice(0, limit);
  const last = items.at(-1);

  return {
    items,
    nextCursor:
      docs.length > limit && last ? encodeCursor(last[field], last._id) : null,
  };
}
