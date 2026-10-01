import Link from "next/link";
import Icon from "./Icon";
import { Avatar, Rating, RouteLine, VerifiedBadge } from "./ui";
import { formatDay, formatPrice, formatTime } from "@/app/lib/format";

export default function RideCard({ ride }) {
  return (
    <Link
      href={`/rides/${ride._id}`}
      className="card card-link block p-4 sm:p-5"
      aria-label={`رحلة من ${ride.from} إلى ${ride.to}`}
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
          {ride.driver?.isVerifiedDriver && <VerifiedBadge compact />}
          {ride.womenOnly && <span className="badge badge-pink">نسائية</span>}
          <span className="badge">
            <Icon name="seat" size={13} />
            {ride.availableSeats} متاح
          </span>
        </div>
      </div>
    </Link>
  );
}
