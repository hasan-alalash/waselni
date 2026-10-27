import { createGeo } from "@waselni/shared/geo";
import { APP_VERSION } from "./session";

export {
  distanceBetween,
  formatDistance,
  formatDuration,
  hasCoordinates,
} from "@waselni/shared/geo";

// المزوّد من apps/mobile/.env.local كما في الموقع: EXPO_PUBLIC_MAP_PROVIDER=stadia
// مع مفتاح EXPO_PUBLIC_STADIA_API_KEY (التطبيق لا يملك نطاقاً تتحقق منه Stadia،
// فيحتاج المفتاح). بدونهما تُستخدم خوادم OSM العامة، وتناسب التطوير فقط.
export const MAP_PROVIDER = process.env.EXPO_PUBLIC_MAP_PROVIDER || "";
export const STADIA_KEY = process.env.EXPO_PUBLIC_STADIA_API_KEY || "";

// سياسة Nominatim وخوادم بلاطات OSM تشترط User-Agent يعرّف التطبيق.
export const USER_AGENT = `Waselni-Android/${APP_VERSION} (ride-sharing app)`;

export const { reverseGeocode, searchPlaces, geocode, fetchRoute } = createGeo({
  provider: MAP_PROVIDER,
  stadiaKey: STADIA_KEY,
  headers: { "User-Agent": USER_AGENT },
});
