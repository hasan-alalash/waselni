// البحث والمسارات في المتصفح. المنطق مشترك مع التطبيق في packages/shared/src/geo.js.
// مع NEXT_PUBLIC_MAP_PROVIDER=stadia تُستخدم Stadia Maps للبحث والمسارات معاً.
// المفتاح اختياري: Stadia تقبل الطلبات من النطاق المسجّل في حسابك دون مفتاح.
import { createGeo } from "@waselni/shared/geo";

export {
  decodePolyline6,
  distanceBetween,
  formatDistance,
  formatDuration,
  hasCoordinates,
} from "@waselni/shared/geo";

export const { reverseGeocode, searchPlaces, geocode, fetchRoute } = createGeo({
  // يجب أن تبقى process.env.NEXT_PUBLIC_* مكتوبة حرفياً حتى يضمّنها Next عند البناء.
  provider: process.env.NEXT_PUBLIC_MAP_PROVIDER,
  stadiaKey: process.env.NEXT_PUBLIC_STADIA_API_KEY || "",
});
