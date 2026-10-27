import { isRunningInExpoGo } from "expo";
import { MAP_PROVIDER, STADIA_KEY, USER_AGENT } from "./geo";

// MapLibre مكتبة أصلية لا توجد في Expo Go: تُحمَّل في نسخة التطوير والإصدار فقط،
// وفي Expo Go تختفي الخرائط وتبقى كتابة الأماكن بالاسم.
function loadMapLibre() {
  if (isRunningInExpoGo()) return null;
  try {
    return require("@maplibre/maplibre-react-native");
  } catch {
    return null;
  }
}

export const MapLibre = loadMapLibre();
export const mapsAvailable = Boolean(MapLibre);

const useStadia = MAP_PROVIDER === "stadia" && Boolean(STADIA_KEY);

// بلاطات صورية بنفس مصدر الموقع (mapIcons.js في apps/web).
export const mapStyle = {
  version: 8,
  sources: {
    base: useStadia
      ? {
          type: "raster",
          tiles: [`https://tiles.stadiamaps.com/tiles/osm_bright/{z}/{x}/{y}.png?api_key=${STADIA_KEY}`],
          tileSize: 256,
          maxzoom: 20,
          attribution: "© Stadia Maps © OpenMapTiles © OpenStreetMap",
        }
      : {
          type: "raster",
          tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
          tileSize: 256,
          maxzoom: 19,
          attribution: "© OpenStreetMap",
        },
  },
  layers: [{ id: "base", type: "raster", source: "base" }],
};

if (MapLibre && !useStadia) {
  MapLibre.TransformRequestManager.addHeader({
    id: "osm-user-agent",
    name: "User-Agent",
    value: USER_AGENT,
    match: "openstreetmap\\.org",
  });
}

// وسط سوريا تقريباً، حين لا توجد نقاط بعد.
export const SYRIA_CENTER = [38.5, 34.8];

// [lng, lat] كما تريد MapLibre، من { lat, lng }.
export const toLngLat = (point) => [point.lng, point.lat];

// حدود تحيط بكل النقاط: [west, south, east, north].
export function boundsOf(points) {
  const lngs = points.map((point) => point.lng);
  const lats = points.map((point) => point.lat);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}
