"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/app/components/Icon";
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

const features = [
  {
    icon: "cash",
    title: "وفّر في كل رحلة",
    text: "تقاسم تكلفة الطريق مع من يسلكون اتجاهك بدل السفر وحدك.",
  },
  {
    icon: "shield",
    title: "سائقون موثّقون",
    text: "تقييمات حقيقية وشارة توثيق بعد مراجعة رخصة القيادة.",
  },
  {
    icon: "message",
    title: "تواصل آمن",
    text: "محادثة داخل التطبيق بعد قبول الحجز دون كشف رقم هاتفك.",
  },
];

export default function Home() {
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const [mapOpen, setMapOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [date, setDate] = useState("");

  useEffect(() => {
    if (window.localStorage.getItem("waselni-onboarding-complete") !== "1") {
      router.replace("/onboarding");
    }
  }, [router]);

  function handleSearch(event) {
    event.preventDefault();
    const params = new URLSearchParams();

    if (from.trim()) params.set("from", from.trim());
    if (to.trim()) params.set("to", to.trim());
    if (date) params.set("date", date);

    router.push(`/rides?${params.toString()}`);
  }

  return (
    <main>
      <section className="bg-linear-to-b from-brand-soft to-background">
        <div className="page pb-6 sm:pb-10">
          <div className="max-w-2xl">
            <p className="badge badge-blue">تنقّل أذكى، ورفقة أفضل</p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-5xl sm:leading-tight">
              سافر مع أشخاص <span className="text-brand">بنفس اتجاهك</span>
            </h1>
            <p className="mt-3 text-base text-muted sm:text-lg">
              ابحث عن رحلة تناسبك، أو شارك مقاعد سيارتك مع من يسلكون طريقك.
            </p>
          </div>

          <form onSubmit={handleSearch} className="card card-pad mt-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_12rem_auto]">
              <div>
                <label htmlFor="home-from" className="label">
                  من
                </label>
                <input
                  id="home-from"
                  type="text"
                  placeholder="مدينة الانطلاق"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="home-to" className="label">
                  إلى
                </label>
                <input
                  id="home-to"
                  type="text"
                  placeholder="مدينة الوصول"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="home-date" className="label">
                  التاريخ
                </label>
                <input
                  id="home-date"
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className="field"
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary btn-lg self-end sm:col-span-2 lg:col-span-1"
              >
                <Icon name="search" size={20} />
                ابحث
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMapOpen((open) => !open)}
              aria-expanded={mapOpen}
              className="btn btn-sm btn-ghost -mx-2 mt-3"
            >
              <Icon name="pin" size={17} />
              {mapOpen ? "إخفاء الخريطة" : "أو اختر المكان من الخريطة"}
            </button>

            {mapOpen && (
              <div className="mt-3">
                <LocationPicker
                  onChange={(points) => {
                    // اسم المدينة هو آخر جزء من "حي، مدينة" وهو ما يطابقه البحث.
                    const cityOf = (name) =>
                      name?.split("،").pop().trim() || "";
                    setFrom(cityOf(points.from?.name));
                    setTo(cityOf(points.to?.name));
                  }}
                />
              </div>
            )}
          </form>
        </div>
      </section>

      <section className="page pt-2">
        {!userLoading && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/rides"
              className="card card-link card-pad flex items-center gap-3"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                <Icon name="search" size={24} />
              </span>
              <span className="min-w-0">
                <span className="block font-extrabold">تصفّح الرحلات</span>
                <span className="block text-sm text-muted">
                  كل الرحلات القادمة المتاحة للحجز
                </span>
              </span>
            </Link>
            <Link
              href={user ? "/rides/create" : "/register"}
              className="card card-link card-pad flex items-center gap-3"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <Icon name="car" size={24} />
              </span>
              <span className="min-w-0">
                <span className="block font-extrabold">
                  {user ? "انشر رحلتك" : "انضم كسائق أو راكب"}
                </span>
                <span className="block text-sm text-muted">
                  {user
                    ? "شارك المقاعد الفارغة وخفّف تكلفة الطريق"
                    : "أنشئ حساباً مجاناً خلال دقيقة"}
                </span>
              </span>
            </Link>
          </div>
        )}

        <h2 className="section-title mt-8">لماذا وصلني؟</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {features.map((feature) => (
            <div key={feature.title} className="card card-pad">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Icon name={feature.icon} size={22} />
              </span>
              <h3 className="mt-3 font-extrabold">{feature.title}</h3>
              <p className="mt-1 text-sm text-muted">{feature.text}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
