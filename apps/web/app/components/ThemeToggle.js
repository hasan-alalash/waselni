"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "waselni-theme";
const EVENT = "waselni-theme-change";
const options = [
  ["system", "تلقائي"],
  ["light", "فاتح"],
  ["dark", "داكن"],
];

function readTheme() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || "system";
  } catch {
    return "system";
  }
}

function subscribe(callback) {
  window.addEventListener(EVENT, callback);
  return () => window.removeEventListener(EVENT, callback);
}

function applyTheme(theme) {
  try {
    if (theme === "system") window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // التخزين محجوب: يُطبَّق الوضع لهذه الزيارة فقط.
  }

  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(EVENT));
}

// "تلقائي" يتبع إعداد الجهاز؛ فاتح/داكن يثبّتان الوضع على هذا الجهاز.
export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "system");

  return (
    <div className="segmented" role="radiogroup" aria-label="مظهر التطبيق">
      {options.map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          onClick={() => applyTheme(value)}
          className={`segmented-item ${theme === value ? "segmented-active" : ""}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
