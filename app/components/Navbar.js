"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Icon from "./Icon";
import LanguageSwitcher from "./LanguageSwitcher";
import { useLocale } from "./LocaleProvider";
import { useUser } from "./UserProvider";
import { Avatar } from "./ui";

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const { t } = useLocale();
  const { user, loading, setUser } = useUser();
  const signedIn = !loading && Boolean(user);

  useEffect(() => {
    if (!signedIn) {
      return undefined;
    }

    let cancelled = false;

    async function loadUnreadCount() {
      try {
        const response = await fetch("/api/notifications?count=1", {
          cache: "no-store",
        });
        const data = await response.json();
        if (!cancelled && response.ok) setUnreadCount(data.unreadCount || 0);
      } catch (error) {
        console.error(error);
      }
    }

    async function loadUnreadMessages() {
      try {
        const response = await fetch("/api/messages?count=1", {
          cache: "no-store",
        });
        const data = await response.json();
        if (!cancelled && response.ok) {
          setUnreadMessages(data.unreadCount || 0);
        }
      } catch (error) {
        console.error(error);
      }
    }

    loadUnreadCount();
    loadUnreadMessages();

    return () => {
      cancelled = true;
    };
    // يُحدَّث العدد عند كل انتقال بين الصفحات.
  }, [signedIn, pathname]);

  if (pathname.startsWith("/onboarding")) {
    return null;
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  async function handleLogout() {
    try {
      await fetch("/api/logout", { method: "POST" });
      setUser(null);
      setMenuOpen(false);
      window.dispatchEvent(new Event("waselni-auth-changed"));
      router.push("/");
    } catch (error) {
      console.error(error);
    }
  }

  const mainLinks = [
    { href: "/", label: t("home"), icon: "home" },
    { href: "/rides", label: t("search"), icon: "search" },
  ];
  const userLinks = [
    { href: "/dashboard", label: t("dashboard"), icon: "dashboard" },
    { href: "/rides/create", label: t("addRide"), icon: "plus" },
    { href: "/my-rides", label: t("myRides"), icon: "car" },
    { href: "/bookings", label: t("myBookings"), icon: "ticket" },
    { href: "/messages", label: "الرسائل", icon: "message" },
    { href: "/bookings/requests", label: t("requests"), icon: "inbox" },
    { href: "/driver-verification", label: t("verification"), icon: "shield" },
    { href: "/profile", label: t("profile"), icon: "user" },
  ];
  const badgeCount = signedIn ? unreadCount : 0;
  const messageCount = signedIn ? unreadMessages : 0;

  return (
    <header className="site-header">
      <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
        <Link href="/" className="flex items-center gap-2" onClick={closeMenu}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white">
            <Icon name="route" size={20} />
          </span>
          <span className="text-xl font-extrabold tracking-tight">وصلني</span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {mainLinks.map((link) => (
            <DesktopLink key={link.href} {...link} pathname={pathname} />
          ))}
          {signedIn && (
            <>
              <DesktopLink
                href="/rides/create"
                label={t("addRide")}
                pathname={pathname}
              />
              <DesktopLink
                href="/my-rides"
                label={t("myRides")}
                pathname={pathname}
              />
              <DesktopLink
                href="/bookings"
                label={t("myBookings")}
                pathname={pathname}
              />
            </>
          )}
          {signedIn && user.role === "admin" && (
            <DesktopLink href="/admin" label="الإدارة" pathname={pathname} />
          )}
        </div>

        <div className="flex items-center gap-1">
          <div className="hidden md:block">
            <LanguageSwitcher />
          </div>

          {signedIn && (
            <Link
              href="/messages"
              onClick={closeMenu}
              className="icon-btn"
              aria-current={pathname === "/messages" ? "page" : undefined}
              aria-label={
                messageCount > 0
                  ? `الرسائل، ${messageCount} غير مقروءة`
                  : "الرسائل"
              }
              title="الرسائل"
            >
              <Icon name="message" size={22} />
              {messageCount > 0 && (
                <span className="nav-dot">
                  {messageCount > 9 ? "9+" : messageCount}
                </span>
              )}
            </Link>
          )}

          {signedIn && (
            <Link
              href="/notifications"
              onClick={closeMenu}
              className="icon-btn"
              aria-label={
                badgeCount > 0
                  ? `الإشعارات، ${badgeCount} غير مقروءة`
                  : "الإشعارات"
              }
            >
              <Icon name="bell" size={22} />
              {badgeCount > 0 && (
                <span className="nav-dot">
                  {badgeCount > 9 ? "9+" : badgeCount}
                </span>
              )}
            </Link>
          )}

          {!loading && !user && (
            <>
              <Link
                href="/login"
                onClick={closeMenu}
                className="btn btn-sm btn-ghost"
              >
                {t("login")}
              </Link>
              <Link
                href="/register"
                onClick={closeMenu}
                className="btn btn-sm btn-primary hidden sm:inline-flex"
              >
                {t("register")}
              </Link>
            </>
          )}

          {signedIn && (
            <div className="hidden items-center gap-1 md:flex">
              <DesktopLink
                href="/dashboard"
                label={t("dashboard")}
                pathname={pathname}
              />
              <Link
                href="/profile"
                title={t("profile")}
                aria-label={`${t("profile")}: ${user.name}`}
                className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-bold hover:bg-slate-100"
              >
                <Avatar name={user.name} src={user.profileImage} size={32} />
                <span className="max-w-28 truncate">{user.name}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="icon-btn"
                aria-label={t("logout")}
                title={t("logout")}
              >
                <Icon name="logout" size={20} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="icon-btn md:hidden"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"}
          >
            <Icon name={menuOpen ? "x" : "menu"} size={24} />
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-line bg-white px-4 pb-5 pt-3 md:hidden">
          {signedIn && (
            <Link
              href="/profile"
              onClick={closeMenu}
              className="panel mb-3 flex items-center gap-3"
            >
              <Avatar name={user.name} src={user.profileImage} size={44} />
              <span className="min-w-0">
                <span className="block truncate font-extrabold">
                  {user.name}
                </span>
                <span className="block truncate text-sm text-muted">
                  {user.email}
                </span>
              </span>
            </Link>
          )}

          <div className="grid gap-1">
            {[...mainLinks, ...(signedIn ? userLinks : [])].map((link) => (
              <MenuLink
                key={link.href}
                {...link}
                active={pathname === link.href}
                onClick={closeMenu}
              />
            ))}
            {signedIn && user.role === "admin" && (
              <MenuLink
                href="/admin"
                label="لوحة الإدارة"
                icon="lock"
                active={pathname === "/admin"}
                onClick={closeMenu}
              />
            )}
          </div>

          <div className="divider my-3" />

          <div className="flex items-center justify-between gap-3">
            <LanguageSwitcher />
            {signedIn ? (
              <button
                type="button"
                onClick={handleLogout}
                className="btn btn-sm btn-danger-outline"
              >
                <Icon name="logout" size={18} />
                {t("logout")}
              </button>
            ) : (
              !loading && (
                <Link
                  href="/register"
                  onClick={closeMenu}
                  className="btn btn-sm btn-primary"
                >
                  {t("register")}
                </Link>
              )
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function DesktopLink({ href, label, pathname }) {
  const active = pathname === href;

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-xl px-3 py-2 text-sm font-bold ${
        active
          ? "bg-brand-soft text-brand-dark"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      {label}
    </Link>
  );
}

function MenuLink({ href, label, icon, active, onClick }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-12 items-center gap-3 rounded-xl px-3 font-bold ${
        active ? "bg-brand-soft text-brand-dark" : "text-slate-700"
      }`}
    >
      <Icon name={icon} size={20} className="text-slate-400" />
      {label}
    </Link>
  );
}
