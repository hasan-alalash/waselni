"use client";

import Icon from "./Icon";
import PlaceInput from "./PlaceInput";

// تاريخ اليوم بتوقيت جهاز المستخدم بصيغة حقل date (YYYY-MM-DD).
function localDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const quickDates = [
  { label: "اليوم", offset: 0 },
  { label: "غداً", offset: 1 },
  { label: "بعد غد", offset: 2 },
];

// حقول البحث المشتركة بين الصفحة الرئيسية وصفحة الرحلات.
export default function SearchFields({ idPrefix, values, onChange }) {
  const set = (name) => (value) => onChange({ ...values, [name]: value });

  return (
    <div className="space-y-3">
      <div className="search-places">
        <PlaceInput
          id={`${idPrefix}-from`}
          label="من"
          icon="locate"
          placeholder="مدينة أو حي الانطلاق"
          value={values.from}
          onChange={set("from")}
        />
        <button
          type="button"
          className="swap-btn"
          onClick={() =>
            onChange({ ...values, from: values.to, to: values.from })
          }
          aria-label="بدّل الانطلاق والوصول"
          title="بدّل الانطلاق والوصول"
        >
          <Icon name="swap" size={18} />
        </button>
        <PlaceInput
          id={`${idPrefix}-to`}
          label="إلى"
          icon="flag"
          placeholder="مدينة أو حي الوصول"
          value={values.to}
          onChange={set("to")}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-date`} className="label">
          التاريخ
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {quickDates.map(({ label, offset }) => {
            const date = localDate(offset);
            const active = values.date === date;
            return (
              <button
                key={label}
                type="button"
                aria-pressed={active}
                onClick={() => set("date")(active ? "" : date)}
                className={`chip ${active ? "chip-active" : ""}`}
              >
                {label}
              </button>
            );
          })}
          <input
            id={`${idPrefix}-date`}
            type="date"
            min={localDate(0)}
            value={values.date}
            onChange={(event) => set("date")(event.target.value)}
            className="field min-w-0 flex-1 basis-36"
          />
        </div>
      </div>
    </div>
  );
}
