"use client";

import { useEffect } from "react";
import Link from "next/link";
import Icon from "@/app/components/Icon";
import PageSkeleton from "@/app/components/PageSkeleton";
import { EmptyState, ErrorState, PageHeader } from "@/app/components/ui";
import { formatDateTime } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";

const typeMeta = {
  "booking-created": { icon: "inbox", href: () => "/bookings/requests" },
  "booking-status": { icon: "ticket", href: () => "/bookings" },
  "new-message": { icon: "message", href: () => "/bookings" },
  "ride-updated": { icon: "edit", href: (ride) => `/rides/${ride?._id}` },
  "ride-cancelled": { icon: "alert", href: () => "/bookings" },
  "ride-tracking": { icon: "locate", href: (ride) => `/rides/${ride?._id}` },
  "ride-alert": { icon: "bellPlus", href: (ride) => `/rides/${ride?._id}` },
  "favorite-driver": { icon: "heart", href: (ride) => `/rides/${ride?._id}` },
  "ride-question": {
    icon: "help",
    href: (ride) => `/rides/${ride?._id}#questions`,
  },
  "review-request": { icon: "ticket", href: () => "/bookings" },
  sos: { icon: "sos", href: () => "/admin" },
  announcement: { icon: "info", href: () => "/notifications" },
  "driver-verification": {
    icon: "shield",
    href: () => "/driver-verification",
  },
};

export default function NotificationsPage() {
  const { data, error } = useApi("/api/notifications");
  const hasUnread = Boolean(data?.unreadCount);

  useEffect(() => {
    if (!hasUnread) {
      return;
    }

    // فتح الصفحة يعلّم الإشعارات كمقروءة؛ تبقى مميَّزة في هذه الزيارة فقط.
    fetch("/api/notifications", { method: "PATCH" }).catch(console.error);
  }, [hasUnread]);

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
      <PageHeader title="الإشعارات" />

      {data.notifications.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon="bell"
            title="لا توجد إشعارات"
            text="سنخبرك هنا عند وصول طلب حجز أو تحديث على رحلتك."
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-2">
          {data.notifications.map((notification) => {
            const meta = typeMeta[notification.type] || {
              icon: "bell",
              href: () => "/dashboard",
            };
            const unread = !notification.readAt;

            return (
              <li key={notification._id}>
                <Link
                  href={meta.href(notification.ride)}
                  className={`card card-link flex items-start gap-3 p-4 ${unread ? "border-brand/40 bg-brand-soft/50" : ""}`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Icon name={meta.icon} size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">
                      {notification.message}
                    </span>
                    {notification.ride && (
                      <span className="mt-0.5 block truncate text-sm text-muted">
                        {notification.ride.from} ← {notification.ride.to}
                      </span>
                    )}
                    <span className="mt-1 block text-xs text-muted">
                      {formatDateTime(notification.createdAt)}
                    </span>
                  </span>
                  {unread && (
                    <span
                      className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand"
                      aria-label="غير مقروء"
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
