import L from "leaflet";

function pin(variant, label, size) {
  return L.divIcon({
    className: "map-pin-container",
    html: `<span class="map-pin ${variant}"><span>${label}</span></span>`,
    iconSize: [size, size],
    // رأس الدبوس المدبب يقع أسفل المربع بعد تدويره.
    iconAnchor: [size / 2, size * 1.2],
    popupAnchor: [0, -size],
    tooltipAnchor: [0, -size * 1.1],
  });
}

const DOT = '<i class="map-pin-dot"></i>';

export const fromIcon = pin("", DOT, 32);
export const toIcon = pin("map-pin-to", DOT, 32);

export function stopIcon(index) {
  return pin("map-pin-stop", String(index + 1), 26);
}

export const personIcon = L.divIcon({
  className: "person-marker-container",
  html: '<span class="person-marker"></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const CAR_SVG =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 16V11l2-5a2 2 0 0 1 1.9-1.3h6.2A2 2 0 0 1 17 6l2 5v5"/><path d="M3 16h18v3H3zM5 11h14"/></svg>';

// علامة السائق المباشرة: نبضة حول سيارة، وسهم يدور باتجاه الحركة إن عُرف.
export function driverIcon({ heading = null, stale = false } = {}) {
  const arrow = Number.isFinite(heading)
    ? `<span class="driver-marker-heading" style="transform: rotate(${Math.round(heading)}deg)"></span>`
    : "";

  return L.divIcon({
    className: "driver-marker-container",
    html: `<span class="driver-marker${stale ? " driver-marker-stale" : ""}">${arrow}<span class="driver-marker-body">${CAR_SVG}</span></span>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    tooltipAnchor: [0, -24],
  });
}

// بلاطات OpenStreetMap افتراضياً (تُهدَّأ ألوانها في CSS لتُبرز المسار).
// مع NEXT_PUBLIC_MAP_PROVIDER=stadia تُستخدم بلاطات Stadia، وNEXT_PUBLIC_MAP_TILE_URL
// يغلب الاثنين لأي مزوّد آخر.
const STADIA_KEY = process.env.NEXT_PUBLIC_STADIA_API_KEY;
const STADIA_TILES = `https://tiles.stadiamaps.com/tiles/osm_bright/{z}/{x}/{y}{r}.png${STADIA_KEY ? `?api_key=${STADIA_KEY}` : ""}`;
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const useStadia = process.env.NEXT_PUBLIC_MAP_PROVIDER === "stadia";

export const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL ||
  (useStadia
    ? STADIA_TILES
    : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png");
export const TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION ||
  (useStadia
    ? '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> ' +
      OSM_ATTRIBUTION
    : OSM_ATTRIBUTION);

export const ROUTE_CASING_STYLE = {
  color: "#ffffff",
  weight: 9,
  opacity: 0.95,
  lineCap: "round",
  lineJoin: "round",
};

export const ROUTE_STYLE = {
  color: "#0b5bd3",
  weight: 5,
  opacity: 1,
  lineCap: "round",
  lineJoin: "round",
};
