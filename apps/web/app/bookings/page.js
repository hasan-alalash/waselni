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
  Avatar,
  EmptyState,
  ErrorState,
  Meta,
  PageHeader,
  RouteLine,
  StatusBadge,
  VerifiedBadge,
} from "@/app/components/ui";
import {
  bookingStatusLabels,
  formatDateTime,
  formatPrice,
} from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";
import { cancelReasonLabel } from "@waselni/shared/cancelReasons";
import ReviewForm from "./ReviewForm";

export default function BookingsPage() {
  const { data, error: loadError, reload } = useApi("/api/bookings");
  // حجز لرحلة حُذفت لاحقاً لا يمكن عرضه.
  const bookings = data?.bookings.filter((booking) => booking.ride);
  const [cancelId, setCancelId] = useState(null);
  const [cancelReason, setCancelReason] = useState(emptyCancelReason);
  const [working, setWorking] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "success" });

  function openCancel(id) {
    setCancelReason(emptyCancelReason);
    setCancelId(id);
  }

  async function cancelBooking() {
    if (!isCancelReasonReady(cancelReason)) {
      setToast({ message: "اختر سبب الإلغاء", type: "error" });
      return;
    }

    setWorking(true);

    try {
      const response = await fetch(`/api/bookings/${cancelId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled", cancelReason }),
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
      setCancelId(null);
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

  if (!bookings) {
    return <PageSkeleton variant="list" />;
  }

  return (
    <main className="page page-medium">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />
      <ConfirmDialog
        open={Boolean(cancelId)}
        title="إلغاء الحجز؟"
        text="سيُبلَّغ السائق بالإلغاء ويعود مقعدك متاحاً لغيرك."
        confirmLabel="إلغاء الحجز"
        danger
        loading={working}
        onConfirm={cancelBooking}
        onClose={() => setCancelId(null)}
      >
        <CancelReasonPicker
          kind="passenger"
          value={cancelReason}
          onChange={setCancelReason}
        />
      </ConfirmDialog>

      <PageHeader title="حجوزاتي" subtitle="الرحلات التي حجزت فيها كراكب." />
      <TripsSwitcher />

      {bookings.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon="ticket"
            title="لا توجد حجوزات بعد"
            text="ابحث عن رحلة تناسبك واحجز مقعدك."
            action={{ href: "/rides", label: "البحث عن رحلة" }}
          />
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {bookings.map((booking) => {
            const { ride } = booking;
            const driver = ride.driver;
            const canChat = ["accepted", "completed"].includes(booking.status);
            const canReview =
              ["accepted", "completed"].includes(booking.status) &&
              ride.status === "completed" &&
              driver;

            return (
              <article key={booking._id} className="card card-pad">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-extrabold">{formatDateTime(ride.date)}</p>
                  <StatusBadge status={booking.status} />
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
                    {booking.seats} {booking.seats === 1 ? "مقعد" : "مقاعد"}
                  </Meta>
                  <Meta icon="cash">
                    {formatPrice(ride.price * booking.seats)} نقداً للسائق
                  </Meta>
                </div>

                {driver && (
                  <>
                    <div className="divider my-3" />
                    <Link
                      href={`/users/${driver._id}`}
                      className="flex items-center gap-3"
                    >
                      <Avatar
                        name={driver.name}
                        src={driver.profileImage}
                        size={40}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-bold">
                            {driver.name}
                          </span>
                          {driver.isVerifiedDriver && <VerifiedBadge compact />}
                        </span>
                        {canChat && (driver.phone || driver.email) && (
                          <span
                            className="block truncate text-sm text-muted"
                            dir="ltr"
                          >
                            {driver.phone || driver.email}
                          </span>
                        )}
                      </span>
                    </Link>
                  </>
                )}

                {(canChat ||
                  ["pending", "accepted", "waitlisted"].includes(
                    booking.status,
                  )) && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {canChat && (
                      <Link
                        href={`/bookings/${booking._id}/chat`}
                        className="btn btn-sm btn-primary"
                      >
                        <Icon name="message" size={17} />
                        المحادثة
                      </Link>
                    )}
                    <Link
                      href={`/rides/${ride._id}`}
                      className="btn btn-sm btn-secondary"
                    >
                      {booking.status === "accepted" && (
                        <Icon name="locate" size={16} />
                      )}
                      {booking.status === "accepted"
                        ? "التفاصيل وتتبّع السائق"
                        : "تفاصيل الرحلة"}
                    </Link>
                    {["pending", "accepted", "waitlisted"].includes(
                      booking.status,
                    ) && (
                      <button
                        type="button"
                        onClick={() => openCancel(booking._id)}
                        className="btn btn-sm btn-danger-outline"
                      >
                        إلغاء الحجز
                      </button>
                    )}
                  </div>
                )}

                {ride.status === "cancelled" && (
                  <p className="alert alert-error mt-3">
                    ألغى السائق هذه الرحلة
                    {ride.cancelReason
                      ? `. السبب: ${
                          ride.cancelReason.code === "other"
                            ? ride.cancelReason.note
                            : cancelReasonLabel(ride.cancelReason, "driver")
                        }`
                      : "."}
                  </p>
                )}

                {booking.status === "cancelled" && booking.cancelReason && (
                  <p className="mt-3 text-sm text-muted">
                    سبب إلغائك:{" "}
                    {booking.cancelReason.code === "other"
                      ? booking.cancelReason.note
                      : cancelReasonLabel(booking.cancelReason)}
                  </p>
                )}

                {canReview && (
                  <ReviewForm
                    rideId={ride._id}
                    reviewedUserId={driver._id}
                    title="قيّم السائق"
                    placeholder="كيف كانت تجربتك مع السائق؟"
                    withDetails
                  />
                )}

                {booking.statusHistory?.length > 1 && (
                  <details className="mt-3 text-sm">
                    <summary className="font-bold text-muted">
                      سجل الحجز
                    </summary>
                    <ul className="mt-2 space-y-1 text-muted">
                      {booking.statusHistory.map((entry, index) => (
                        <li key={`${entry.changedAt}-${index}`}>
                          {bookingStatusLabels[entry.status] || entry.status} ·{" "}
                          {formatDateTime(entry.changedAt)}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
