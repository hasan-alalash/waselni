"use client";

import { useEffect, useState } from "react";
import Toast from "@/app/components/Toast";
import AdminSkeleton from "./AdminSkeleton";

const sections = [
  ["users", "المستخدمون"],
  ["recentRides", "الرحلات"],
  ["recentBookings", "الحجوزات"],
  ["openReports", "البلاغات"],
  ["recentReviews", "التقييمات"],
  ["blockedUsers", "المستخدمون المحظورون"],
  ["recentActivity", "سجل النشاطات"],
];

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  async function loadDashboard() {
    try {
      const response = await fetch("/api/admin");
      const result = await response.json();
      if (!response.ok) {
        setError(result.message);
        return;
      }
      setData(result);
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر تحميل لوحة الإدارة");
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadInitialDashboard() {
      try {
        const response = await fetch("/api/admin");
        const result = await response.json();

        if (cancelled) return;
        if (!response.ok) {
          setError(result.message);
          return;
        }
        setData(result);
      } catch (requestError) {
        console.error(requestError);
        if (!cancelled) setError("تعذر تحميل لوحة الإدارة");
      }
    }

    loadInitialDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  async function takeAction(resource, id, action) {
    const response = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resource, id, action }),
    });
    const result = await response.json();
    setToast(result.message);
    if (response.ok) loadDashboard();
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center text-red-600">
        {error}
      </main>
    );
  }

  if (!data) {
    return <AdminSkeleton />;
  }

  return (
    <main className="min-h-screen bg-gray-100 px-4 py-8 sm:px-6 sm:py-12">
      <Toast message={toast} type="success" onClose={() => setToast("")} />
      <div className="mx-auto max-w-7xl">
        <h1 className="text-3xl font-bold">لوحة تحكم المدير</h1>
        <p className="mt-2 text-gray-600">
          هذه الصفحة متاحة للحسابات التي تحمل صلاحية admin فقط.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {[
            ["المستخدمون", data.stats.users],
            ["الرحلات", data.stats.rides],
            ["الحجوزات", data.stats.bookings],
            ["البلاغات المفتوحة", data.stats.reports],
            ["التقييمات", data.stats.reviews],
            ["الإيرادات", `${data.stats.revenue} ل.س`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-white p-5 shadow">
              <p className="text-sm text-gray-500">{label}</p>
              <p className="mt-2 text-2xl font-bold">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <AdminSection title="المستخدمون">
            {data.recentUsers.map((user) => (
              <AdminRow
                key={user._id}
                title={`${user.name} - ${user.email}`}
                meta={`${user.role} / ${user.status}`}
              >
                {user.role !== "admin" && user.status === "active" && (
                  <ActionButton
                    onClick={() => takeAction("user", user._id, "suspend")}
                    label="تعليق"
                    danger
                  />
                )}
                {user.role !== "admin" && user.status === "suspended" && (
                  <ActionButton
                    onClick={() => takeAction("user", user._id, "activate")}
                    label="تفعيل"
                  />
                )}
                {user.role !== "admin" && (
                  <ActionButton
                    onClick={() => takeAction("user", user._id, "delete")}
                    label="حذف"
                    danger
                  />
                )}
              </AdminRow>
            ))}
          </AdminSection>

          <AdminSection title="الرحلات">
            {data.recentRides.map((ride) => (
              <AdminRow
                key={ride._id}
                title={`${ride.from} → ${ride.to}`}
                meta={`${ride.driver?.name || ""} / ${ride.status}`}
              >
                {ride.status === "active" && (
                  <ActionButton
                    onClick={() => takeAction("ride", ride._id, "cancel")}
                    label="إلغاء"
                    danger
                  />
                )}
                <ActionButton
                  onClick={() => takeAction("ride", ride._id, "delete")}
                  label="حذف"
                  danger
                />
              </AdminRow>
            ))}
          </AdminSection>

          <AdminSection title="الحجوزات">
            {data.recentBookings.map((booking) => (
              <AdminRow
                key={booking._id}
                title={`${booking.passenger?.name || ""} - ${booking.ride?.from || ""} → ${booking.ride?.to || ""}`}
                meta={booking.status}
              >
                {!["cancelled", "rejected", "completed"].includes(
                  booking.status,
                ) && (
                  <ActionButton
                    onClick={() => takeAction("booking", booking._id, "reject")}
                    label="رفض"
                    danger
                  />
                )}
              </AdminRow>
            ))}
          </AdminSection>

          <AdminSection title="البلاغات المفتوحة">
            {data.openReports.map((report) => (
              <AdminRow
                key={report._id}
                title={report.reason}
                meta={`${report.reporter?.name || ""} → ${report.reportedUser?.name || ""}`}
              >
                <ActionButton
                  onClick={() => takeAction("report", report._id, "reviewed")}
                  label="مراجعة"
                />
                <ActionButton
                  onClick={() => takeAction("report", report._id, "dismissed")}
                  label="تجاهل"
                  danger
                />
              </AdminRow>
            ))}
          </AdminSection>

          <AdminSection title="التقييمات">
            {data.recentReviews.map((review) => (
              <AdminRow
                key={review._id}
                title={`${review.rating}/5 - ${review.comment || "بدون تعليق"}`}
                meta={review.reviewer?.name || ""}
              >
                <ActionButton
                  onClick={() => takeAction("review", review._id, "delete")}
                  label="حذف"
                  danger
                />
              </AdminRow>
            ))}
          </AdminSection>

          <AdminSection title="سجل النشاطات">
            {data.recentActivity.map((entry) => (
              <AdminRow
                key={entry._id}
                title={`${entry.action} / ${entry.resourceType}`}
                meta={entry.actor?.name || ""}
              />
            ))}
          </AdminSection>
        </div>
      </div>
    </main>
  );
}

function AdminSection({ title, children }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow">
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function AdminRow({ title, meta, children }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="truncate font-bold">{title}</p>
        <p className="text-sm text-gray-500">{meta}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

function ActionButton({ onClick, label, danger = false }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg border px-3 py-2 text-sm ${danger ? "border-red-200 text-red-700 hover:bg-red-50" : "hover:bg-gray-50"}`}
    >
      {label}
    </button>
  );
}
