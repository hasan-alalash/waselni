"use client";

import { useState } from "react";
import Link from "next/link";
import TripsSwitcher from "@/app/components/TripsSwitcher";
import Icon from "@/app/components/Icon";
import PageSkeleton from "@/app/components/PageSkeleton";
import Toast from "@/app/components/Toast";
import {
  Avatar,
  EmptyState,
  ErrorState,
  Meta,
  PageHeader,
  Rating,
  StatusBadge,
} from "@/app/components/ui";
import { formatDateTime, formatPrice } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";
import { cancelReasonLabel } from "@waselni/shared/cancelReasons";
import ReviewForm from "../ReviewForm";

const tabs = [
  ["open", "بانتظار ردّك"],
  ["all", "الكل"],
];

export default function BookingRequestsPage() {
  const { data, error: loadError, reload } = useApi("/api/bookings/requests");
  const [tab, setTab] = useState("open");
  const [workingId, setWorkingId] = useState(null);
  const [toast, setToast] = useState({ message: "", type: "success" });

  async function updateBooking(id, status) {
    setWorkingId(id);

    try {
      const response = await fetch(`/api/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();

      setToast({
        message: result.message,
        type: response.ok ? "success" : "error",
      });

      if (response.ok) {
        reload();
      }
    } catch (error) {
      console.error(error);
      setToast({ message: "تعذر الاتصال بالخادم", type: "error" });
    } finally {
      setWorkingId(null);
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

  if (!data) {
    return <PageSkeleton variant="list" />;
  }

  const bookings = data.bookings.filter(
    (booking) => booking.ride && booking.passenger,
  );
  const openBookings = bookings.filter((booking) =>
    ["pending", "waitlisted"].includes(booking.status),
  );
  const visibleBookings = tab === "open" ? openBookings : bookings;

  return (
    <main className="page page-medium">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />

      <PageHeader
        title="طلبات الحجز"
        subtitle="طلبات الركاب على الرحلات التي نشرتها."
      />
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
            {value === "open" && openBookings.length > 0 && (
              <span className="badge badge-blue">{openBookings.length}</span>
            )}
          </button>
        ))}
      </div>

      {visibleBookings.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon="inbox"
            title={
              tab === "open"
                ? "لا توجد طلبات بانتظار ردّك"
                : "لا توجد طلبات حجز"
            }
            text="ستظهر هنا طلبات الركاب فور وصولها."
          />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {visibleBookings.map((booking) => {
            const { ride, passenger } = booking;
            const isOpen = ["pending", "waitlisted"].includes(booking.status);
            const canChat = ["accepted", "completed"].includes(booking.status);

            return (
              <article key={booking._id} className="card card-pad">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    href={`/users/${passenger._id}`}
                    className="flex min-w-0 items-center gap-3"
                  >
                    <Avatar
                      name={passenger.name}
                      src={passenger.profileImage}
                      size={44}
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-extrabold">
                        {passenger.name}
                      </span>
                      <Rating value={passenger.rating} />
                    </span>
                  </Link>
                  <StatusBadge status={booking.status} />
                </div>

                <div className="panel mt-3 grid gap-1">
                  <p className="truncate text-sm font-bold">
                    {ride.from} ← {ride.to}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <Meta icon="calendar">{formatDateTime(ride.date)}</Meta>
                    <Meta icon="seat">
                      {booking.seats} {booking.seats === 1 ? "مقعد" : "مقاعد"}
                    </Meta>
                    <Meta icon="cash">
                      {formatPrice(ride.price * booking.seats)}
                    </Meta>
                  </div>
                </div>

                {booking.status === "cancelled" && booking.cancelReason && (
                  <p className="mt-2 text-sm text-muted">
                    سبب الإلغاء:{" "}
                    {booking.cancelReason.code === "other"
                      ? booking.cancelReason.note
                      : cancelReasonLabel(booking.cancelReason)}
                    {booking.cancelReason.code !== "other" &&
                      booking.cancelReason.note &&
                      ` · ${booking.cancelReason.note}`}
                  </p>
                )}

                {canChat && (passenger.phone || passenger.email) && (
                  <p className="mt-2 text-sm text-muted" dir="ltr">
                    {passenger.phone || passenger.email}
                  </p>
                )}

                {isOpen && ride.status === "active" && (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateBooking(booking._id, "accepted")}
                      disabled={workingId === booking._id}
                      className="btn btn-success"
                    >
                      <Icon name="check" size={18} />
                      قبول
                    </button>
                    <button
                      type="button"
                      onClick={() => updateBooking(booking._id, "rejected")}
                      disabled={workingId === booking._id}
                      className="btn btn-danger-outline"
                    >
                      رفض
                    </button>
                  </div>
                )}

                {canChat && (
                  <div className="mt-4">
                    <Link
                      href={`/bookings/${booking._id}/chat`}
                      className="btn btn-sm btn-primary"
                    >
                      <Icon name="message" size={17} />
                      المحادثة
                    </Link>
                  </div>
                )}

                {booking.status === "completed" &&
                  ride.status === "completed" && (
                    <ReviewForm
                      rideId={ride._id}
                      reviewedUserId={passenger._id}
                      title="قيّم الراكب"
                      placeholder="كيف كانت تجربتك مع الراكب؟"
                    />
                  )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
