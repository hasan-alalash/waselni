"use client";

import { useState } from "react";
import Link from "next/link";
import FavoriteButton from "@/app/components/FavoriteButton";
import PageSkeleton from "@/app/components/PageSkeleton";
import RideCard from "@/app/components/RideCard";
import {
  Avatar,
  EmptyState,
  ErrorState,
  PageHeader,
  Rating,
  StatusBadge,
  VerifiedBadge,
} from "@/app/components/ui";
import { formatRideCount } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";

const tabs = [
  ["rides", "رحلات محفوظة"],
  ["drivers", "سائقون أتابعهم"],
];

export default function FavoritesPage() {
  const { data, error, reload } = useApi("/api/favorites");
  const [tab, setTab] = useState("rides");

  if (error) {
    return (
      <ErrorState
        message={error}
        action={{ href: "/login", label: "تسجيل الدخول" }}
      />
    );
  }

  if (!data) {
    return <PageSkeleton variant="cards" />;
  }

  const now = new Date();
  // القادمة أولاً، ثم ما انتهى أو أُلغي حتى يقرر المستخدم إزالته.
  const rides = [...data.rides].sort((first, second) => {
    const firstOpen = first.status === "active" && new Date(first.date) > now;
    const secondOpen =
      second.status === "active" && new Date(second.date) > now;
    if (firstOpen !== secondOpen) return firstOpen ? -1 : 1;
    return new Date(first.date) - new Date(second.date);
  });

  return (
    <main className="page page-medium">
      <PageHeader
        title="المفضلة"
        subtitle="رحلات حفظتها، وسائقون يصلك إشعار حين ينشرون رحلة."
      />

      <div className="mt-5 flex gap-2" role="tablist">
        {tabs.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={`chip ${tab === value ? "chip-active" : ""}`}
          >
            {label}
            <span className="badge">
              {value === "rides" ? data.rides.length : data.drivers.length}
            </span>
          </button>
        ))}
      </div>

      {tab === "rides" &&
        (rides.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon="heart"
              title="لا توجد رحلات محفوظة"
              text="اضغط على القلب في صفحة أي رحلة لتحفظها وتعود إليها لاحقاً."
              action={{ href: "/rides", label: "تصفح الرحلات" }}
            />
          </div>
        ) : (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {rides.map((ride) => {
              const open =
                ride.status === "active" && new Date(ride.date) > now;

              return (
                <div key={ride._id}>
                  <div className={open ? "" : "opacity-60"}>
                    <RideCard ride={ride} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
                    {open ? (
                      <span className="text-sm text-muted">متاحة للحجز</span>
                    ) : ride.status === "active" ? (
                      <span className="badge">انطلقت</span>
                    ) : (
                      <StatusBadge status={ride.status} kind="ride" />
                    )}
                    <FavoriteButton
                      kind="ride"
                      id={ride._id}
                      initial
                      onChange={(saved) => !saved && reload()}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {tab === "drivers" &&
        (data.drivers.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon="users"
              title="لا تتابع أي سائق بعد"
              text="تابع سائقاً من صفحة رحلته أو ملفه ليصلك إشعار برحلاته الجديدة."
            />
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {data.drivers.map((driver) => (
              <li key={driver._id} className="card card-pad">
                <div className="flex items-center gap-3">
                  <Link
                    href={`/users/${driver._id}`}
                    className="flex min-w-0 flex-1 items-center gap-3"
                  >
                    <Avatar
                      name={driver.name}
                      src={driver.profileImage}
                      size={48}
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-extrabold">
                          {driver.name}
                        </span>
                        {driver.isVerifiedDriver && <VerifiedBadge compact />}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
                        <Rating value={driver.rating} />
                        {driver.upcomingRides > 0
                          ? `${formatRideCount(driver.upcomingRides)} قادمة`
                          : "لا رحلات قادمة"}
                      </span>
                    </span>
                  </Link>
                  <FavoriteButton
                    kind="driver"
                    id={driver._id}
                    initial
                    variant="button"
                    onChange={(following) => !following && reload()}
                  />
                </div>
              </li>
            ))}
          </ul>
        ))}
    </main>
  );
}
