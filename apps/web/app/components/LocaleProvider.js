"use client";

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";

const translations = {
  ar: {
    home: "الرئيسية",
    search: "البحث عن رحلة",
    addRide: "إضافة رحلة",
    dashboard: "لوحة التحكم",
    profile: "الملف الشخصي",
    login: "تسجيل الدخول",
    register: "إنشاء حساب",
    logout: "تسجيل الخروج",
    myRides: "رحلاتي",
    myBookings: "حجوزاتي",
    requests: "طلبات الحجز",
    verification: "توثيق السائق",
  },
  en: {
    home: "Home",
    search: "Find a ride",
    addRide: "Offer a ride",
    dashboard: "Dashboard",
    profile: "Profile",
    login: "Log in",
    register: "Create account",
    logout: "Log out",
    myRides: "My rides",
    myBookings: "My bookings",
    requests: "Booking requests",
    verification: "Driver verification",
  },
  tr: {
    home: "Ana sayfa",
    search: "Yolculuk ara",
    addRide: "Yolculuk ekle",
    dashboard: "Kontrol paneli",
    profile: "Profil",
    login: "Giriş yap",
    register: "Hesap oluştur",
    logout: "Çıkış yap",
    myRides: "Yolculuklarım",
    myBookings: "Rezervasyonlarım",
    requests: "Rezervasyon talepleri",
    verification: "Sürücü doğrulama",
  },
};

const LocaleContext = createContext(null);

const STORAGE_KEY = "waselni-locale";
const CHANGE_EVENT = "waselni-locale-changed";
const DEFAULT_LOCALE = "ar";

function subscribeToLocale(callback) {
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

// معظم الصفحات نصوصها عربية مكتوبة مباشرة، فاختيار لغة أخرى كان يقلب
// اتجاه الصفحة فقط ويكسرها. يبقى معطلاً حتى تكتمل الترجمة.
export const LANGUAGE_SWITCHING_ENABLED = false;

function getStoredLocale() {
  if (!LANGUAGE_SWITCHING_ENABLED) return DEFAULT_LOCALE;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return translations[stored] ? stored : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

function getServerLocale() {
  return DEFAULT_LOCALE;
}

export function LocaleProvider({ children }) {
  // اللغة المحفوظة تُقرأ من المتصفح بعد الـ hydration دون اختلاف مع الخادم.
  const locale = useSyncExternalStore(
    subscribeToLocale,
    getStoredLocale,
    getServerLocale,
  );

  useEffect(() => {
    const direction = locale === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = locale;
    document.documentElement.dir = direction;
  }, [locale]);

  function setLocale(nextLocale) {
    if (!translations[nextLocale]) {
      return;
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, nextLocale);
    } catch (error) {
      console.error(error);
    }

    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  return (
    <LocaleContext.Provider
      value={{
        locale,
        setLocale,
        t: (key) => translations[locale][key] || key,
      }}
    >
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
