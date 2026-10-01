"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardSkeleton from "./DashboardSkeleton";

export default function DashboardPage() {
  const [data, setData] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const response = await fetch("/api/dashboard");

        const result = await response.json();

        if (!response.ok) {
          setError(result.message);
          return;
        }

        setData(result);
      } catch (error) {
        console.error(error);

        setError("حدث خطأ أثناء تحميل لوحة التحكم");
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="text-red-600">{error}</p>

          <Link
            href="/login"
            className="mt-4 inline-block rounded-lg bg-black px-5 py-2 text-white"
          >
            تسجيل الدخول
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-10">
      <div className="mx-auto max-w-6xl">
        {/* الترحيب */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold">أهلاً {data.user.name} 👋</h1>

          <p className="mt-2 text-gray-500">
            من هنا يمكنك إدارة رحلاتك وحجوزاتك.
          </p>
        </div>

        {/* الإحصائيات */}
        <div className="grid gap-6 md:grid-cols-3">
          {/* رحلاتي */}
          <div className="rounded-2xl bg-white p-6 shadow">
            <p className="text-sm text-gray-500">رحلاتي</p>

            <p className="mt-2 text-3xl font-bold">{data.ridesCount}</p>

            <p className="mt-2 text-sm text-gray-400">الرحلات التي أضفتها</p>
          </div>

          {/* حجوزاتي */}
          <div className="rounded-2xl bg-white p-6 shadow">
            <p className="text-sm text-gray-500">حجوزاتي</p>

            <p className="mt-2 text-3xl font-bold">{data.bookingsCount}</p>

            <p className="mt-2 text-sm text-gray-400">الرحلات التي حجزتها</p>
          </div>

          {/* التقييم */}
          <div className="rounded-2xl bg-white p-6 shadow">
            <p className="text-sm text-gray-500">التقييم</p>

            <p className="mt-2 text-3xl font-bold">
              ⭐ {data.user.rating || 0}
            </p>

            <p className="mt-2 text-sm text-gray-400">تقييمك الحالي</p>
          </div>
        </div>

        {/* طلبات الحجز */}
        <div className="mt-8 rounded-2xl bg-white p-6 shadow">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">طلبات الحجز</h2>

              <p className="mt-1 text-sm text-gray-500">
                الطلبات المرتبطة برحلاتك
              </p>
            </div>

            <Link
              href="/bookings/requests"
              className="text-sm font-bold text-blue-600 hover:underline"
            >
              عرض الكل
            </Link>
          </div>

          <div className="mt-6">
            {data.pendingRequestsCount === 0 ? (
              <p className="text-gray-500">
                لا توجد طلبات حجز بانتظار المراجعة.
              </p>
            ) : (
              <p className="text-gray-700">
                لديك <strong>{data.pendingRequestsCount}</strong> طلب حجز
                بانتظار المراجعة.
              </p>
            )}
          </div>
        </div>

        {/* الإجراءات السريعة */}
        <div className="mt-8 rounded-2xl bg-white p-8 shadow">
          <h2 className="text-2xl font-bold">الإجراءات السريعة</h2>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Link
              href="/rides/create"
              className="rounded-xl bg-black px-6 py-4 text-center font-bold text-white transition hover:bg-gray-800"
            >
              + إضافة رحلة
            </Link>

            <Link
              href="/rides"
              className="rounded-xl border border-gray-300 px-6 py-4 text-center font-bold transition hover:bg-gray-50"
            >
              البحث عن رحلة
            </Link>

            <Link
              href="/my-rides"
              className="rounded-xl border border-gray-300 px-6 py-4 text-center font-bold transition hover:bg-gray-50"
            >
              رحلاتي
            </Link>

            <Link
              href="/bookings"
              className="rounded-xl border border-gray-300 px-6 py-4 text-center font-bold transition hover:bg-gray-50"
            >
              حجوزاتي
            </Link>

            <Link
              href="/bookings/requests"
              className="rounded-xl border border-gray-300 px-6 py-4 text-center font-bold transition hover:bg-gray-50 md:col-span-2"
            >
              طلبات الحجز
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
