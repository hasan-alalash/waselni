const OSRM_BASE = "https://router.project-osrm.org/route/v1/driving/";

// اسم قصير للمكان (حي، مدينة) بدل العنوان الكامل، ليصلح للبحث وللعرض في البطاقات.
export async function reverseGeocode(lat, lng) {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14&accept-language=ar`,
    );

    if (!response.ok) {
      return "";
    }

    const data = await response.json();
    const address = data.address || {};
    const city =
      address.city ||
      address.town ||
      address.village ||
      address.municipality ||
      address.county ||
      address.state;
    const area =
      address.neighbourhood ||
      address.suburb ||
      address.quarter ||
      address.city_district;

    if (city) {
      return area && area !== city ? `${area}، ${city}` : city;
    }

    return data.name || data.display_name || "";
  } catch (error) {
    console.error(error);
    return "";
  }
}

// نتائج بحث نصي عن مكان (حتى 5) لاختيار واحد منها على الخريطة. يُستدعى عند
// الضغط على "بحث" فقط لا مع كل حرف، التزاماً بسياسة استخدام Nominatim.
export async function searchPlaces(query) {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&accept-language=ar&q=${encodeURIComponent(query)}`,
    );

    if (!response.ok) {
      return [];
    }

    const places = await response.json();
    return places
      .map((place) => {
        const address = place.address || {};
        const city =
          address.city || address.town || address.village || address.state;
        const label = place.name || place.display_name?.split("،")[0] || "";
        return {
          lat: Number(place.lat),
          lng: Number(place.lon),
          name: city && city !== label ? `${label}، ${city}` : label,
          detail: place.display_name || "",
        };
      })
      .filter((place) => Number.isFinite(place.lat) && place.name);
  } catch (error) {
    console.error(error);
    return [];
  }
}

// يبحث عن إحداثيات مكان مكتوب بالاسم. يعيد { lat, lng } أو null إن لم يُعثر عليه.
export async function geocode(name) {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=ar&q=${encodeURIComponent(name)}`,
    );

    if (!response.ok) {
      return null;
    }

    const [place] = await response.json();
    const lat = Number(place?.lat);
    const lng = Number(place?.lon);

    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  } catch (error) {
    console.error(error);
    return null;
  }
}

// points: [{ lat, lng }, ...] بترتيب المرور. يعيد null إن تعذر حساب المسار.
export async function fetchRoute(points, { withGeometry = true } = {}) {
  if (points.length < 2) {
    return null;
  }

  try {
    const coordinates = points
      .map((point) => `${point.lng},${point.lat}`)
      .join(";");
    const response = await fetch(
      `${OSRM_BASE}${coordinates}?overview=${withGeometry ? "full" : "false"}&geometries=geojson`,
    );
    const data = await response.json();
    const route = data.code === "Ok" ? data.routes?.[0] : null;

    if (!route) {
      return null;
    }

    return {
      distance: route.distance,
      duration: route.duration,
      // مدة ومسافة كل مقطع بين نقطتين متتاليتين، لتقدير وقت الوصول لكل محطة.
      legs: (route.legs || []).map((leg) => ({
        distance: leg.distance,
        duration: leg.duration,
      })),
      positions: withGeometry
        ? route.geometry.coordinates.map(([lng, lat]) => [lat, lng])
        : [],
    };
  } catch (error) {
    console.error(error);
    return null;
  }
}

export function formatDistance(meters) {
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} كم`;
}

export function formatDuration(seconds) {
  const minutes = Math.round(seconds / 60);

  if (minutes < 60) {
    return `${minutes} دقيقة`;
  }

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} س ${rest} د` : `${hours} ساعة`;
}

// المسافة بالأمتار بين نقطتين على خط مستقيم (haversine).
export function distanceBetween(a, b) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latDelta = toRadians(b.lat - a.lat);
  const lngDelta = toRadians(b.lng - a.lng);
  const h =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(toRadians(a.lat)) *
      Math.cos(toRadians(b.lat)) *
      Math.sin(lngDelta / 2) ** 2;

  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

export function hasCoordinates(location) {
  return Number.isFinite(location?.lat) && Number.isFinite(location?.lng);
}
