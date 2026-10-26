"use client";

import { usePathname, useRouter } from "next/navigation";
import Icon from "./Icon";

const fallbackRoutes = [
  ["/admin", "/dashboard"],
  ["/driver-verification", "/profile"],
  ["/bookings/", "/bookings"],
  ["/rides/create", "/my-rides"],
  ["/rides/", "/rides"],
  ["/users/", "/rides"],
  ["/forgot-password", "/login"],
  ["/reset-password", "/login"],
  ["/verify-email", "/login"],
  ["/change-password", "/profile"],
  ["/notifications", "/dashboard"],
  ["/messages", "/dashboard"],
  ["/my-rides", "/dashboard"],
  ["/oauth/", "/login"],
];

// الصفحات الرئيسية يوصل إليها شريط التنقل، فلا تحتاج زر رجوع.
const rootPages = [
  "/",
  "/rides",
  "/dashboard",
  "/bookings",
  "/profile",
  "/login",
  "/register",
  "/onboarding",
];

export default function BackButton() {
  const pathname = usePathname();
  const router = useRouter();

  if (!pathname || rootPages.includes(pathname)) {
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
    <div className="mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6">
      <button
        type="button"
        onClick={goBack}
        className="btn btn-sm btn-ghost -mx-2 text-slate-600"
        aria-label="العودة إلى الصفحة السابقة"
      >
        <Icon name="arrowBack" size={18} className="flip-ltr" />
        رجوع
      </button>
    </div>
  );
}
