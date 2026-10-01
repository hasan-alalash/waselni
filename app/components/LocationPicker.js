"use client";

import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  useMap,
  useMapEvents,
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { useEffect, useRef, useState } from "react";

const carIcon = L.divIcon({
  className: "vehicle-marker-container",
  html: '<span class="vehicle-marker"><span class="vehicle-window"></span><span class="vehicle-wheel vehicle-wheel-left"></span><span class="vehicle-wheel vehicle-wheel-right"></span></span>',
  iconSize: [48, 48],
  iconAnchor: [24, 24],
});

const personIcon = L.divIcon({
  className: "person-marker-container",
  html: '<span class="person-marker"><span></span></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function MapClickHandler({ mode, onSelect }) {
  useMapEvents({
    click(event) {
      const { lat, lng } = event.latlng;

      onSelect(mode, {
        lat,
        lng,
      });
    },
  });

  return null;
}

function MapController({ location }) {
  const map = useMap();

  useEffect(() => {
    if (!location) {
      return;
    }

    map.flyTo([location.lat, location.lng], 15, {
      duration: 1.5,
    });
  }, [location, map]);

  return null;
}

export default function LocationPicker({ onChange }) {
  const [mode, setMode] = useState("from");

  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(null);

  const [fromAddress, setFromAddress] = useState("");
  const [toAddress, setToAddress] = useState("");

  const [loading, setLoading] = useState(false);

  const [route, setRoute] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [trackingLocation, setTrackingLocation] = useState(null);
  const watchIdRef = useRef(null);
  const selectedFromTrackingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation?.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  async function getAddress(lat, lng) {
    try {
      setLoading(true);

      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=ar`,
      );

      if (!response.ok) {
        throw new Error("فشل في جلب اسم المكان");
      }

      const data = await response.json();

      return data.display_name || "";
    } catch (error) {
      console.error(error);

      return "";
    } finally {
      setLoading(false);
    }
  }

  async function getRoute(fromLocation, toLocation) {
    try {
      setRouteLoading(true);

      const url =
        `https://router.project-osrm.org/route/v1/driving/` +
        `${fromLocation.lng},${fromLocation.lat};` +
        `${toLocation.lng},${toLocation.lat}` +
        `?overview=full&geometries=geojson`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("فشل في حساب المسار");
      }

      const data = await response.json();

      if (data.code !== "Ok" || !data.routes || !data.routes.length) {
        throw new Error("لم يتم العثور على مسار");
      }

      const selectedRoute = data.routes[0];

      setRoute({
        distance: selectedRoute.distance,
        duration: selectedRoute.duration,
        geometry: selectedRoute.geometry,
      });
    } catch (error) {
      console.error(error);

      setRoute(null);
    } finally {
      setRouteLoading(false);
    }
  }

  function notifyParent(newFrom, newTo, newFromAddress, newToAddress) {
    onChange?.({
      from: newFrom
        ? {
            ...newFrom,
            address: newFromAddress,
          }
        : null,

      to: newTo
        ? {
            ...newTo,
            address: newToAddress,
          }
        : null,
    });
  }

  async function handleSelect(type, location) {
    const address = await getAddress(location.lat, location.lng);

    if (type === "from") {
      setFrom(location);
      setFromAddress(address);

      notifyParent(location, to, address, toAddress);

      if (to) {
        await getRoute(location, to);
      } else {
        setRoute(null);
      }
    }

    if (type === "to") {
      setTo(location);
      setToAddress(address);

      notifyParent(from, location, fromAddress, address);

      if (from) {
        await getRoute(from, location);
      } else {
        setRoute(null);
      }
    }
  }

  function handleCurrentLocation() {
    if (!navigator.geolocation) {
      alert("المتصفح لا يدعم تحديد الموقع");
      return;
    }

    if (tracking) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      watchIdRef.current = null;
      setTracking(false);
      return;
    }

    selectedFromTrackingRef.current = false;
    setTracking(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      async (position) => {
        const location = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };

        setTrackingLocation(location);

        if (!selectedFromTrackingRef.current) {
          selectedFromTrackingRef.current = true;
          await handleSelect(mode, location);
        }
      },

      (error) => {
        console.error(error);
        setTracking(false);

        alert("تعذر تتبع موقعك. تأكد من السماح بالوصول إلى الموقع.");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );
  }

  const activeLocation = mode === "from" ? from : to;

  const routePositions =
    route?.geometry?.coordinates?.map(([lng, lat]) => [lat, lng]) || [];

  return (
    <div className="space-y-4">
      {/* اختيار الانطلاق والوجهة */}

      <div className="grid gap-3 md:grid-cols-2">
        <button
          type="button"
          onClick={() => setMode("from")}
          className={`rounded-lg border p-4 text-right ${
            mode === "from"
              ? "border-black bg-black text-white"
              : "border-gray-300 bg-white"
          }`}
        >
          <div className="font-bold">📍 نقطة الانطلاق</div>

          <div className="mt-1 text-sm">
            {fromAddress || "اضغط هنا ثم اختر من الخريطة"}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMode("to")}
          className={`rounded-lg border p-4 text-right ${
            mode === "to"
              ? "border-black bg-black text-white"
              : "border-gray-300 bg-white"
          }`}
        >
          <div className="font-bold">🏁 الوجهة</div>

          <div className="mt-1 text-sm">
            {toAddress || "اضغط هنا ثم اختر من الخريطة"}
          </div>
        </button>
      </div>

      {/* الموقع الحالي */}

      <button
        type="button"
        onClick={handleCurrentLocation}
        className="rounded-lg bg-blue-600 px-5 py-3 font-bold text-white hover:bg-blue-700"
      >
        📍 استخدم موقعي الحالي كنقطة {mode === "from" ? "انطلاق" : "وجهة"}
      </button>

      {/* الخريطة */}

      <div className="h-[450px] overflow-hidden rounded-2xl border">
        <MapContainer
          center={[36.2021, 37.1343]}
          zoom={10}
          className="h-full w-full"
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapClickHandler mode={mode} onSelect={handleSelect} />

          <MapController location={trackingLocation || activeLocation} />

          {/* Marker الانطلاق */}

          {from && <Marker position={[from.lat, from.lng]} icon={carIcon} />}

          {/* Marker الوجهة */}

          {to && <Marker position={[to.lat, to.lng]} icon={carIcon} />}

          {/* المسار */}

          {routePositions.length > 0 && <Polyline positions={routePositions} />}
        </MapContainer>
      </div>

      {/* حالة حساب المسار */}

      {routeLoading && (
        <div className="rounded-lg bg-blue-50 p-4 text-blue-700">
          جاري حساب المسار...
        </div>
      )}

      {/* معلومات المواقع */}

      <div className="grid gap-4 md:grid-cols-2">
        {/* الانطلاق */}

        <div className="rounded-lg bg-gray-100 p-4">
          <p className="font-bold">📍 الانطلاق</p>

          <p className="mt-2 text-sm">
            {loading && mode === "from"
              ? "جاري تحديد المكان..."
              : fromAddress || "لم يتم الاختيار بعد"}
          </p>

          {from && (
            <div className="mt-2 text-xs text-gray-500">
              {from.lat.toFixed(6)}, {from.lng.toFixed(6)}
            </div>
          )}
        </div>

        {/* الوجهة */}

        <div className="rounded-lg bg-gray-100 p-4">
          <p className="font-bold">🏁 الوجهة</p>

          <p className="mt-2 text-sm">
            {loading && mode === "to"
              ? "جاري تحديد المكان..."
              : toAddress || "لم يتم الاختيار بعد"}
          </p>

          {to && (
            <div className="mt-2 text-xs text-gray-500">
              {to.lat.toFixed(6)}, {to.lng.toFixed(6)}
            </div>
          )}
        </div>
      </div>

      {/* معلومات المسار */}

      {route && !routeLoading && (
        <div className="rounded-xl bg-white p-5 shadow">
          <h3 className="text-lg font-bold">معلومات المسار</h3>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-sm text-gray-500">المسافة</p>

              <p className="mt-1 text-2xl font-bold">
                {(route.distance / 1000).toFixed(1)} كم
              </p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-sm text-gray-500">الوقت التقريبي</p>

              <p className="mt-1 text-2xl font-bold">
                {Math.round(route.duration / 60)} دقيقة
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
