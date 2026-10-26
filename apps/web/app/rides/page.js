"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import Icon from "@/app/components/Icon";
import RideCard from "@/app/components/RideCard";
import Toast from "@/app/components/Toast";
import PageSkeleton from "@/app/components/PageSkeleton";
import { EmptyState, PageHeader } from "@/app/components/ui";
import SearchFields from "@/app/components/SearchFields";
import RideAlertPrompt from "@/app/components/RideAlertPrompt";
import { saveRecentSearch } from "@/app/lib/recentSearches";
import { track } from "@/app/lib/analytics";

const RidesOverviewMap = dynamic(
  () => import("@/app/components/RidesOverviewMap"),
  { ssr: false },
);

const initialForm = {
  from: "",
  to: "",
  date: "",
  seats: "",
  minPrice: "",
  maxPrice: "",
  womenOnly: false,
  timeOfDay: "",
  verified: false,
  instant: false,
  sort: "date",
};

const timeOfDayOptions = [
  ["morning", "صباحاً", "5–12"],
  ["afternoon", "ظهراً", "12–5"],
  ["evening", "مساءً", "5–10"],
  ["night", "ليلاً", "10–5"],
];

export default function RidesPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="cards" />}>
      <RidesContent />
    </Suspense>
  );
}

function RidesContent() {
  const searchParams = useSearchParams();
  const [form, setForm] = useState(() => ({
    ...initialForm,
    from: searchParams.get("from") || "",
    to: searchParams.get("to") || "",
    date: searchParams.get("date") || "",
    seats: searchParams.get("seats") || "",
    timeOfDay: searchParams.get("timeOfDay") || "",
    verified: searchParams.get("verified") === "true",
    instant: searchParams.get("instant") === "true",
    sort: searchParams.get("sort") || "date",
  }));
  const [rides, setRides] = useState([]);
  const [results, setResults] = useState({
    form: null,
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "error" });

  useEffect(() => {
    // الصفحة تعرض الرحلات القادمة فور فتحها، مع تطبيق معايير الرابط إن وُجدت.
    searchRides(form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleChange(event) {
    const { name, type, checked, value } = event.target;

    setForm((currentForm) => ({
      ...currentForm,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function searchRides(searchForm, page = 1) {
    const append = page > 1;

    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setToast({ message: "", type: "error" });

    const params = new URLSearchParams();

    Object.entries(searchForm).forEach(([key, value]) => {
      if (value !== "" && value !== false && value != null) {
        params.set(key, value);
      }
    });
    params.set("page", page);

    try {
      const response = await fetch(`/api/rides?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        setToast({
          message: data.message || "تعذر جلب الرحلات",
          type: "error",
        });
        return;
      }

      setRides((currentRides) =>
        append ? [...currentRides, ...data.rides] : data.rides,
      );
      setResults({
        form: searchForm,
        page: data.page || page,
        totalPages: data.totalPages || 1,
        total: data.total ?? data.rides.length,
      });
    } catch (error) {
      console.error(error);
      setToast({ message: "تعذر الاتصال بالخادم", type: "error" });
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  function handleSearch(event) {
    event.preventDefault();
    saveRecentSearch(form);
    track("ride_search", {
      has_date: Boolean(form.date),
      filters: activeFilters,
    });
    searchRides(form);
  }

  function handleSortChange(event) {
    const nextForm = { ...form, sort: event.target.value };
    setForm(nextForm);
    searchRides(nextForm);
  }

  function toggleTimeOfDay(period) {
    setForm((currentForm) => {
      const periods = new Set(currentForm.timeOfDay.split(",").filter(Boolean));

      if (periods.has(period)) {
        periods.delete(period);
      } else {
        periods.add(period);
      }

      return { ...currentForm, timeOfDay: [...periods].join(",") };
    });
  }

  function handleLoadMore() {
    // الصفحة التالية تستخدم معايير آخر بحث منفَّذ لا ما كُتب بعده في النموذج.
    searchRides(results.form, results.page + 1);
  }

  const activeFilters = [
    form.seats,
    form.minPrice,
    form.maxPrice,
    form.womenOnly,
    form.timeOfDay,
    form.verified,
    form.instant,
  ].filter(Boolean).length;
  const selectedPeriods = form.timeOfDay.split(",").filter(Boolean);

  return (
    <main className="page">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "error" })}
      />

      <PageHeader
        eyebrow="استكشف الرحلات"
        title="البحث عن رحلة"
        subtitle="ابحث باسم المدينة أو جزء منه، ويشمل البحث محطات التوقف."
      />

      <form onSubmit={handleSearch} className="card card-pad mt-5">
        <SearchFields idPrefix="rides" values={form} onChange={setForm} />

        {filtersOpen && (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="seats" className="label">
                عدد المقاعد
              </label>
              <input
                id="seats"
                type="number"
                name="seats"
                inputMode="numeric"
                min="1"
                placeholder="1"
                value={form.seats}
                onChange={handleChange}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="minPrice" className="label">
                أقل سعر
              </label>
              <input
                id="minPrice"
                type="number"
                name="minPrice"
                inputMode="numeric"
                min="0"
                value={form.minPrice}
                onChange={handleChange}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="maxPrice" className="label">
                أعلى سعر
              </label>
              <input
                id="maxPrice"
                type="number"
                name="maxPrice"
                inputMode="numeric"
                min="0"
                value={form.maxPrice}
                onChange={handleChange}
                className="field"
              />
            </div>
            <label className="check self-end">
              <input
                type="checkbox"
                name="womenOnly"
                checked={form.womenOnly}
                onChange={handleChange}
              />
              رحلات نسائية فقط
            </label>

            <fieldset className="col-span-2 sm:col-span-4">
              <legend className="label">وقت الانطلاق</legend>
              <div className="flex flex-wrap gap-2">
                {timeOfDayOptions.map(([value, label, hours]) => {
                  const active = selectedPeriods.includes(value);
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleTimeOfDay(value)}
                      className={`chip ${active ? "chip-active" : ""}`}
                    >
                      {label}
                      <span className="text-xs opacity-75">{hours}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <label className="check">
              <input
                type="checkbox"
                name="verified"
                checked={form.verified}
                onChange={handleChange}
              />
              سائق موثّق فقط
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="instant"
                checked={form.instant}
                onChange={handleChange}
              />
              حجز فوري فقط
            </label>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary sm:min-w-44"
          >
            <Icon name="search" size={19} />
            {loading ? "جاري البحث..." : "بحث عن الرحلات"}
          </button>
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            className="btn btn-secondary"
          >
            {filtersOpen ? "إخفاء الخيارات" : "خيارات أكثر"}
            {activeFilters > 0 && (
              <span className="badge badge-blue">{activeFilters}</span>
            )}
          </button>
        </div>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold" aria-live="polite">
          {loading ? "جاري البحث..." : `${results.total} رحلة متاحة`}
        </p>
        <div className="flex items-center gap-2">
          {rides.length > 0 && (
            <button
              type="button"
              onClick={() => setMapOpen((open) => !open)}
              aria-pressed={mapOpen}
              className={`chip ${mapOpen ? "chip-active" : ""}`}
            >
              <Icon name="pin" size={16} />
              الخريطة
            </button>
          )}
          <label htmlFor="sort" className="sr-only">
            ترتيب النتائج
          </label>
          <select
            id="sort"
            name="sort"
            value={form.sort}
            onChange={handleSortChange}
            className="field min-h-10 w-auto py-1.5 text-sm"
          >
            <option value="date">الأقرب موعداً</option>
            <option value="price">الأقل سعراً</option>
            <option value="rating">أعلى تقييم</option>
            <option value="seats">أكثر مقاعد</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="card p-5">
              <div className="skeleton-shimmer h-5 w-1/3 rounded" />
              <div className="skeleton-shimmer mt-4 h-4 w-2/3 rounded" />
              <div className="skeleton-shimmer mt-2 h-4 w-1/2 rounded" />
              <div className="skeleton-shimmer mt-4 h-9 rounded-xl" />
            </div>
          ))}
        </div>
      ) : rides.length === 0 ? (
        <div className="mt-4 space-y-3">
          <RideAlertPrompt
            key={JSON.stringify(results.form)}
            search={results.form}
            prominent
          />
          <EmptyState
            icon="search"
            title="لا توجد رحلات مطابقة"
            text="جرّب تاريخاً آخر أو اكتب اسم المدينة فقط دون الحي."
          />
        </div>
      ) : (
        <>
          {mapOpen && (
            <div className="mt-4">
              <RidesOverviewMap rides={rides} />
            </div>
          )}

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {rides.map((ride) => (
              <RideCard key={ride._id} ride={ride} />
            ))}
          </div>

          <div className="mt-4">
            <RideAlertPrompt
              key={JSON.stringify(results.form)}
              search={results.form}
            />
          </div>

          {results.page < results.totalPages && (
            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="btn btn-secondary"
              >
                {loadingMore ? "جاري التحميل..." : "عرض المزيد"}
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
