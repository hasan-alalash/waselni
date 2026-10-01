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
    <main className="min-h-screen bg-[var(--background)] px-5 py-6 sm:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-md flex-col">
        <div className="flex items-center justify-between">
          <span className="text-xl font-black text-blue-700">وصلني</span>
          <button
            type="button"
            onClick={() => finish("/")}
            className="text-sm font-bold text-slate-500 hover:text-blue-700"
          >
            تخطي
          </button>
        </div>

        <div className="flex flex-1 flex-col justify-center py-8 text-center">
          <OnboardingVisual type={current.visual} />
          <p className="mt-9 text-sm font-black tracking-[0.18em] text-blue-700">
            {current.eyebrow}
          </p>
          <h1 className="mt-3 text-4xl font-black leading-tight text-slate-950">
            {current.title}
          </h1>
          <p className="mx-auto mt-5 max-w-sm text-base leading-8 text-slate-600">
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
                className={`h-2 rounded-full transition-all ${index === step ? "w-8 bg-blue-700" : "w-2 bg-blue-200"}`}
              />
            ))}
          </div>

          {step < slides.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((value) => value + 1)}
              className="btn-brand w-full rounded-2xl px-5 py-4 text-base font-black shadow-lg"
            >
              التالي
            </button>
          ) : (
            <div className="grid gap-3">
              <button
                type="button"
                onClick={() => finish("/register")}
                className="btn-brand w-full rounded-2xl px-5 py-4 text-base font-black shadow-lg"
              >
                إنشاء حساب
              </button>
              <button
                type="button"
                onClick={() => finish("/login")}
                className="w-full rounded-2xl border border-blue-200 bg-white px-5 py-4 text-base font-black text-blue-700 hover:bg-blue-50"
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
    <div className="relative mx-auto flex h-64 w-full max-w-xs items-center justify-center overflow-hidden rounded-[2rem] bg-gradient-to-br from-blue-700 to-blue-500 shadow-xl shadow-blue-200">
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
