"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import { useUser } from "./UserProvider";
import { useUnread } from "./UnreadProvider";

// البحث في الصفحة الرئيسية؛ "رحلاتي" يجمع الحجوزات ورحلات السائق وطلبات الحجز.
const items = [
  { href: "/", label: "الرئيسية", icon: "home" },
  {
    href: "/bookings",
    label: "رحلاتي",
    icon: "ticket",
    matches: ["/bookings", "/my-rides"],
  },
  { href: "/rides/create", label: "انشر رحلة", icon: "plus", primary: true },
  { href: "/messages", label: "الرسائل", icon: "message", badge: "messages" },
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

function isActive(pathname, item) {
  if (item.href === "/") return pathname === "/";
  return (item.matches || [item.href]).some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
}

export default function MobileBottomNav() {
  const pathname = usePathname() || "/";
  const { user, loading } = useUser();
  const unread = useUnread();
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
          const active = isActive(pathname, item);
          const count = item.badge ? unread[item.badge] : 0;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              aria-label={
                count > 0 ? `${item.label}، ${count} غير مقروءة` : undefined
              }
              className={`mobile-nav-item ${item.primary ? "mobile-nav-primary" : ""} ${active ? "mobile-nav-active" : ""}`}
            >
              <span className="mobile-nav-icon">
                <Icon name={item.icon} size={item.primary ? 24 : 22} />
                {count > 0 && (
                  <span className="nav-dot" aria-hidden="true">
                    {count > 9 ? "9+" : count}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
