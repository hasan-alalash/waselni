"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import { useUser } from "./UserProvider";

const items = [
  { href: "/", label: "الرئيسية", icon: "home" },
  { href: "/rides", label: "الرحلات", icon: "search" },
  { href: "/rides/create", label: "رحلة جديدة", icon: "plus", primary: true },
  { href: "/bookings", label: "حجوزاتي", icon: "ticket" },
  { href: "/profile", label: "حسابي", icon: "user" },
];

// صفحات تملأ الشاشة بنموذج أو محادثة، فيُخفى الشريط حتى لا يزاحم لوحة المفاتيح.
const hiddenPrefixes = [
  "/login",
  "/register",
  "/onboarding",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/oauth",
];

function isActive(pathname, href) {
  if (href === "/") return pathname === "/";
  if (href === "/rides") {
    return pathname === "/rides" || /^\/rides\/(?!create)/.test(pathname);
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function MobileBottomNav() {
  const pathname = usePathname() || "/";
  const { user, loading } = useUser();
  const visible =
    !loading &&
    Boolean(user) &&
    !hiddenPrefixes.some((prefix) => pathname.startsWith(prefix)) &&
    !/^\/bookings\/[^/]+\/chat/.test(pathname);

  useEffect(() => {
    document.body.classList.toggle("has-bottom-nav", visible);
    return () => document.body.classList.remove("has-bottom-nav");
  }, [visible]);

  if (!visible) {
    return null;
  }

  return (
    <div className="md:hidden">
      <div className="mobile-bottom-spacer" aria-hidden="true" />
      <nav className="mobile-bottom-nav" aria-label="التنقل الرئيسي">
        {items.map((item) => {
          const active = isActive(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`mobile-nav-item ${item.primary ? "mobile-nav-primary" : ""} ${active ? "mobile-nav-active" : ""}`}
            >
              <span className="mobile-nav-icon">
                <Icon name={item.icon} size={item.primary ? 24 : 22} />
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
