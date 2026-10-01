"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useUser } from "@/app/components/UserProvider";

const LocationPicker = dynamic(
  () => import("@/app/components/LocationPicker"),
  {
    ssr: false,
    loading: () => (
      <div className="loading-block">
        <span className="loading-spinner" aria-hidden="true" />
        <span>يتم تجهيز الخريطة</span>
      </div>
    ),
  },
);

export default function Home() {
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [date, setDate] = useState("");

  useEffect(() => {
    if (window.localStorage.getItem("waselni-onboarding-complete") !== "1") {
      router.replace("/onboarding");
    }
  }, [router]);

  function handleSearch() {
    const params = new URLSearchParams();

    if (from) {
      params.set("from", from);
    }

    if (to) {
      params.set("to", to);
    }

    if (date) {
      params.set("date", date);
    }

    router.push(`/rides?${params.toString()}`);
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[var(--background)]">
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-3xl">
          <p className="mb-5 inline-flex rounded-full bg-teal-50 px-3 py-1.5 text-sm font-bold text-teal-800">
            تنقّل أذكى، ورفقة أفضل
          </p>
          <h1 className="text-4xl font-black leading-[1.12] tracking-tight text-slate-950 sm:text-6xl">
            سافر مع أشخاص
            <br />
            <span className="text-teal-700">بنفس اتجاهك</span>
          </h1>

          <p className="mt-6 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">
            ابحث عن رحلة مناسبة لك، أو شارك رحلتك مع أشخاص يسلكون نفس الطريق.
          </p>
        </div>

        <div className="mt-8 max-w-xl">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex w-full items-center justify-between rounded-2xl border border-blue-100 bg-white px-5 py-4 text-right font-bold text-slate-800 shadow-sm hover:border-blue-300 hover:bg-blue-50"
            aria-expanded={menuOpen}
          >
            <span>استكشف وصلني</span>
            <span
              className={`text-xl text-blue-700 transition-transform ${menuOpen ? "rotate-180" : ""}`}
            >
              ⌄
            </span>
          </button>
          {menuOpen && (
            <div className="mt-2 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
              <QuickLink href="/rides" label="البحث عن رحلة" />
              {!userLoading && user && (
                <QuickLink href="/dashboard" label="لوحة التحكم" />
              )}
              {!userLoading && user && (
                <QuickLink href="/rides/create" label="إضافة رحلة" />
              )}
              {!userLoading && user && (
                <QuickLink href="/bookings" label="حجوزاتي" />
              )}
              {!userLoading && user && (
                <QuickLink href="/notifications" label="الإشعارات" />
              )}
              {!userLoading && user && (
                <QuickLink href="/profile" label="الملف الشخصي" />
              )}
              {!userLoading && user?.role === "admin" && (
                <QuickLink href="/admin" label="لوحة الإدارة" />
              )}
              {!userLoading && !user && (
                <QuickLink href="/login" label="تسجيل الدخول" />
              )}
              {!userLoading && !user && (
                <QuickLink href="/register" label="إنشاء حساب" />
              )}
            </div>
          )}
        </div>

        {/* Search */}
        <div className="surface mt-10 max-w-6xl p-4 sm:p-7">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-bold text-teal-700">اكتشف طريقك</p>
              <h2 className="mt-1 text-2xl font-black text-slate-900">
                ابحث عن رحلة
              </h2>
            </div>
            <p className="text-sm text-slate-500">
              اختر من الخريطة أو اكتب المدينة مباشرة
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              placeholder="من"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="field w-full"
            />

            <input
              type="text"
              placeholder="إلى"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="field w-full"
            />

            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="field w-full"
            />

            <button
              onClick={handleSearch}
              className="btn-brand rounded-xl p-3 font-bold shadow-sm"
            >
              بحث
            </button>
          </div>
          <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2 sm:p-3">
            <LocationPicker
              onChange={(data) => {
                setFrom(data.from?.address || "");
                setTo(data.to?.address || "");
              }}
            />
          </div>
        </div>
      </section>
    </main>
  );
}

function QuickLink({ href, label }) {
  return (
    <Link
      href={href}
      className="rounded-xl bg-blue-50 px-3 py-3 text-center text-sm font-bold text-blue-800 hover:bg-blue-100"
    >
      {label}
    </Link>
  );
}
