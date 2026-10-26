"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "@/app/components/Icon";
import PageSkeleton from "@/app/components/PageSkeleton";
import { useToast } from "@/app/components/ToastProvider";
import { EmptyState, ErrorState, PageHeader } from "@/app/components/ui";
import { formatDate, formatDateTime } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";

function searchHref(alert) {
  const params = new URLSearchParams({ from: alert.from, to: alert.to });
  if (alert.date && alert.active) params.set("date", alert.date);
  return `/rides?${params.toString()}`;
}

export default function RideAlertsPage() {
  const { data, error, reload } = useApi("/api/ride-alerts");
  const { show } = useToast();
  const [workingId, setWorkingId] = useState(null);

  async function update(alert, method, body) {
    setWorkingId(alert._id);

    try {
      const response = await fetch(`/api/ride-alerts/${alert._id}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const result = await response.json();
      show({ message: result.message, type: response.ok ? "success" : "error" });
      if (response.ok) reload();
    } catch (requestError) {
      console.error(requestError);
      show({ message: "تعذر الاتصال بالخادم", type: "error" });
    } finally {
      setWorkingId(null);
    }
  }

  if (error) {
    return (
      <ErrorState
        message={error}
        action={{ href: "/login", label: "تسجيل الدخول" }}
      />
    );
  }

  if (!data) {
    return <PageSkeleton variant="list" />;
  }

  return (
    <main className="page page-narrow">
      <PageHeader
        title="تنبيهات الرحلات"
        subtitle="نرسل لك إشعاراً حين يُنشر طريق تبحث عنه."
      />

      {data.alerts.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon="bellPlus"
            title="لا توجد تنبيهات بعد"
            text="ابحث عن مسار، ثم اضغط «أبلغني» إن لم تجد رحلة مناسبة."
            action={{ href: "/rides", label: "البحث عن رحلة" }}
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {data.alerts.map((alert) => (
            <li
              key={alert._id}
              className={`card card-pad ${alert.active ? "" : "opacity-70"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-extrabold">
                    {alert.from} ← {alert.to}
                  </p>
                  <p className="mt-0.5 text-sm text-muted">
                    {alert.date ? `يوم ${formatDate(alert.dateStart)}` : "أي يوم"}
                    {alert.womenOnly && " · رحلات نسائية"}
                  </p>
                </div>
                <span
                  className={`badge ${alert.active ? "badge-green" : ""}`}
                >
                  {alert.active ? "فعّال" : "متوقف"}
                </span>
              </div>

              <p className="mt-2 text-sm text-muted">
                {alert.lastNotifiedAt
                  ? `آخر إشعار: ${formatDateTime(alert.lastNotifiedAt)}`
                  : "لم تُنشر رحلة مطابقة منذ إنشائه."}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {alert.availableNow > 0 && (
                  <Link href={searchHref(alert)} className="btn btn-sm btn-primary">
                    <Icon name="search" size={16} />
                    {alert.availableNow} رحلة متاحة الآن
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() =>
                    update(alert, "PATCH", { active: !alert.active })
                  }
                  disabled={workingId === alert._id}
                  className="btn btn-sm btn-secondary"
                >
                  {alert.active ? "إيقاف مؤقت" : "تفعيل"}
                </button>
                <button
                  type="button"
                  onClick={() => update(alert, "DELETE")}
                  disabled={workingId === alert._id}
                  className="btn btn-sm btn-danger-outline"
                >
                  <Icon name="trash" size={16} />
                  حذف
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
