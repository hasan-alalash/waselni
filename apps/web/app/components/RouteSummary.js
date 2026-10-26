"use client";

import { useEffect, useState } from "react";
import Icon from "./Icon";
import { fetchRoute, formatDistance, formatDuration } from "@/app/lib/geo";

export default function RouteSummary({ from, to, stops = [] }) {
  const [summary, setSummary] = useState(null);
  const pointsKey = [from, ...stops, to]
    .map((point) => `${point.lat},${point.lng}`)
    .join(";");

  useEffect(() => {
    let cancelled = false;
    const points = pointsKey.split(";").map((pair) => {
      const [lat, lng] = pair.split(",").map(Number);
      return { lat, lng };
    });

    fetchRoute(points, { withGeometry: false }).then((result) => {
      if (!cancelled) setSummary(result);
    });

    return () => {
      cancelled = true;
    };
  }, [pointsKey]);

  if (!summary) {
    return null;
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
      <span className="inline-flex items-center gap-1.5">
        <Icon name="route" size={16} className="text-slate-400" />
        {formatDistance(summary.distance)}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Icon name="clock" size={16} className="text-slate-400" />
        {formatDuration(summary.duration)} تقريباً
      </span>
    </span>
  );
}
