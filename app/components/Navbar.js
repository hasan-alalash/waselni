"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import LanguageSwitcher from "./LanguageSwitcher";
import { useLocale } from "./LocaleProvider";
import { useUser } from "./UserProvider";
import MobileBottomNav from "./MobileBottomNav";

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { t } = useLocale();
  const { user, loading, setUser } = useUser();
  const showBottomNav = [
    "/",
    "/rides",
    "/dashboard",
    "/bookings",
    "/notifications",
    "/profile",
    "/my-rides",
  ].includes(pathname);

  function closeMenu() {
    setMenuOpen(false);
  }

  async function handleLogout() {
    try {
      await fetch("/api/logout", { method: "POST" });
      setUser(null);
      window.dispatchEvent(new Event("waselni-auth-changed"));
      router.push("/");
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <nav className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2" onClick={closeMenu}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-sm font-black text-white shadow-sm">
            و
          </span>
          <span className="text-xl font-black tracking-tight text-slate-900">
            وصلني
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          <NavLink href="/" onClick={closeMenu}>
            {t("home")}
          </NavLink>
          <NavLink href="/rides" onClick={closeMenu}>
            {t("search")}
          </NavLink>
          {!loading && user && (
            <NavLink href="/rides/create" onClick={closeMenu}>
              {t("addRide")}
            </NavLink>
          )}
          {!loading && user && (
            <NavLink href="/notifications" onClick={closeMenu}>
              الإشعارات
            </NavLink>
          )}
          {!loading && user?.role === "admin" && (
            <NavLink href="/admin" onClick={closeMenu}>
              الإدارة
            </NavLink>
          )}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <LanguageSwitcher />
          {!loading && !user && (
            <>
              <NavLink href="/login" onClick={closeMenu}>
                {t("login")}
              </NavLink>
              <Link
                href="/register"
                onClick={closeMenu}
                className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
              >
                {t("register")}
              </Link>
            </>
          )}
          {!loading && user && (
            <>
              <NavLink href="/dashboard" onClick={closeMenu}>
                {t("dashboard")}
              </NavLink>
              <NavLink href="/profile" onClick={closeMenu}>
                {t("profile")}
              </NavLink>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                {t("logout")}
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <LanguageSwitcher />
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-slate-700"
            aria-expanded={menuOpen}
            aria-label="فتح القائمة"
          >
            <span className="text-lg">☰</span>
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div className="border-t border-slate-100 bg-white px-4 pb-5 pt-3 md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            <NavLink href="/" onClick={closeMenu}>
              {t("home")}
            </NavLink>
            <NavLink href="/rides" onClick={closeMenu}>
              {t("search")}
            </NavLink>
            {!loading && user && (
              <NavLink href="/rides/create" onClick={closeMenu}>
                {t("addRide")}
              </NavLink>
            )}
            {!loading && user && (
              <NavLink href="/dashboard" onClick={closeMenu}>
                {t("dashboard")}
              </NavLink>
            )}
            {!loading && user && (
              <NavLink href="/profile" onClick={closeMenu}>
                {t("profile")}
              </NavLink>
            )}
            {!loading && user && (
              <NavLink href="/notifications" onClick={closeMenu}>
                الإشعارات
              </NavLink>
            )}
            {!loading && user?.role === "admin" && (
              <NavLink href="/admin" onClick={closeMenu}>
                الإدارة
              </NavLink>
            )}
            {!loading && !user && (
              <NavLink href="/login" onClick={closeMenu}>
                {t("login")}
              </NavLink>
            )}
            {!loading && !user && (
              <NavLink href="/register" onClick={closeMenu}>
                {t("register")}
              </NavLink>
            )}
            {!loading && user && (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 rounded-xl border border-red-200 px-4 py-3 text-right font-bold text-red-700"
              >
                {t("logout")}
              </button>
            )}
          </div>
        </div>
      )}

      {!loading && user && <MobileBottomNav visible={showBottomNav} />}
    </header>
  );
}

function NavLink({ href, onClick, children }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-blue-50 hover:text-blue-800"
    >
      {children}
    </Link>
  );
}
