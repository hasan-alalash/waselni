"use client";

import Link from "next/link";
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
      <nav
        className="mb-2 flex flex-wrap justify-center gap-x-4 gap-y-1"
        aria-label="روابط الموقع"
      >
        <Link href="/help">المساعدة</Link>
        <Link href="/privacy">الخصوصية</Link>
        <Link href="/terms">الشروط</Link>
        <Link href="/account-deletion">حذف الحساب</Link>
      </nav>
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
