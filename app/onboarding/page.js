"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const slides = [
  {
    eyebrow: "وصلني",
    title: "رحلتك تبدأ من هنا",
    body: "اكتشف رحلات قريبة منك وشارك الطريق مع أشخاص موثوقين.",
    visual: "route",
  },
  {
    eyebrow: "وفّر في كل رحلة",
    title: "سافر بذكاء وبراحة",
    body: "قارن الوقت والسعر والتقييم واختر الرحلة التي تناسب يومك.",
    visual: "drive",
  },
  {
    eyebrow: "مجتمع موثوق",
    title: "رفقة أفضل، طريق أسهل",
    body: "ملفات شخصية وتقييمات ومحادثة آمنة قبل انطلاق الرحلة.",
    visual: "trust",
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const current = slides[step];

  function finish(destination) {
    window.localStorage.setItem("waselni-onboarding-complete", "1");
    router.replace(destination);
  }

  return (
    <main className="px-5 py-6 sm:px-8">
      <div className="mx-auto flex min-h-[calc(100dvh-3rem)] max-w-md flex-col">
        <div className="flex items-center justify-between">
          <span className="text-xl font-extrabold text-brand">وصلني</span>
          <button
            type="button"
            onClick={() => finish("/")}
            className="btn btn-sm btn-ghost"
          >
            تخطي
          </button>
        </div>

        <div className="flex flex-1 flex-col justify-center py-8 text-center">
          <OnboardingVisual type={current.visual} />
          <p className="mt-9 text-sm font-extrabold text-brand">
            {current.eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">
            {current.title}
          </h1>
          <p className="mx-auto mt-5 max-w-sm text-base leading-8 text-muted">
            {current.body}
          </p>
        </div>

        <div className="pb-3">
          <div
            className="mb-6 flex justify-center gap-2"
            aria-label={`الخطوة ${step + 1} من ${slides.length}`}
          >
            {slides.map((slide, index) => (
              <span
                key={slide.title}
                className={`h-2 rounded-full transition-all ${index === step ? "w-8 bg-brand" : "w-2 bg-blue-200"}`}
              />
            ))}
          </div>

          {step < slides.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((value) => value + 1)}
              className="btn btn-primary btn-lg btn-block"
            >
              التالي
            </button>
          ) : (
            <div className="grid gap-3">
              <button
                type="button"
                onClick={() => finish("/register")}
                className="btn btn-primary btn-lg btn-block"
              >
                إنشاء حساب
              </button>
              <button
                type="button"
                onClick={() => finish("/login")}
                className="btn btn-secondary btn-lg btn-block"
              >
                تسجيل الدخول
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function OnboardingVisual({ type }) {
  return (
    <div className="relative mx-auto flex h-56 w-full max-w-xs sm:h-64 items-center justify-center overflow-hidden rounded-[2rem] bg-linear-to-br from-brand-dark to-brand shadow-xl shadow-blue-200">
      <div className="absolute -left-12 -top-12 h-40 w-40 rounded-full bg-white/10" />
      <div className="absolute -bottom-16 -right-10 h-48 w-48 rounded-full bg-sky-300/20" />
      {type === "route" && (
        <div className="relative h-40 w-52 rotate-[-8deg] rounded-3xl border-4 border-white/60 bg-white/15">
          <span className="absolute left-8 top-12 h-4 w-4 rounded-full bg-white shadow-[0_0_0_8px_rgba(255,255,255,0.18)]" />
          <span className="absolute bottom-8 right-10 h-4 w-4 rounded-full bg-emerald-300 shadow-[0_0_0_8px_rgba(110,231,183,0.18)]" />
          <span className="absolute left-12 top-16 h-1 w-28 rotate-12 bg-white" />
        </div>
      )}
      {type === "drive" && (
        <div className="relative flex h-32 w-52 items-center justify-center rounded-[2rem] border-4 border-white/70 bg-white/20 text-7xl">
          🚙
        </div>
      )}
      {type === "trust" && (
        <div className="relative flex h-36 w-36 items-center justify-center rounded-full border-4 border-white/70 bg-white/20 text-6xl">
          ✓
        </div>
      )}
    </div>
  );
}
