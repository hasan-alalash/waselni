"use client";

import { usePathname } from "next/navigation";

const YEAR = new Date().getFullYear();

// صفحات تملأ الشاشة (التعريف والمحادثة) لا يُعرض تحتها التذييل.
function isHidden(pathname) {
  return (
    pathname.startsWith("/onboarding") ||
    /^\/bookings\/[^/]+\/chat/.test(pathname)
  );
}

export default function SiteFooter() {
  const pathname = usePathname() || "/";

  if (isHidden(pathname)) {
    return null;
  }

  return (
    <footer className="site-footer">
      <p>© {YEAR} وصلني. جميع الحقوق محفوظة.</p>
      <p>
        تمت برمجة التطبيق من قبل{" "}
        <span className="font-bold text-slate-700" dir="ltr">
          Eng. Hasan Alalash
        </span>
      </p>
    </footer>
  );
}
