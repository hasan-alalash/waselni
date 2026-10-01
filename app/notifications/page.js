"use client";

import { useEffect, useState } from "react";
import PageSkeleton from "@/app/components/PageSkeleton";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadNotifications() {
      try {
        const response = await fetch("/api/notifications");
        const data = await response.json();

        if (!response.ok) {
          setError(data.message);
          return;
        }

        setNotifications(data.notifications);
      } catch (requestError) {
        console.error(requestError);
        setError("تعذر جلب الإشعارات");
      } finally {
        setLoading(false);
      }
    }

    loadNotifications();
  }, []);

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold">الإشعارات</h1>
        {loading && <PageSkeleton variant="list" />}
        {error && <p className="mt-8 text-red-600">{error}</p>}
        {!loading && !error && notifications.length === 0 && (
          <p className="mt-8 text-gray-500">لا توجد إشعارات حالياً.</p>
        )}
        <div className="mt-8 space-y-3">
          {notifications.map((notification) => (
            <article
              key={notification._id}
              className="rounded-xl bg-white p-5 shadow"
            >
              <p className="font-bold">{notification.message}</p>
              {notification.ride && (
                <p className="mt-2 text-sm text-gray-500">
                  {notification.ride.from} → {notification.ride.to}
                </p>
              )}
              <p className="mt-2 text-xs text-gray-400">
                {new Date(notification.createdAt).toLocaleString("ar")}
              </p>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
