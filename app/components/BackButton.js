"use client";

import { usePathname, useRouter } from "next/navigation";

const fallbackRoutes = [
  ["/admin", "/dashboard"],
  ["/dashboard", "/"],
  ["/profile", "/dashboard"],
  ["/notifications", "/dashboard"],
  ["/bookings", "/dashboard"],
  ["/my-rides", "/dashboard"],
  ["/rides/create", "/my-rides"],
  ["/rides/", "/rides"],
  ["/rides", "/"],
  ["/users/", "/rides"],
  ["/login", "/"],
  ["/register", "/"],
  ["/forgot-password", "/login"],
  ["/reset-password", "/login"],
  ["/change-password", "/profile"],
  ["/oauth/", "/login"],
];

export default function BackButton() {
  const pathname = usePathname();
  const router = useRouter();

  if (!pathname || pathname === "/") {
    return null;
  }

  function goBack() {
    const fallback =
      fallbackRoutes.find(([prefix]) => pathname.startsWith(prefix))?.[1] ||
      "/";

    if (window.history.length > 1) {
      router.back();
    } else {
      router.push(fallback);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={goBack}
        className="group inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-600 shadow-sm hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
        aria-label="العودة إلى الصفحة السابقة"
      >
        <span className="text-lg leading-none transition-transform group-hover:-translate-x-0.5">
          ←
        </span>
        رجوع
      </button>
    </div>
  );
}
