"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/app/components/Icon";
import { useUser } from "@/app/components/UserProvider";
import SearchFields from "@/app/components/SearchFields";
import RecentSearches from "@/app/components/RecentSearches";
import { saveRecentSearch } from "@/app/lib/recentSearches";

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
  const [search, setSearch] = useState({ from: "", to: "", date: "" });

  useEffect(() => {
    if (window.localStorage.getItem("waselni-onboarding-complete") !== "1") {
      router.replace("/onboarding");
    }
  }, [router]);

  function goToResults({ from, to, date }) {
    const params = new URLSearchParams();

    if (from?.trim()) params.set("from", from.trim());
    if (to?.trim()) params.set("to", to.trim());
    if (date) params.set("date", date);

    saveRecentSearch({ from, to });
    router.push(`/rides?${params.toString()}`);
  }

  function handleSearch(event) {
    event.preventDefault();
    goToResults(search);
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
            <SearchFields
              idPrefix="home"
              values={search}
              onChange={setSearch}
            />
            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block mt-4"
            >
              <Icon name="search" size={20} />
              ابحث عن رحلة
            </button>
            <RecentSearches onPick={(item) => goToResults(item)} />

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
                    setSearch((current) => ({
                      ...current,
                      from: cityOf(points.from?.name),
                      to: cityOf(points.to?.name),
                    }));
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
