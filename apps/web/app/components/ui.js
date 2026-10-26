import Link from "next/link";
import Icon from "./Icon";
import {
  bookingStatusLabels,
  formatRating,
  rideStatusLabels,
  statusBadgeClass,
} from "@waselni/shared/format";

export function PageHeader({ eyebrow, title, subtitle, children }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Avatar({ name, src, size = 44 }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- صور مرفوعة أو من مزوّد OAuth بنطاقات غير ثابتة
        <img src={src} alt="" referrerPolicy="no-referrer" />
      ) : (
        name?.trim().charAt(0) || "؟"
      )}
    </span>
  );
}

export function StatusBadge({ status, kind = "booking" }) {
  const labels = kind === "ride" ? rideStatusLabels : bookingStatusLabels;

  return (
    <span className={`badge ${statusBadgeClass[status] || ""}`}>
      {labels[status] || status}
    </span>
  );
}

export function VerifiedBadge({ compact = false }) {
  return (
    <span className="badge badge-blue" title="سائق موثّق من وصلني">
      <Icon name="shield" size={13} />
      {compact ? "موثّق" : "سائق موثّق"}
    </span>
  );
}

export function Rating({ value, count }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-bold text-slate-700">
      <Icon name="star" size={15} filled className="text-amber-400" />
      {formatRating(value)}
      {count !== undefined && (
        <span className="font-medium text-muted">({count})</span>
      )}
    </span>
  );
}

export function EmptyState({ icon = "inbox", title, text, action }) {
  return (
    <div className="card flex flex-col items-center px-5 py-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand">
        <Icon name={icon} size={26} />
      </span>
      <p className="mt-4 text-base font-extrabold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && (
        <Link href={action.href} className="btn btn-primary mt-5">
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function ErrorState({ message, action }) {
  return (
    <main className="page page-narrow">
      <div className="card flex flex-col items-center px-5 py-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
          <Icon name="alert" size={26} />
        </span>
        <p className="mt-4 font-bold text-slate-800">{message}</p>
        {action && (
          <Link href={action.href} className="btn btn-primary mt-5">
            {action.label}
          </Link>
        )}
      </div>
    </main>
  );
}

// سطر معلومة بأيقونة داخل بطاقات الرحلات والحجوزات.
export function Meta({ icon, children }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-sm text-slate-600">
      <Icon name={icon} size={16} className="text-slate-400" />
      <span className="truncate">{children}</span>
    </span>
  );
}

// مسار مختصر: انطلاق ← محطات ← وجهة.
export function RouteLine({ from, to, stops = [], compact = false }) {
  return (
    <div className="route-line">
      <div className="route-stop">
        <p className={compact ? "truncate font-bold" : "font-bold"}>{from}</p>
      </div>
      {stops.map((stop, index) => (
        <div key={`${stop}-${index}`} className="route-stop route-stop-mid">
          <p className="truncate text-sm text-muted">{stop}</p>
        </div>
      ))}
      <div className="route-stop route-stop-end">
        <p className={compact ? "truncate font-bold" : "font-bold"}>{to}</p>
      </div>
    </div>
  );
}
