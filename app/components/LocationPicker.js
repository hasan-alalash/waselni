"use client";

import { MapContainer, Marker, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import {
  fetchRoute,
  formatDistance,
  formatDuration,
  reverseGeocode,
  searchPlaces,
} from "@/app/lib/geo";
import { BaseTiles, RoutePath } from "./MapParts";
import { fromIcon, personIcon, stopIcon, toIcon } from "./mapIcons";

const DEFAULT_CENTER = [36.2021, 37.1343];
const MAX_STOPS = 8;

const modeLabels = {
  from: "نقطة الانطلاق",
  to: "الوجهة",
  stop: "محطة توقف",
};

function MapClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      onSelect({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });

  return null;
}

// يحرّك الخريطة إلى آخر نقطة مختارة، أو يحتوي المسار كاملاً عند اكتماله.
function MapViewport({ focus, boundsKey }) {
  const map = useMap();

  useEffect(() => {
    if (boundsKey) {
      const bounds = boundsKey
        .split(";")
        .map((pair) => pair.split(",").map(Number));

      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    } else if (focus) {
      map.flyTo([focus.lat, focus.lng], 13, { duration: 0.8 });
    }
  }, [boundsKey, focus, map]);

  return null;
}

/**
 * value / onChange: { from, to, stops } حيث كل نقطة { lat, lng, name }.
 */
