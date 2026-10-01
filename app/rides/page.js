"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import RouteSummary from "@/app/components/RouteSummary";
import Toast from "@/app/components/Toast";
import dynamic from "next/dynamic";
import PageSkeleton from "@/app/components/PageSkeleton";

const RidesOverviewMap = dynamic(
  () => import("@/app/components/RidesOverviewMap"),
  { ssr: false },
);

const initialForm = {
  from: "",
  to: "",
  date: "",
  seats: 1,
  minPrice: "",
  maxPrice: "",
  sort: "date",
};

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
    seats: searchParams.get("seats") || 1,
    sort: searchParams.get("sort") || "date",
  }));
  const [rides, setRides] = useState([]);
  const [results, setResults] = useState({
    form: null,
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "error" });

  useEffect(() => {
    if (searchParams.toString()) {
      searchRides(form);
    }
    // البحث التلقائي يعتمد على قيم الرابط عند فتح الصفحة فقط.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleChange(event) {
    setForm((currentForm) => ({
      ...currentForm,
      [event.target.name]: event.target.value,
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
      if (value !== "" && value !== undefined && value !== null) {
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
    searchRides(form);
  }

  function handleLoadMore() {
    // الصفحة التالية تستخدم معايير آخر بحث منفَّذ لا ما كُتب بعده في النموذج.
    searchRides(results.form, results.page + 1);
  }

  return (
    <main className="min-h-screen bg-[var(--background)] px-4 py-8 sm:px-6 sm:py-12">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "error" })}
      />

      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-bold text-teal-700">استكشف الرحلات</p>
            <h1 className="mt-1 text-3xl font-black text-slate-950">
              البحث عن رحلة
            </h1>
            <p className="mt-2 text-gray-600">
              ابحث باسم المدينة أو جزء من اسمها.
            </p>
          </div>
          <p className="text-sm text-gray-500">{results.total} رحلة متاحة</p>
        </div>

        <form onSubmit={handleSearch} className="surface mt-8 p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              name="from"
              placeholder="من"
              value={form.from}
              onChange={handleChange}
              className="field"
            />
            <input
              type="text"
              name="to"
              placeholder="إلى"
              value={form.to}
              onChange={handleChange}
              className="field"
            />
            <input
              type="date"
              name="date"
              value={form.date}
              onChange={handleChange}
              className="field"
            />
            <input
              type="number"
              name="seats"
              min="1"
              value={form.seats}
              onChange={handleChange}
              className="field"
            />
            <input
              type="number"
              name="minPrice"
              placeholder="أقل سعر"
              min="0"
              value={form.minPrice}
              onChange={handleChange}
              className="field"
            />
            <input
              type="number"
              name="maxPrice"
              placeholder="أعلى سعر"
              min="0"
              value={form.maxPrice}
              onChange={handleChange}
              className="field"
            />
            <select
              name="sort"
              value={form.sort}
              onChange={handleChange}
              className="field"
            >
              <option value="date">الأقرب موعداً</option>
              <option value="price">الأقل سعراً</option>
              <option value="rating">أعلى تقييم</option>
              <option value="seats">أكثر مقاعد</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-brand mt-4 w-full rounded-xl px-6 py-3 font-bold shadow-sm disabled:opacity-50 sm:w-auto"
          >
            {loading ? "جاري البحث..." : "بحث عن الرحلات"}
          </button>
        </form>

        {loading ? (
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="surface p-5">
                <div className="skeleton-shimmer h-5 w-2/3 rounded" />
                <div className="mt-5 grid gap-3">
                  <div className="skeleton-shimmer h-4 rounded" />
                  <div className="skeleton-shimmer h-4 w-4/5 rounded" />
                  <div className="skeleton-shimmer h-10 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : rides.length === 0 ? (
          <p className="mt-8 text-gray-500">لا توجد رحلات مطابقة.</p>
        ) : (
          <>
            <RidesOverviewMap rides={rides} />
            <div className="mt-8 grid gap-4">
              {rides.map((ride) => (
                <article key={ride._id} className="surface p-5 sm:p-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="text-xl font-bold">
                        {ride.from} → {ride.to}
                      </h2>
                      <p className="mt-2">
                        السائق:{" "}
                        <Link
                          href={`/users/${ride.driver._id}`}
                          className="font-bold text-blue-600 hover:underline"
                        >
                          {ride.driver.name}
                        </Link>
                      </p>
                    </div>
                    <p className="text-lg font-bold">{ride.price} للمقعد</p>
                  </div>

                  <div className="mt-4 grid gap-2 text-sm text-gray-600 sm:grid-cols-2">
                    <p>التاريخ: {new Date(ride.date).toLocaleString("ar")}</p>
                    <p>المقاعد المتاحة: {ride.availableSeats}</p>
                    <p>تقييم السائق: ⭐ {ride.driver.rating || 0}</p>
                    <p>
                      السيارة: {ride.carType} {ride.carModel} - {ride.carColor}
                    </p>
                  </div>

                  {ride.fromLocation && ride.toLocation && (
                    <div className="mt-3">
                      <RouteSummary
                        from={ride.fromLocation}
                        to={ride.toLocation}
                      />
                    </div>
                  )}

                  <Link
                    href={`/rides/${ride._id}`}
                    className="btn-brand mt-5 inline-flex w-full justify-center rounded-xl px-5 py-3 font-bold sm:w-auto"
                  >
                    تفاصيل الرحلة
                  </Link>
                </article>
              ))}
            </div>

            {results.page < results.totalPages && (
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="btn-brand mt-6 w-full rounded-xl px-6 py-3 font-bold shadow-sm disabled:opacity-50 sm:w-auto"
              >
                {loadingMore ? "جاري التحميل..." : "عرض المزيد"}
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}
