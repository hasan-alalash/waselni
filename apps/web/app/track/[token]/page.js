"use client";

import { use, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Icon from "@/app/components/Icon";
import PageSkeleton from "@/app/components/PageSkeleton";
import { Avatar, ErrorState, RouteLine, VerifiedBadge } from "@/app/components/ui";
import { formatDay, formatTime } from "@waselni/shared/format";
import {
  distanceBetween,
  fetchRoute,
  formatDistance,
  hasCoordinates,
} from "@/app/lib/geo";

const RideMap = dynamic(() => import("@/app/components/RideMap"), {
  ssr: false,
  loading: () => (
    <div className="loading-block map-hero">
      <span className="loading-spinner" aria-hidden="true" />
      <span>يتم تجهيز الخريطة</span>
    </div>
  ),
});

const POLL_INTERVAL_MS = 10000;

// صفحة عامة تفتحها العائلة من رابط المشاركة دون تسجيل دخول.
export default function TrackRidePage({ params }) {
  const { token } = use(params);
  const [state, setState] = useState({ data: null, error: "" });
  const [route, setRoute] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(`/api/track/${token}`, {
          cache: "no-store",
        });
        const data = await response.json();
        if (cancelled) return;

        setState(
          response.ok
            ? { data, error: "" }
            : { data: null, error: data.message || "تعذر تحميل الرحلة" },
        );
      } catch (error) {
        console.error(error);
        // انقطاع مؤقت: تبقى آخر بيانات ظاهرة.
        if (!cancelled) {
          setState((current) =>
            current.data ? current : { data: null, error: "تعذر الاتصال" },
          );
        }
      }
    }

    load();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [token]);

  const ride = state.data?.ride;
  const hasMap =
    hasCoordinates(ride?.fromLocation) && hasCoordinates(ride?.toLocation);
  const pointsKey = hasMap
    ? [ride.fromLocation, ...(ride.stopPoints || []), ride.toLocation]
        .map((point) => `${point.lat},${point.lng}`)
        .join(";")
    : "";

  useEffect(() => {
    if (!pointsKey) return undefined;

    let cancelled = false;
    const points = pointsKey.split(";").map((pair) => {
      const [lat, lng] = pair.split(",").map(Number);
      return { lat, lng };
    });

    fetchRoute(points).then((result) => {
      if (!cancelled) setRoute(result);
    });

    return () => {
      cancelled = true;
    };
  }, [pointsKey]);

  if (state.error) {
    return (
      <ErrorState message={state.error} action={{ href: "/", label: "وصلني" }} />
    );
  }

  if (!ride) {
    return <PageSkeleton variant="detail" />;
  }

  const { live, sharedBy } = state.data;
  const departed = new Date(ride.date) <= new Date();
  const target = departed ? ride.toLocation : ride.fromLocation;
  const statusText =
    ride.status === "completed"
      ? "وصلت الرحلة وأنهاها السائق"
      : ride.status === "cancelled"
        ? "أُلغيت هذه الرحلة"
        : live
          ? live.stale
            ? `انقطع تحديث الموقع منذ ${formatTime(live.updatedAt)}`
            : "الموقع المباشر يُحدَّث الآن"
          : departed
            ? "لم يشارك السائق موقعه بعد"
            : `تنطلق الرحلة ${formatDay(ride.date)} الساعة ${formatTime(ride.date)}`;

  return (
    <main className="page page-medium">
      <header className="mb-3">
        <p className="eyebrow">رابط تتبّع من وصلني</p>
        <h1 className="page-title">
          {sharedBy ? `رحلة ${sharedBy}` : "تتبّع الرحلة"}
        </h1>
        <p
          className="mt-1 flex items-center gap-2 text-sm font-bold"
          aria-live="polite"
        >
          {live && ride.status === "active" && (
            <span
              className={`live-dot ${live.stale ? "live-dot-stale" : ""}`}
              aria-hidden="true"
            />
          )}
          {statusText}
        </p>
      </header>

      <div className="space-y-4">
        {hasMap && (
          <RideMap
            from={ride.fromLocation}
            to={ride.toLocation}
            stops={ride.stopPoints || []}
            fromName={ride.from}
            toName={ride.to}
            route={route?.positions}
            driver={live && ride.status === "active" ? live : null}
            driverStale={Boolean(live?.stale)}
            liveLabel={live ? (live.stale ? "انقطع التحديث" : "مباشر") : ""}
          />
        )}

        <section className="card card-pad">
          <RouteLine from={ride.from} to={ride.to} />
          <div className="mt-3 grid gap-1 text-sm">
            <p>
              <span className="text-muted">الانطلاق: </span>
              <b>
                {formatDay(ride.date)} · {formatTime(ride.date)}
              </b>
            </p>
            {ride.expectedArrival && (
              <p>
                <span className="text-muted">الوصول المتوقع: </span>
                <b>{formatTime(ride.expectedArrival)}</b>
              </p>
            )}
            {live && hasCoordinates(target) && ride.status === "active" && (
              <p>
                <span className="text-muted">
                  المسافة إلى {departed ? "الوجهة" : "نقطة الانطلاق"}:{" "}
                </span>
                <b>≈ {formatDistance(distanceBetween(live, target))}</b>
              </p>
            )}
          </div>
        </section>

        <section className="card card-pad">
          <h2 className="section-title">السائق والسيارة</h2>
          <div className="mt-3 flex items-center gap-3">
            <Avatar
              name={ride.driver.name}
              src={ride.driver.profileImage}
              size={48}
            />
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 font-extrabold">
                {ride.driver.name}
                {ride.driver.isVerifiedDriver && <VerifiedBadge compact />}
              </p>
              <p className="text-sm text-muted">{ride.car}</p>
              {ride.plate && (
                <p className="text-sm">
                  <span className="text-muted">اللوحة: </span>
                  <b dir="ltr">{ride.plate}</b>
                </p>
              )}
            </div>
          </div>
        </section>

        <a href="tel:112" className="btn btn-danger btn-block">
          <Icon name="phone" size={18} />
          في حالة الطوارئ اتصل بـ 112
        </a>
        <p className="help text-center">
          ينتهي هذا الرابط تلقائياً بعد انتهاء الرحلة.
        </p>
      </div>
    </main>
  );
}
