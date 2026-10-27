// البحث عن الأماكن والمسارات، مشترك بين الموقع (المتصفح) والتطبيق.
// createGeo({ provider, stadiaKey, headers }) يعيد الدوال حسب المزوّد:
// - provider = "stadia": Stadia Maps للبحث (Pelias) والمسارات (Valhalla).
// - غير ذلك: الخوادم العامة Nominatim وOSRM، وهي تحظر التطبيقات عند ازدياد
//   الاستخدام، فتناسب التطوير فقط.
// headers: ترويسات إضافية لكل طلب. التطبيق يرسل User-Agent يعرّف به نفسه
// (تشترطه سياسة Nominatim)، والمتصفح لا يسمح بتغييره.
// لا تُستدعى دوال البحث مع كل حرف، فقط عند طلب صريح (سياسة Nominatim).

const OSRM_BASE = "https://router.project-osrm.org/route/v1/driving/";
const STADIA_BASE = "https://api.stadiamaps.com";

// خط Valhalla مرمّز بدقة 6 خانات عشرية (polyline6).
export function decodePolyline6(encoded) {
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    for (const axis of [0, 1]) {
      let result = 0;
      let shift = 0;
      let byte;

      do {
        byte = encoded.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20);

      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 0) lat += delta;
      else lng += delta;
    }

    points.push([lat / 1e6, lng / 1e6]);
  }

  return points;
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

// اسم مختصر من نتيجة Pelias: «الحي، المدينة» أو المدينة وحدها.
function stadiaPlaceName(properties = {}) {
  const city = properties.locality || properties.county || properties.region;
  const area = properties.neighbourhood || properties.borough;
  const name = properties.name || "";

  if (["locality", "county", "region"].includes(properties.layer)) {
    return name || city || "";
  }

  if (area && city && area !== city) return `${area}، ${city}`;
  return city && name && city !== name ? `${name}، ${city}` : name || city || "";
}

export function createGeo({ provider, stadiaKey = "", headers = {} } = {}) {
  const useStadia = provider === "stadia";
  const get = (url) => fetch(url, { headers });

  function stadiaUrl(path, params = {}) {
    const query = new URLSearchParams({
      ...params,
      ...(stadiaKey ? { api_key: stadiaKey } : {}),
    });
    return `${STADIA_BASE}${path}?${query}`;
  }

  async function stadiaGeocode(text, size) {
    const response = await get(
      stadiaUrl("/geocoding/v1/search", {
        text,
        size: String(size),
        lang: "ar",
      }),
    );

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return (data.features || [])
      .map((feature) => {
        const [lng, lat] = feature.geometry?.coordinates || [];
        return {
          lat: Number(lat),
          lng: Number(lng),
          name: stadiaPlaceName(feature.properties),
          detail: feature.properties?.label || "",
        };
      })
      .filter((place) => Number.isFinite(place.lat) && place.name);
  }

  async function stadiaRoute(points, withGeometry) {
    const response = await fetch(stadiaUrl("/route/v1"), {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        locations: points.map((point) => ({
          lat: point.lat,
          lon: point.lng,
          type: "break",
        })),
        costing: "auto",
        units: "kilometers",
      }),
    });

    if (!response.ok) {
      return null;
    }

    const { trip } = await response.json();

    if (!trip?.summary) {
      return null;
    }

    // Valhalla تعيد المسافة بالكيلومتر؛ بقية التطبيق يعمل بالمتر مثل OSRM.
    return {
      distance: trip.summary.length * 1000,
      duration: trip.summary.time,
      legs: (trip.legs || []).map((leg) => ({
        distance: leg.summary.length * 1000,
        duration: leg.summary.time,
      })),
      positions: withGeometry
        ? (trip.legs || []).flatMap((leg) => decodePolyline6(leg.shape || ""))
        : [],
    };
  }

  // اسم قصير للمكان (حي، مدينة) بدل العنوان الكامل، ليصلح للبحث وللعرض في البطاقات.
  async function reverseGeocode(lat, lng) {
    try {
      if (useStadia) {
        const response = await get(
          stadiaUrl("/geocoding/v1/reverse", {
            "point.lat": String(lat),
            "point.lon": String(lng),
            size: "1",
            lang: "ar",
          }),
        );
        const data = response.ok ? await response.json() : null;
        return stadiaPlaceName(data?.features?.[0]?.properties);
      }

      const response = await get(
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

  // نتائج بحث نصي عن مكان (حتى 5) لاختيار واحد منها على الخريطة.
  async function searchPlaces(query) {
    try {
      if (useStadia) {
        return await stadiaGeocode(query, 5);
      }

      const response = await get(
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

  // إحداثيات مكان مكتوب بالاسم: { lat, lng } أو null إن لم يُعثر عليه.
  async function geocode(name) {
    try {
      if (useStadia) {
        const [place] = await stadiaGeocode(name, 1);
        return place ? { lat: place.lat, lng: place.lng } : null;
      }

      const response = await get(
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
  // positions: [[lat, lng], ...]
  async function fetchRoute(points, { withGeometry = true } = {}) {
    if (points.length < 2) {
      return null;
    }

    try {
      if (useStadia) {
        return await stadiaRoute(points, withGeometry);
      }

      const coordinates = points
        .map((point) => `${point.lng},${point.lat}`)
        .join(";");
      const response = await get(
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

  return { reverseGeocode, searchPlaces, geocode, fetchRoute };
}
