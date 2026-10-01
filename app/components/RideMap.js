"use client";

import {
  MapContainer,
  Marker,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";
import { BaseTiles, RoutePath } from "./MapParts";
import { driverIcon, fromIcon, stopIcon, toIcon } from "./mapIcons";

const MOVE_DURATION_MS = 1000;

function toBounds(pointsKey) {
  return pointsKey.split(";").map((pair) => pair.split(",").map(Number));
}

// يضبط حدود الخريطة عند تغيّر المسار أو عند طلب «عرض المسار». يُرسم قبل
// FollowDriver حتى يغلب تتبّع السائق عند التحميل الأول.
function FitRoute({ pointsKey, fitSignal }) {
  const map = useMap();

  useEffect(() => {
    map.fitBounds(toBounds(pointsKey), { padding: [40, 40], maxZoom: 14 });
  }, [pointsKey, fitSignal, map]);

  return null;
}

// على شاشات اللمس يبقى السحب معطلاً حتى تُكبَّر الخريطة، كي لا تحبس تمرير الصفحة.
function Interaction({ enabled, sizeKey }) {
  const map = useMap();

  useEffect(() => {
    if (enabled) {
      map.dragging.enable();
    } else {
      map.dragging.disable();
    }
  }, [enabled, map]);

  useEffect(() => {
    map.invalidateSize();
  }, [sizeKey, map]);

  return null;
}

function FollowDriver({ driver, follow, onUserMove }) {
  const map = useMap();
  useMapEvents({ dragstart: onUserMove });

  useEffect(() => {
    if (follow && driver) {
      map.setView([driver.lat, driver.lng], Math.max(map.getZoom(), 14), {
        animate: true,
      });
    }
  }, [driver, follow, map]);

  return null;
}

// يحرّك علامة السائق بسلاسة بين تحديثين بدل القفز.
function DriverMarker({ driver, stale }) {
  const markerRef = useRef(null);
  const [initialPosition] = useState(() => [driver.lat, driver.lng]);
  const icon = useMemo(
    () => driverIcon({ heading: driver.heading, stale }),
    [driver.heading, stale],
  );

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return undefined;

    const start = marker.getLatLng();
    const startedAt = performance.now();
    let frame;

    function step(now) {
      const progress = Math.min(1, (now - startedAt) / MOVE_DURATION_MS);
      marker.setLatLng([
        start.lat + (driver.lat - start.lat) * progress,
        start.lng + (driver.lng - start.lng) * progress,
      ]);

      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    }

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [driver.lat, driver.lng]);

  return (
    <Marker
      ref={markerRef}
      position={initialPosition}
      icon={icon}
      zIndexOffset={1000}
    >
      <Tooltip direction="top">موقع السائق الآن</Tooltip>
    </Marker>
  );
}

function googleMapsUrl(from, to, stops) {
  const query = new URLSearchParams({
    api: "1",
    origin: `${from.lat},${from.lng}`,
    destination: `${to.lat},${to.lng}`,
    travelmode: "driving",
  });

  if (stops.length > 0) {
    query.set(
      "waypoints",
      stops.map((stop) => `${stop.lat},${stop.lng}`).join("|"),
    );
  }

  return `https://www.google.com/maps/dir/?${query}`;
}

/**
 * route: نقاط المسار [[lat, lng], ...] يحسبها الأب.
 * driver: { lat, lng, heading } موقع السائق المباشر إن وُجد.
 */
export default function RideMap({
  from,
  to,
  stops = [],
  fromName,
  toName,
  route = [],
  driver = null,
  driverStale = false,
  liveLabel = "",
}) {
  const [expanded, setExpanded] = useState(false);
  const [follow, setFollow] = useState(true);
  const [fitSignal, setFitSignal] = useState(0);
  const [coarsePointer] = useState(
    () => window.matchMedia?.("(pointer: coarse)").matches ?? false,
  );
  // مفتاح نصي ثابت حتى لا تُعاد ضبط الحدود مع كل إعادة رسم.
  const pointsKey = [from, ...stops, to]
    .map((point) => `${point.lat},${point.lng}`)
    .join(";");
  const following = Boolean(driver) && follow;

  return (
    <div
      className={`map-frame map-hero ${expanded ? "map-hero-expanded" : ""}`}
    >
      <MapContainer
        center={[from.lat, from.lng]}
        zoom={7}
        className="h-full w-full"
        scrollWheelZoom={false}
        zoomControl={false}
      >
        <BaseTiles />
        <FitRoute pointsKey={pointsKey} fitSignal={fitSignal} />
        <Interaction enabled={expanded || !coarsePointer} sizeKey={expanded} />
        <FollowDriver
          driver={driver}
          follow={following}
          onUserMove={() => setFollow(false)}
        />
        <RoutePath positions={route} />
        <Marker position={[from.lat, from.lng]} icon={fromIcon}>
          {fromName && <Tooltip direction="top">{fromName}</Tooltip>}
        </Marker>
        {stops.map((stop, index) => (
          <Marker
            key={`${stop.lat}-${stop.lng}-${index}`}
            position={[stop.lat, stop.lng]}
            icon={stopIcon(index)}
          >
            <Tooltip direction="top">{stop.name}</Tooltip>
          </Marker>
        ))}
        <Marker position={[to.lat, to.lng]} icon={toIcon}>
          {toName && <Tooltip direction="top">{toName}</Tooltip>}
        </Marker>
        {driver && <DriverMarker driver={driver} stale={driverStale} />}
      </MapContainer>

      {liveLabel && (
        <span className="map-live-chip">
          <span
            className={`live-dot ${driverStale ? "live-dot-stale" : ""}`}
            aria-hidden="true"
          />
          {liveLabel}
        </span>
      )}

      <div className="map-controls">
        <button
          type="button"
          className="map-control"
          onClick={() => setExpanded((value) => !value)}
          aria-label={expanded ? "تصغير الخريطة" : "تكبير الخريطة"}
          title={expanded ? "تصغير الخريطة" : "تكبير الخريطة"}
        >
          <Icon name={expanded ? "collapse" : "expand"} size={18} />
        </button>
        <button
          type="button"
          className="map-control"
          onClick={() => {
            setFollow(false);
            setFitSignal((value) => value + 1);
          }}
          aria-label="عرض المسار كاملاً"
          title="عرض المسار كاملاً"
        >
          <Icon name="route" size={18} />
        </button>
        {driver && (
          <button
            type="button"
            className={`map-control ${following ? "map-control-active" : ""}`}
            onClick={() => setFollow(true)}
            aria-pressed={following}
            aria-label="تتبّع السائق"
            title="تتبّع السائق"
          >
            <Icon name="locate" size={18} />
          </button>
        )}
      </div>

      <a
        href={googleMapsUrl(from, to, stops)}
        target="_blank"
        rel="noopener noreferrer"
        className="map-link"
      >
        <Icon name="navigation" size={15} />
        فتح في خرائط Google
      </a>

      {coarsePointer && !expanded && (
        <button
          type="button"
          className="map-hint"
          onClick={() => setExpanded(true)}
        >
          كبّر الخريطة لتحريكها
        </button>
      )}
    </div>
  );
}
