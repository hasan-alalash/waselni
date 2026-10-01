"use client";

import { useEffect, useState } from "react";

export default function RouteSummary({ from, to }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadSummary() {
      try {
        const response = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`,
        );
        const data = await response.json();

        if (!cancelled && data.code === "Ok" && data.routes?.[0]) {
          setSummary(data.routes[0]);
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadSummary();

    return () => {
      cancelled = true;
    };
  }, [from, to]);

  if (loading) {
    return <p className="text-sm text-gray-500">جاري حساب المسافة والمدة...</p>;
  }

  if (!summary) {
    return null;
  }

  return (
    <p className="text-sm text-gray-600">
      المسافة: {(summary.distance / 1000).toFixed(1)} كم · المدة التقريبية:{" "}
      {Math.round(summary.duration / 60)} دقيقة
    </p>
  );
}
