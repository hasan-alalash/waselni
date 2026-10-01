"use client";

import Link from "next/link";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const markerIcon = L.divIcon({
  className: "vehicle-marker-container",
  html: '<span class="vehicle-marker"><span class="vehicle-window"></span><span class="vehicle-wheel vehicle-wheel-left"></span><span class="vehicle-wheel vehicle-wheel-right"></span></span>',
  iconSize: [48, 48],
  iconAnchor: [24, 24],
});

export default function RidesOverviewMap({ rides }) {
  const mappedRides = rides.filter(
    (ride) =>
      ride.fromLocation?.lat !== undefined &&
      ride.fromLocation?.lng !== undefined,
  );

  if (mappedRides.length === 0) {
    return null;
  }

  return (
    <div className="mt-8 h-[360px] overflow-hidden rounded-2xl border bg-white shadow">
      <MapContainer
        center={[
          mappedRides[0].fromLocation.lat,
          mappedRides[0].fromLocation.lng,
        ]}
        zoom={7}
        className="h-full w-full"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {mappedRides.map((ride) => (
          <Marker
            key={ride._id}
            position={[ride.fromLocation.lat, ride.fromLocation.lng]}
            icon={markerIcon}
          >
            <Popup>
              <strong>
                {ride.from} → {ride.to}
              </strong>
              <br />
              <Link href={`/rides/${ride._id}`}>عرض التفاصيل</Link>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
