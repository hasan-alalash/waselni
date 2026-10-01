"use client";

import { useState } from "react";

/**
 * مخطط أعمدة لسلسلة واحدة عبر الزمن.
 * data: [{ label, shortLabel?, value }] من الأقدم إلى الأحدث.
 */
export function BarChart({ title, data, unit = "", height = 120 }) {
  const [active, setActive] = useState(null);
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const max = Math.max(1, ...data.map((item) => item.value));
  const shown = active === null ? null : data[active];
  // تسميات المحور: الأول والأوسط والأخير فقط حتى لا تتزاحم.
  const tickIndexes = new Set([
    0,
    Math.floor((data.length - 1) / 2),
    data.length - 1,
  ]);

  return (
    <figure className="card card-pad min-w-0">
      <figcaption className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-muted">{title}</p>
          <p className="text-2xl font-extrabold">
            {total.toLocaleString("en-US")}
            {unit && (
              <span className="text-sm font-bold text-muted"> {unit}</span>
            )}
          </p>
        </div>
        <p className="min-h-10 text-end text-xs text-muted" aria-live="polite">
          {shown ? (
            <>
              <span className="block font-bold text-slate-800">
                {shown.value.toLocaleString("en-US")} {unit}
              </span>
              {shown.label}
            </>
          ) : total === 0 ? (
            "لا نشاط بعد"
          ) : (
            `الأعلى: ${max.toLocaleString("en-US")}`
          )}
        </p>
      </figcaption>

      <div
        className="chart-bars mt-3"
        style={{ height }}
        onMouseLeave={() => setActive(null)}
      >
        {data.map((item, index) => (
          <button
            key={item.label}
            type="button"
            className="chart-bar-slot"
            onMouseEnter={() => setActive(index)}
            onFocus={() => setActive(index)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(index)}
            aria-label={`${item.label}: ${item.value} ${unit}`}
          >
            <span
              className={`chart-bar ${item.value === 0 ? "chart-bar-empty" : ""} ${
                active === index ? "chart-bar-active" : ""
              }`}
              style={{
                height: item.value === 0 ? 2 : `${(item.value / max) * 100}%`,
              }}
            />
          </button>
        ))}
      </div>

      <div className="chart-ticks" aria-hidden="true">
        {data.map((item, index) => (
          <span key={item.label}>
            {tickIndexes.has(index) ? item.shortLabel || item.label : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}

/**
 * قائمة أشرطة أفقية لمقارنة فئات، بقيمة مكتوبة بجانب كل شريط.
 * items: [{ label, value }]
 */
export function BarList({ title, items, emptyText = "لا توجد بيانات بعد." }) {
  const max = Math.max(1, ...items.map((item) => item.value));

  return (
    <section className="card card-pad min-w-0">
      <h3 className="text-sm font-bold text-muted">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{emptyText}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {items.map((item) => (
            <li key={item.label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-semibold">
                  {item.label}
                </span>
                <span className="font-extrabold">
                  {item.value.toLocaleString("en-US")}
                </span>
              </div>
              <div className="chart-track mt-1">
                <span
                  className="chart-track-fill"
                  style={{ width: `${(item.value / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const dayLabel = new Intl.DateTimeFormat("ar-u-nu-latn", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const monthLabel = new Intl.DateTimeFormat("ar-u-nu-latn", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const monthShortLabel = new Intl.DateTimeFormat("ar-u-nu-latn", {
  month: "short",
  timeZone: "UTC",
});

// يحوّل صفوف الخادم [{ key: "YYYY-MM-DD" | "YYYY-MM", ...قيم }] إلى بيانات مخطط.
export function toSeries(rows, valueKey) {
  return rows.map((row) => {
    const isMonth = row.key.length === 7;
    const date = new Date(`${row.key}${isMonth ? "-01" : ""}T00:00:00Z`);

    return {
      label: (isMonth ? monthLabel : dayLabel).format(date),
      shortLabel: (isMonth ? monthShortLabel : dayLabel).format(date),
      value: row[valueKey] || 0,
    };
  });
}
