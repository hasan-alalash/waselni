"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "الرئيسية", icon: "⌂" },
  { href: "/rides", label: "الرحلات", icon: "⌕" },
  { href: "/rides/create", label: "إضافة", icon: "＋", primary: true },
  { href: "/bookings", label: "حجوزاتي", icon: "▣" },
  { href: "/profile", label: "حسابي", icon: "♙" },
];

export default function MobileBottomNav({ visible = false }) {
  const pathname = usePathname();

  if (!visible) {
    return null;
  }

  return (
    <nav className="mobile-bottom-nav" aria-label="التنقل الرئيسي">
      {items.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== "/" && pathname.startsWith(item.href));

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`mobile-nav-item ${item.primary ? "mobile-nav-primary" : ""} ${active ? "mobile-nav-active" : ""}`}
          >
            <span className="mobile-nav-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
