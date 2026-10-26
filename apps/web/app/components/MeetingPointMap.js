"use client";

import { MapContainer, Marker, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { BaseTiles } from "./MapParts";
import { fromIcon } from "./mapIcons";

// وسط حلب افتراضياً، كما في منتقي مواقع الرحلات.
const DEFAULT_CENTER = [36.2021, 37.1343];

function ClickToPick({ onPick }) {
  useMapEvents({
    click(event) {
      onPick({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });

  return null;
}

function FollowPoint({ point }) {
  const map = useMap();

  useEffect(() => {
    if (point) {
      map.setView([point.lat, point.lng], Math.max(map.getZoom(), 15));
    }
  }, [point, map]);

  return null;
}

// خريطة صغيرة لاختيار نقطة الالتقاء بالضغط عليها، أو بموقع الجهاز.
export default function MeetingPointMap({ point, center, onPick }) {
  const start = point || center;

  return (
    <div className="map-frame" style={{ height: "16rem" }}>
      <MapContainer
        center={start ? [start.lat, start.lng] : DEFAULT_CENTER}
        zoom={start ? 15 : 12}
        className="h-full w-full"
        scrollWheelZoom
      >
        <BaseTiles />
        <ClickToPick onPick={onPick} />
        <FollowPoint point={point} />
        {point && (
          <Marker
            position={[point.lat, point.lng]}
            icon={fromIcon}
            draggable
            eventHandlers={{
              dragend: (event) => {
                const { lat, lng } = event.target.getLatLng();
                onPick({ lat, lng });
              },
            }}
          />
        )}
      </MapContainer>
    </div>
  );
}
