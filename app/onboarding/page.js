"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/app/components/Icon";

// الصور من Unsplash (تفاصيل المصوّرين في README).
const slides = [
  {
    image: "/onboarding/road.jpg",
    alt: "طريق سفر طويل عند الغروب",
    eyebrow: "أهلاً بك في وصلني",
    title: "رحلتك تبدأ من هنا",
    body: "ابحث عن رحلة بين المدن أو انشر رحلتك، وشارك الطريق بدل أن تقطعه وحدك.",
    points: [
      ["search", "ابحث باسم المدينة أو المحطة"],
      ["calendar", "اختر الموعد الذي يناسبك"],
    ],
  },
  {
    image: "/onboarding/together.jpg",
    alt: "سائق وراكب داخل سيارة على طريق تحيطه الأشجار",
    eyebrow: "شارك الطريق",
    title: "مقعد فارغ؟ شاركه ووفّر",
    body: "السائق يخفّف تكلفة الوقود، والراكب يسافر بسعر أقل وبرفقة أفضل.",
    points: [
      ["seat", "احجز مقعدك بضغطة واحدة"],
      ["cash", "السعر واضح قبل الحجز"],
    ],
  },
  {
    image: "/onboarding/highway.jpg",
    alt: "سيارات على طريق سريع بين التلال",
    eyebrow: "سافر مطمئناً",
    title: "ثقة قبل الانطلاق وأثناء الطريق",
    body: "سائقون موثّقون، تقييمات حقيقية، محادثة داخل التطبيق، وتتبّع مباشر لموقع السائق.",
    points: [
      ["shield", "توثيق رخصة السائق"],
      ["locate", "تتبّع الرحلة على الخريطة"],
    ],
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const current = slides[step];
  const isLast = step === slides.length - 1;

  function finish(destination) {
    window.localStorage.setItem("waselni-onboarding-complete", "1");
    router.replace(destination);
  }

  return (
    <main className="onboarding">
      <div className="onboarding-photo">
        {slides.map((slide, index) => (
          <Image
            key={slide.image}
            src={slide.image}
            alt={index === step ? slide.alt : ""}
            fill
            priority={index === 0}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className={`object-cover transition-opacity duration-500 ${
              index === step ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}
        <div className="onboarding-shade" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-5">
          <span className="flex items-center gap-2 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
              <Icon name="route" size={20} />
            </span>
            <span className="text-xl font-extrabold">وصلني</span>
          </span>
          {!isLast && (
            <button
              type="button"
              onClick={() => finish("/")}
              className="rounded-full bg-white/20 px-4 py-1.5 text-sm font-bold text-white backdrop-blur"
            >
              تخطي
            </button>
          )}
        </div>
      </div>

      <section className="onboarding-sheet">
        <div className="mx-auto flex h-full w-full max-w-md flex-col">
          <div aria-live="polite">
            <p className="eyebrow">{current.eyebrow}</p>
            <h1 className="mt-1 text-2xl font-extrabold leading-snug sm:text-3xl">
              {current.title}
            </h1>
            <p className="mt-3 leading-7 text-muted">{current.body}</p>

            <ul className="mt-4 grid gap-2">
              {current.points.map(([icon, text]) => (
                <li
                  key={text}
                  className="flex items-center gap-3 text-sm font-bold"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <Icon name={icon} size={18} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-auto pt-6">
            <div className="mb-5 flex justify-center gap-2">
              {slides.map((slide, index) => (
                <button
                  key={slide.image}
                  type="button"
                  onClick={() => setStep(index)}
                  aria-label={`الشاشة ${index + 1} من ${slides.length}`}
                  aria-current={index === step ? "step" : undefined}
                  className={`h-2 rounded-full transition-all ${
                    index === step ? "w-8 bg-brand" : "w-2 bg-blue-200"
                  }`}
                />
              ))}
            </div>

            {isLast ? (
              <div className="grid gap-2">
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
                <button
                  type="button"
                  onClick={() => finish("/")}
                  className="btn btn-ghost btn-block"
                >
                  تصفّح الرحلات أولاً
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                {step > 0 && (
                  <button
                    type="button"
                    onClick={() => setStep((value) => value - 1)}
                    className="btn btn-secondary btn-lg"
                  >
                    السابق
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStep((value) => value + 1)}
                  className="btn btn-primary btn-lg flex-1"
                >
                  التالي
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
