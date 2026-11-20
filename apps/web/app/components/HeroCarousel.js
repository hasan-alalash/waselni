"use client";

import { useEffect, useState } from "react";
import Icon from "./Icon";
import { useApi } from "@/app/lib/useApi";

// ألوان الشرائح، نفس مفاتيح BANNER_THEMES وتدرجات التطبيق.
const THEME_GRADIENTS = {
  blue: ["#0c2461", "#1747b8"],
  amber: ["#b45309", "#f59e0b"],
  green: ["#065f46", "#10b981"],
  purple: ["#4c1d95", "#7c3aed"],
  dark: ["#111827", "#374151"],
};

const DEFAULT_INTERVAL_SECONDS = 5;

function WelcomeSlide() {
  return (
    <div className="max-w-2xl">
      <p className="badge hero-badge">تنقّل أذكى، ورفقة أفضل</p>
      <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-5xl sm:leading-tight">
        سافر مع أشخاص <span className="text-accent">بنفس اتجاهك</span>
      </h1>
      <p className="mt-3 text-base text-white/80 sm:text-lg">
        ابحث عن رحلة تناسبك، أو شارك مقاعد سيارتك مع من يسلكون طريقك.
      </p>
    </div>
  );
}

function BannerSlide({ banner }) {
  const [from, to] = THEME_GRADIENTS[banner.theme] || THEME_GRADIENTS.blue;
  // الخادم يقبل https فقط، والتحقق هنا يحمي من أي قيمة قديمة.
  const link = /^https:\/\//i.test(banner.linkUrl || "") ? banner.linkUrl : "";

  const content = (
    <div
      className="relative flex min-h-[10.5rem] flex-col justify-end gap-2 overflow-hidden rounded-3xl p-5 text-white sm:min-h-[13rem] sm:p-8"
      style={{
        background: banner.imageUrl
          ? `linear-gradient(rgba(8,20,56,.35), rgba(8,20,56,.75)), url(${banner.imageUrl}) center/cover`
          : `linear-gradient(135deg, ${from}, ${to})`,
      }}
    >
      {banner.sponsor && (
        <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white/25 px-3 py-0.5 text-xs font-bold">
          <Icon name="info" size={13} />
          إعلان · {banner.sponsor}
        </span>
      )}
      {banner.title && (
        <h2 className="text-2xl font-extrabold leading-tight sm:text-4xl sm:leading-tight">
          {banner.title}
        </h2>
      )}
      {banner.subtitle && (
        <p className="max-w-2xl text-sm text-white/90 sm:text-base">
          {banner.subtitle}
        </p>
      )}
      {link && banner.ctaLabel && (
        <span className="mt-1 inline-flex w-fit rounded-full bg-white px-4 py-1.5 text-sm font-bold text-slate-900">
          {banner.ctaLabel}
        </span>
      )}
    </div>
  );

  return link ? (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer sponsored"
      aria-label={banner.title || banner.sponsor}
      className="block"
    >
      {content}
    </a>
  ) : (
    content
  );
}

/**
 * الشريط الإعلاني أعلى رئيسية الموقع: ترحيب وصلني أولاً ثم شرائح الإدارة
 * (صور وإعلانات شركات). تتبدل بالمدة التي تحددها الإدارة، وتتوقف عند مرور
 * المؤشر عليها أو التركيز على أزرارها، ولا تتحرك لمن فضّل تقليل الحركة.
 * بلا شرائح تبقى شريحة الترحيب وحدها، كما كانت.
 */
export default function HeroCarousel() {
  const { data } = useApi("/api/banners");
  const banners = data?.banners || [];
  const intervalSeconds = Number(data?.intervalSeconds) || DEFAULT_INTERVAL_SECONDS;
  const count = banners.length + 1;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const active = index % count;

  useEffect(() => {
    if (count < 2 || paused) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return undefined;
    }

    const timer = window.setTimeout(
      () => setIndex((value) => (value + 1) % count),
      intervalSeconds * 1000,
    );
    return () => window.clearTimeout(timer);
  }, [count, paused, intervalSeconds, active]);

  const go = (step) => setIndex((active + step + count) % count);

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="الشريط الإعلاني"
    >
      <div key={active} className="banner-slide-in">
        {active === 0 ? <WelcomeSlide /> : <BannerSlide banner={banners[active - 1]} />}
      </div>

      {count > 1 && (
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="الشريحة السابقة"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-lg font-bold text-white hover:bg-white/30"
          >
            ›
          </button>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: count }, (_, position) => (
              <button
                key={position}
                type="button"
                onClick={() => setIndex(position)}
                aria-label={`الشريحة ${position + 1}`}
                aria-current={position === active}
                className={`h-2 rounded-full transition-all ${
                  position === active ? "w-6 bg-white" : "w-2 bg-white/45"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="الشريحة التالية"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-lg font-bold text-white hover:bg-white/30"
          >
            ‹
          </button>
        </div>
      )}
    </div>
  );
}