export default function LocationPicker({
  value,
  onChange,
  allowStops = false,
}) {
  const [points, setPoints] = useState(() => ({
    from: value?.from || null,
    to: value?.to || null,
    stops: value?.stops || [],
  }));
  const [mode, setMode] = useState(() =>
    value?.from && !value?.to ? "to" : "from",
  );
  const [resolving, setResolving] = useState(false);
  const [route, setRoute] = useState(null);
  const [focus, setFocus] = useState(null);
  const [myLocation, setMyLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const pointsRef = useRef(points);
  const routeRequestRef = useRef(0);

  async function refreshRoute(nextPoints) {
    const requestId = (routeRequestRef.current += 1);

    if (!nextPoints.from || !nextPoints.to) {
      setRoute(null);
      return;
    }

    const nextRoute = await fetchRoute([
      nextPoints.from,
      ...nextPoints.stops,
      nextPoints.to,
    ]);

    // نتيجة طلب أقدم لا تستبدل مساراً أحدث.
    if (requestId === routeRequestRef.current) {
      setRoute(nextRoute);
    }
  }

  useEffect(() => {
    refreshRoute(pointsRef.current);
    // مسار القيم الابتدائية (صفحة التعديل) يُحسب مرة واحدة عند التحميل.
  }, []);

  function commit(nextPoints) {
    pointsRef.current = nextPoints;
    setPoints(nextPoints);
    onChange?.(nextPoints);
    refreshRoute(nextPoints);
  }

  async function runSearch() {
    if (query.trim().length < 2) return;
    setSearching(true);
    setResults(await searchPlaces(query.trim()));
    setSearching(false);
  }

  // نتيجة البحث تحمل اسمها، فلا حاجة لطلب الاسم من الإحداثيات.
  function choosePlace(place) {
    setResults(null);
    setQuery("");
    handleSelect({ lat: place.lat, lng: place.lng }, place.name);
  }

  async function handleSelect(location, knownName) {
    const selectedMode = mode;

    if (
      selectedMode === "stop" &&
      pointsRef.current.stops.length >= MAX_STOPS
    ) {
      setNotice(`الحد الأقصى ${MAX_STOPS} محطات`);
      return;
    }

    setNotice("");
    let name = knownName || "";
    if (!name) {
      setResolving(true);
      name = (await reverseGeocode(location.lat, location.lng)) || "";
      setResolving(false);
    }

    const point = { ...location, name: name || "موقع محدد على الخريطة" };
    const current = pointsRef.current;

    setFocus(point);

    if (selectedMode === "from") {
      commit({ ...current, from: point });
      if (!current.to) setMode("to");
    } else if (selectedMode === "to") {
      commit({ ...current, to: point });
    } else {
      commit({ ...current, stops: [...current.stops, point] });
    }
  }

  function removeStop(index) {
    const current = pointsRef.current;
    commit({
      ...current,
      stops: current.stops.filter((_, stopIndex) => stopIndex !== index),
    });
  }

  function moveStop(index, direction) {
    const current = pointsRef.current;
    const nextIndex = index + direction;

    if (nextIndex < 0 || nextIndex >= current.stops.length) {
      return;
    }

    const stops = [...current.stops];
    [stops[index], stops[nextIndex]] = [stops[nextIndex], stops[index]];
    commit({ ...current, stops });
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setNotice("المتصفح لا يدعم تحديد الموقع");
      return;
    }

    setLocating(true);
    setNotice("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };

        setLocating(false);
        setMyLocation(location);
        handleSelect(location);
      },
      () => {
        setLocating(false);
        setNotice("تعذر تحديد موقعك. اسمح للمتصفح بالوصول إلى الموقع.");
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 },
    );
  }

  const allPoints = [points.from, ...points.stops, points.to].filter(Boolean);
  // مفتاح نصي حتى لا تُعاد ضبط حدود الخريطة مع كل إعادة رسم.
  const boundsKey =
    points.from && points.to
      ? allPoints.map((point) => `${point.lat},${point.lng}`).join(";")
      : "";
  const initialCenter = allPoints[0]
    ? [allPoints[0].lat, allPoints[0].lng]
    : DEFAULT_CENTER;

  return (
    <div className="space-y-3">
      <div
        className={`grid gap-2 ${allowStops ? "grid-cols-3" : "grid-cols-2"}`}
        role="tablist"
        aria-label="ما الذي تحدده على الخريطة"
      >
        <ModeButton
          active={mode === "from"}
          onClick={() => setMode("from")}
          icon="pin"
          label="الانطلاق"
          value={points.from?.name}
        />
        <ModeButton
          active={mode === "to"}
          onClick={() => setMode("to")}
          icon="flag"
          label="الوجهة"
          value={points.to?.name}
        />
        {allowStops && (
          <ModeButton
            active={mode === "stop"}
            onClick={() => setMode("stop")}
            icon="plus"
            label="محطة"
            value={
              points.stops.length > 0
                ? `${points.stops.length} محطات`
                : "اختياري"
            }
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-600" aria-live="polite">
          {resolving
            ? "جاري تحديد اسم المكان..."
            : `اضغط على الخريطة لتحديد ${modeLabels[mode]}`}
        </p>
        <button
          type="button"
          onClick={locateMe}
          disabled={locating || resolving}
          className="btn btn-sm btn-secondary"
        >
          <Icon name="locate" size={17} />
          {locating ? "جاري التحديد..." : "موقعي الحالي"}
        </button>
      </div>

      {notice && <p className="alert alert-warning">{notice}</p>}

      {/* ليس <form>: المكوّن يُستخدم داخل نموذج الرحلة، والنماذج لا تتداخل. */}
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Icon name="search" size={18} className="place-input-icon" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  runSearch();
                }
              }}
              placeholder={`ابحث عن ${modeLabels[mode]} بالاسم`}
              aria-label={`ابحث عن ${modeLabels[mode]} بالاسم`}
              className="field place-input-field"
            />
          </div>
          <button
            type="button"
            onClick={runSearch}
            disabled={searching || query.trim().length < 2}
            className="btn btn-secondary"
          >
            {searching ? "..." : "بحث"}
          </button>
        </div>
        {results && (
          <ul className="place-suggestions" role="listbox">
            {results.length === 0 ? (
              <li className="text-muted">لا نتائج. جرّب اسماً آخر.</li>
            ) : (
              results.map((place) => (
                <li
                  key={`${place.lat},${place.lng}`}
                  role="option"
                  aria-selected="false"
                  onClick={() => choosePlace(place)}
                >
                  <Icon name="pin" size={16} />
                  <span className="min-w-0">
                    <span className="block truncate font-bold">
                      {place.name}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {place.detail}
                    </span>
                  </span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      <div className="map-frame h-72 sm:h-96">
        <MapContainer
          center={initialCenter}
          zoom={allPoints[0] ? 12 : 9}
          className="h-full w-full"
        >
          <BaseTiles />
          <MapClickHandler onSelect={handleSelect} />
          <MapViewport focus={focus} boundsKey={boundsKey} />

          {points.from && (
            <Marker
              position={[points.from.lat, points.from.lng]}
              icon={fromIcon}
            />
          )}
          {points.stops.map((stop, index) => (
            <Marker
              key={`${stop.lat}-${stop.lng}-${index}`}
              position={[stop.lat, stop.lng]}
              icon={stopIcon(index)}
            />
          ))}
          {points.to && (
            <Marker position={[points.to.lat, points.to.lng]} icon={toIcon} />
          )}
          {myLocation && (
            <Marker
              position={[myLocation.lat, myLocation.lng]}
              icon={personIcon}
              interactive={false}
            />
          )}
          <RoutePath positions={route?.positions} />
        </MapContainer>
      </div>

      {route && (
        <div className="flex flex-wrap gap-2">
          <span className="badge badge-blue">
            <Icon name="route" size={13} />
            {formatDistance(route.distance)}
          </span>
          <span className="badge badge-blue">
            <Icon name="clock" size={13} />
            {formatDuration(route.duration)} تقريباً
          </span>
        </div>
      )}

      {allowStops && points.stops.length > 0 && (
        <ol className="space-y-2">
          {points.stops.map((stop, index) => (
            <li
              key={`${stop.lat}-${stop.lng}-${index}`}
              className="panel flex items-center gap-2 py-2"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-500 text-xs font-bold text-white">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {stop.name}
              </span>
              <button
                type="button"
                onClick={() => moveStop(index, -1)}
                disabled={index === 0}
                className="icon-btn h-9 w-9 disabled:opacity-30"
                aria-label={`تقديم المحطة ${index + 1}`}
              >
                <Icon name="up" size={17} />
              </button>
              <button
                type="button"
                onClick={() => moveStop(index, 1)}
                disabled={index === points.stops.length - 1}
                className="icon-btn h-9 w-9 disabled:opacity-30"
                aria-label={`تأخير المحطة ${index + 1}`}
              >
                <Icon name="down" size={17} />
              </button>
              <button
                type="button"
                onClick={() => removeStop(index)}
                className="icon-btn h-9 w-9 text-red-600"
                aria-label={`حذف المحطة ${index + 1}`}
              >
                <Icon name="trash" size={17} />
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function ModeButton({ active, onClick, icon, label, value }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`min-w-0 rounded-xl border p-2.5 text-start ${
        active
          ? "border-brand bg-brand-soft text-brand-dark"
          : "border-line bg-white text-slate-700"
      }`}
    >
      <span className="flex items-center gap-1.5 text-sm font-extrabold">
        <Icon name={icon} size={16} />
        {label}
      </span>
      <span className="mt-0.5 block truncate text-xs text-muted">
        {value || "لم يُحدَّد"}
      </span>
    </button>
  );
}
