"use client";

import {
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";

const markerIcon = L.divIcon({
  className: "vehicle-marker-container",
  html: '<span class="vehicle-marker"><span class="vehicle-window"></span><span class="vehicle-wheel vehicle-wheel-left"></span><span class="vehicle-wheel vehicle-wheel-right"></span></span>',
  iconSize: [48, 48],
  iconAnchor: [24, 24],
});

function FitRoute({ from, to }) {
  const map = useMap();

  useEffect(() => {
    map.fitBounds(
      [
        [from.lat, from.lng],
        [to.lat, to.lng],
      ],
      { padding: [30, 30] },
    );
  }, [from, map, to]);

  return null;
}

export default function RideMap({ from, to }) {
  const [route, setRoute] = useState([]);

  useEffect(() => {
    let cancelled = false;

    async function loadRoute() {
      try {
        const response = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`,
        );
        const data = await response.json();

        if (!cancelled && data.code === "Ok" && data.routes?.[0]) {
          setRoute(
            data.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng]),
          );
        }
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          setRoute([]);
        }
      }
    }

    loadRoute();

    return () => {
      cancelled = true;
    };
  }, [from, to]);

  return (
    <div className="h-[420px] overflow-hidden rounded-xl border">
      <MapContainer
        center={[from.lat, from.lng]}
        zoom={7}
        className="h-full w-full"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitRoute from={from} to={to} />
        <Marker position={[from.lat, from.lng]} icon={markerIcon} />
        <Marker position={[to.lat, to.lng]} icon={markerIcon} />
        {route.length > 0 && <Polyline positions={route} />}
      </MapContainer>
    </div>
  );
}
