"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const sections = [
  { href: "/bookings", label: "حجوزاتي" },
  { href: "/my-rides", label: "رحلاتي كسائق" },
  { href: "/bookings/requests", label: "طلبات الحجز" },
];

// تبويب "رحلاتي" في الشريط السفلي يجمع الصفحات الثلاث؛ هذا الشريط ينقل بينها.
export default function TripsSwitcher() {
  const pathname = usePathname();

  return (
    <nav className="segmented mt-4" aria-label="أقسام رحلاتي">
      {sections.map((section) => {
        const active = pathname === section.href;
        return (
          <Link
            key={section.href}
            href={section.href}
            aria-current={active ? "page" : undefined}
            className={`segmented-item ${active ? "segmented-active" : ""}`}
          >
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}
