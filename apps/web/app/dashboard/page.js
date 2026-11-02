"use client";

import Link from "next/link";
import EmailVerificationBanner from "@/app/components/EmailVerificationBanner";
import Icon from "@/app/components/Icon";
import { useUser } from "@/app/components/UserProvider";
import { ErrorState } from "@/app/components/ui";
import { BarChart, toSeries } from "@/app/components/charts";
import { formatPrice, formatRating } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";
import DashboardSkeleton from "./DashboardSkeleton";

const shortcuts = [
  { href: "/rides", icon: "search", label: "ابحث عن رحلة" },
  { href: "/my-rides", icon: "car", label: "رحلاتي" },
  { href: "/bookings", icon: "ticket", label: "حجوزاتي" },
  { href: "/profile", icon: "edit", label: "تعديل ملفي الشخصي" },
];

export default function DashboardPage() {
  const { data, error } = useApi("/api/dashboard");
  const { user } = useUser();

  if (error) {
    return (
      <ErrorState
        message={error}
        action={{ href: "/login", label: "تسجيل الدخول" }}
      />
    );
  }

  if (!data) {
    return <DashboardSkeleton />;
  }

  const verificationStatus = user?.driverVerification?.status || "none";

  return (
    <main className="page">
      <p className="eyebrow">لوحة التحكم</p>
      <h1 className="page-title">أهلاً {data.user.name}</h1>

      <div className="mt-4 space-y-3">
        <EmailVerificationBanner />

        {data.pendingRequestsCount > 0 && (
          <Link
            href="/bookings/requests"
            className="alert alert-info flex items-center gap-3"
          >
            <Icon name="inbox" size={20} />
            <span className="flex-1 font-bold">
              لديك {data.pendingRequestsCount} طلب حجز بانتظار ردّك
            </span>
            <Icon name="arrowForward" size={18} className="flip-ltr" />
          </Link>
        )}
      </div>

      <Link
        href="/rides/create"
        className="mt-4 flex items-center gap-4 rounded-2xl bg-accent p-5 text-slate-950 shadow-lg shadow-amber-900/15"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-black/10">
          <Icon name="plus" size={26} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-extrabold">انشر رحلة جديدة</span>
          <span className="block text-sm text-slate-900/80">
            شارك المقاعد الفارغة وخفّف تكلفة الطريق
          </span>
        </span>
        <Icon name="arrowForward" size={20} className="flip-ltr" />
      </Link>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <Stat label="رحلاتي" value={data.ridesCount} href="/my-rides" />
        <Stat label="حجوزاتي" value={data.bookingsCount} href="/bookings" />
        <Stat
          label="تقييمي"
          value={formatRating(data.user.rating)}
          href={`/users/${data.user._id}`}
        />
      </div>

      <h2 className="section-title mt-6">وصول سريع</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {shortcuts.map((shortcut) => (
          <Link
            key={shortcut.href}
            href={shortcut.href}
            className="card card-link flex flex-col items-start gap-3 p-4"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Icon name={shortcut.icon} size={21} />
            </span>
            <span className="font-bold">{shortcut.label}</span>
          </Link>
        ))}
      </div>

      {data.insights && (
        <>
          <h2 className="section-title mt-6">نشاطي</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Insight
              label="رحلات أكملتها"
              value={data.insights.completedRides}
            />
            <Insight label="ركاب أوصلتهم" value={data.insights.passengers} />
            <Insight
              label="دخلي كسائق"
              value={formatPrice(data.insights.earnings)}
            />
            <Insight
              label="إنفاقي كراكب"
              value={formatPrice(data.insights.spending)}
            />
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <BarChart
              title="رحلاتي كسائق · آخر 6 أشهر"
              unit="رحلة"
              data={toSeries(data.insights.monthly, "rides")}
            />
            <BarChart
              title="حجوزاتي المؤكدة · آخر 6 أشهر"
              unit="حجز"
              data={toSeries(data.insights.monthly, "bookings")}
            />
          </div>
          <p className="help mt-2">
            الدخل والإنفاق محسوبان من الحجوزات المقبولة والمكتملة (عدد المقاعد ×
            سعر المقعد).
          </p>
        </>
      )}

      {verificationStatus !== "approved" && (
        <Link
          href="/driver-verification"
          className="card card-link mt-4 flex items-center gap-3 p-4"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Icon name="shield" size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">
              {verificationStatus === "pending"
                ? "طلب التوثيق قيد المراجعة"
                : verificationStatus === "rejected"
                  ? "تعذر توثيق حسابك، أعد المحاولة"
                  : "وثّق حسابك كسائق"}
            </span>
            <span className="block text-sm text-muted">
              شارة التوثيق تزيد ثقة الركاب برحلاتك
            </span>
          </span>
          <Icon
            name="arrowForward"
            size={18}
            className="flip-ltr text-slate-400"
          />
        </Link>
      )}

      {user?.role === "admin" && (
        <Link href="/admin" className="btn btn-secondary btn-block mt-4">
          <Icon name="lock" size={18} />
          لوحة الإدارة
        </Link>
      )}
    </main>
  );
}

function Insight({ label, value }) {
  return (
    <div className="card p-3 sm:p-4">
      <p className="text-xs font-bold text-muted sm:text-sm">{label}</p>
      <p className="mt-1 truncate text-lg font-extrabold">{value}</p>
    </div>
  );
}

function Stat({ label, value, href }) {
  return (
    <Link href={href} className="card card-link p-3 text-center sm:p-4">
      <p className="text-2xl font-extrabold text-brand">{value}</p>
      <p className="mt-0.5 text-xs font-bold text-muted sm:text-sm">{label}</p>
    </Link>
  );
}
