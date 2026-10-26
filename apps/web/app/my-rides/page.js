"use client";

import { useState } from "react";
import Link from "next/link";
import TripsSwitcher from "@/app/components/TripsSwitcher";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import CancelReasonPicker, {
  emptyCancelReason,
  isCancelReasonReady,
} from "@/app/components/CancelReasonPicker";
import Icon from "@/app/components/Icon";
import PageSkeleton from "@/app/components/PageSkeleton";
import Toast from "@/app/components/Toast";
import {
  EmptyState,
  ErrorState,
  Meta,
  PageHeader,
  RouteLine,
  StatusBadge,
} from "@/app/components/ui";
import { formatDateTime, formatPrice } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";

const tabs = [
  ["active", "القادمة"],
  ["past", "السابقة"],
];

const confirmations = {
  completed: {
    title: "إكمال الرحلة؟",
    text: "ستُعلَّم الحجوزات المقبولة كمكتملة ويستطيع الركاب تقييمك.",
    confirmLabel: "إكمال الرحلة",
  },
  cancelled: {
    title: "إلغاء الرحلة؟",
    text: "سيصل إشعار بالإلغاء إلى كل الركاب الحاجزين، ولا يمكن التراجع.",
    confirmLabel: "إلغاء الرحلة",
    danger: true,
  },
};

export default function MyRidesPage() {
  const { data, error: loadError, reload } = useApi("/api/rides/my-rides");
  const rides = data?.rides;
  const [tab, setTab] = useState("active");
  const [pending, setPending] = useState(null);
  const [cancelReason, setCancelReason] = useState(emptyCancelReason);
  const [working, setWorking] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "success" });

  function ask(rideId, status) {
    setCancelReason(emptyCancelReason);
    setPending({ rideId, status });
  }

  async function confirmAction() {
    const cancelling = pending.status === "cancelled";

    if (cancelling && !isCancelReasonReady(cancelReason)) {
      setToast({ message: "اختر سبب الإلغاء", type: "error" });
      return;
    }

    setWorking(true);

    try {
      const response = await fetch(`/api/rides/${pending.rideId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: pending.status,
          ...(cancelling ? { cancelReason } : {}),
        }),
      });
      const data = await response.json();

      setToast({
        message: data.message,
        type: response.ok ? "success" : "error",
      });

      if (response.ok) {
        reload();
      }
    } catch (error) {
      console.error(error);
      setToast({ message: "تعذر الاتصال بالخادم", type: "error" });
    } finally {
      setWorking(false);
      setPending(null);
    }
  }

  if (loadError) {
    return (
      <ErrorState
        message={loadError}
        action={{ href: "/login", label: "تسجيل الدخول" }}
      />
    );
  }

  if (!rides) {
    return <PageSkeleton variant="list" />;
  }

  const visibleRides = rides
    .filter((ride) => (ride.status === "active") === (tab === "active"))
    // القادمة: الأقرب أولاً. السابقة: الأحدث أولاً.
    .sort((first, second) =>
      tab === "active"
        ? new Date(first.date) - new Date(second.date)
        : new Date(second.date) - new Date(first.date),
    );

  return (
    <main className="page page-medium">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />
      <ConfirmDialog
        open={Boolean(pending)}
        {...(pending ? confirmations[pending.status] : {})}
        loading={working}
        onConfirm={confirmAction}
        onClose={() => setPending(null)}
      >
        {pending?.status === "cancelled" && (
          <CancelReasonPicker
            kind="driver"
            value={cancelReason}
            onChange={setCancelReason}
          />
        )}
      </ConfirmDialog>

      <PageHeader title="رحلاتي" subtitle="الرحلات التي نشرتها كسائق.">
        <Link href="/rides/create" className="btn btn-primary">
          <Icon name="plus" size={19} />
          رحلة جديدة
        </Link>
      </PageHeader>
      <TripsSwitcher />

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
          </button>
        ))}
      </div>

      {visibleRides.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon="car"
            title={
              tab === "active" ? "لا توجد رحلات قادمة" : "لا توجد رحلات سابقة"
            }
            text={
              tab === "active" ? "انشر رحلتك وشارك المقاعد الفارغة." : undefined
            }
            action={
              tab === "active"
                ? { href: "/rides/create", label: "نشر رحلة" }
                : undefined
            }
          />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {visibleRides.map((ride) => (
            <article key={ride._id} className="card card-pad">
              <div className="flex items-start justify-between gap-3">
                <p className="font-extrabold">{formatDateTime(ride.date)}</p>
                <StatusBadge status={ride.status} kind="ride" />
              </div>

              <div className="mt-3">
                <RouteLine
                  from={ride.from}
                  to={ride.to}
                  stops={ride.stops}
                  compact
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                <Meta icon="seat">
                  {ride.seats - ride.availableSeats} محجوز من {ride.seats}
                </Meta>
                <Meta icon="cash">{formatPrice(ride.price)} للمقعد</Meta>
                <Meta icon="car">
                  {ride.carModel} · {ride.carColor}
                </Meta>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/rides/${ride._id}`}
                  className="btn btn-sm btn-secondary"
                >
                  عرض
                </Link>
                {ride.status === "active" && (
                  <>
                    <Link
                      href={`/rides/${ride._id}#live`}
                      className="btn btn-sm btn-secondary"
                    >
                      <Icon name="locate" size={16} />
                      مشاركة موقعي
                    </Link>
                    <Link
                      href={`/rides/${ride._id}/edit`}
                      className="btn btn-sm btn-secondary"
                    >
                      <Icon name="edit" size={16} />
                      تعديل
                    </Link>
                    <button
                      type="button"
                      onClick={() => ask(ride._id, "completed")}
                      className="btn btn-sm btn-success"
                    >
                      <Icon name="check" size={16} />
                      إكمال
                    </button>
                    <button
                      type="button"
                      onClick={() => ask(ride._id, "cancelled")}
                      className="btn btn-sm btn-danger-outline"
                    >
                      إلغاء
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
