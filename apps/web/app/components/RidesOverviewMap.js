"use client";

import Link from "next/link";
import { Fragment, useEffect } from "react";
import { MapContainer, Marker, Polyline, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import Icon from "./Icon";
import { hasCoordinates } from "@/app/lib/geo";
import { formatDateTime, formatPrice } from "@waselni/shared/format";
import { BaseTiles } from "./MapParts";
import { fromIcon, toIcon } from "./mapIcons";

function FitRides({ boundsKey }) {
  const map = useMap();

  useEffect(() => {
    const bounds = boundsKey
      .split(";")
      .map((pair) => pair.split(",").map(Number));

    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 11 });
  }, [boundsKey, map]);

  return null;
}

function RidePopup({ ride }) {
  return (
    <Popup>
      <strong>
        {ride.from} ← {ride.to}
      </strong>
      <br />
      {formatDateTime(ride.date)} · {formatPrice(ride.price)}
      <br />
      <Link href={`/rides/${ride._id}`}>عرض التفاصيل</Link>
    </Popup>
  );
}

export default function RidesOverviewMap({ rides }) {
  const mappedRides = rides.filter((ride) => hasCoordinates(ride.fromLocation));

  // الرحلات المنشورة دون تحديد على الخريطة لا إحداثيات لها.
  if (mappedRides.length === 0) {
    return (
      <p className="alert alert-info flex items-center gap-2">
        <Icon name="pin" size={18} />
        الرحلات المعروضة لم يُحدَّد موقعها على الخريطة، لذلك لا يمكن عرضها هنا.
      </p>
    );
  }

  const boundsKey = mappedRides
    .flatMap((ride) =>
      hasCoordinates(ride.toLocation)
        ? [ride.fromLocation, ride.toLocation]
        : [ride.fromLocation],
    )
    .map((point) => `${point.lat},${point.lng}`)
    .join(";");

  return (
    <div>
      <div className="map-frame h-72 sm:h-96">
        <MapContainer
          center={[
            mappedRides[0].fromLocation.lat,
            mappedRides[0].fromLocation.lng,
          ]}
          zoom={7}
          className="h-full w-full"
          scrollWheelZoom={false}
        >
          <BaseTiles />
          <FitRides boundsKey={boundsKey} />
          {mappedRides.map((ride) => (
            <Fragment key={ride._id}>
              <Marker
                position={[ride.fromLocation.lat, ride.fromLocation.lng]}
                icon={fromIcon}
              >
                <RidePopup ride={ride} />
              </Marker>
              {hasCoordinates(ride.toLocation) && (
                <>
                  <Marker
                    position={[ride.toLocation.lat, ride.toLocation.lng]}
                    icon={toIcon}
                  >
                    <RidePopup ride={ride} />
                  </Marker>
                  <Polyline
                    positions={[
                      [ride.fromLocation.lat, ride.fromLocation.lng],
                      [ride.toLocation.lat, ride.toLocation.lng],
                    ]}
                    pathOptions={{
                      color: "#1747b8",
                      weight: 3,
                      opacity: 0.7,
                      dashArray: "6 8",
                    }}
                    interactive={false}
                  />
                </>
              )}
            </Fragment>
          ))}
        </MapContainer>
      </div>
      {mappedRides.length < rides.length && (
        <p className="help mt-2">
          تظهر على الخريطة {mappedRides.length} من {rides.length} رحلة؛ البقية
          بلا موقع محدد.
        </p>
      )}
    </div>
  );
}
