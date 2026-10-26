import Link from "next/link";
import Icon from "./Icon";
import { Avatar, Rating, RouteLine, VerifiedBadge } from "./ui";
import { formatDay, formatPrice, formatTime } from "@waselni/shared/format";
import {
  distanceBetween,
  formatDistance,
  formatDuration,
  hasCoordinates,
} from "@/app/lib/geo";

function tripFacts(ride) {
  const facts = [];
  const arrival = ride.expectedArrival && new Date(ride.expectedArrival);
  const seconds = arrival ? (arrival - new Date(ride.date)) / 1000 : 0;

  if (seconds > 0) {
    facts.push({ icon: "clock", text: formatDuration(seconds) });
  }

  // المسافة على خط مستقيم أقصر من الطريق، لذلك تُعرض كتقدير.
  if (hasCoordinates(ride.fromLocation) && hasCoordinates(ride.toLocation)) {
    facts.push({
      icon: "route",
      text: `≈ ${formatDistance(distanceBetween(ride.fromLocation, ride.toLocation))}`,
    });
  }

  if (ride.carType || ride.carModel) {
    facts.push({
      icon: "car",
      text: [ride.carType, ride.carModel].filter(Boolean).join(" "),
    });
  }

  return facts;
}

export default function RideCard({ ride }) {
  const facts = tripFacts(ride);
  const full = ride.availableSeats <= 0;

  return (
    <Link
      href={`/rides/${ride._id}`}
      className="card card-link block p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-extrabold leading-tight">
            {formatTime(ride.date)}
          </p>
          <p className="text-sm text-muted">{formatDay(ride.date)}</p>
        </div>
        <div className="text-end">
          <p className="text-lg font-extrabold leading-tight text-brand">
            {formatPrice(ride.price)}
          </p>
          <p className="text-xs text-muted">للمقعد</p>
        </div>
      </div>

      <div className="mt-3">
        <RouteLine from={ride.from} to={ride.to} stops={ride.stops} compact />
      </div>

      {facts.length > 0 && (
        <ul className="ride-facts">
          {facts.map((fact) => (
            <li key={fact.icon}>
              <Icon name={fact.icon} size={14} />
              <span className="truncate">{fact.text}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="divider my-3" />

      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar
            name={ride.driver?.name}
            src={ride.driver?.profileImage}
            size={36}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              {ride.driver?.name || "سائق"}
            </p>
            <Rating value={ride.driver?.rating} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {ride.bookingMode === "automatic" && !full && (
            <span className="badge badge-amber" title="يُقبل حجزك فوراً">
              <Icon name="bolt" size={13} />
              حجز فوري
            </span>
          )}
          {ride.driver?.isVerifiedDriver && <VerifiedBadge compact />}
          {ride.womenOnly && <span className="badge badge-pink">نسائية</span>}
          <span className={`badge ${full ? "badge-red" : ""}`}>
            <Icon name="seat" size={13} />
            {full ? "مكتملة" : `${ride.availableSeats} متاح`}
          </span>
        </div>
      </div>

      {(ride.allowsPets || !ride.allowsSmoking || ride.luggageLimit > 0) && (
        <p className="ride-rules">
          {!ride.allowsSmoking && (
            <span>
              <Icon name="noSmoking" size={14} /> بدون تدخين
            </span>
          )}
          {ride.allowsPets && (
            <span>
              <Icon name="paw" size={14} /> الحيوانات مسموحة
            </span>
          )}
          {ride.luggageLimit > 0 && (
            <span>
              <Icon name="bag" size={14} /> {ride.luggageLimit} حقائب
            </span>
          )}
        </p>
      )}
    </Link>
  );
}
