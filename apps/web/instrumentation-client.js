import * as Sentry from "@sentry/nextjs";
import posthog from "posthog-js";

// يعمل في المتصفح قبل أن تصبح الصفحة تفاعلية. كل خدمة تعمل فقط عند ضبط مفتاحها.

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  sendDefaultPii: false,
  // تسجيل الجلسات (Replay) غير مفعّل عمداً: الصفحات فيها محادثات ومواقع.
});

const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;

if (posthogKey) {
  posthog.init(posthogKey, {
    // يمر عبر نطاقنا (/ingest في next.config) فلا تحجبه أدوات منع الإعلانات
    // ولا يحتاج استثناءً في سياسة CSP.
    api_host: "/ingest",
    ui_host: process.env.NEXT_PUBLIC_POSTHOG_UI_HOST || "https://eu.posthog.com",
    defaults: "2025-05-24",
    // ملف شخص فقط لمن سجّل الدخول، وبمعرّفه لا ببريده.
    person_profiles: "identified_only",
    disable_session_recording: true,
    // لا تُلتقط قيم الحقول، ولا نصوص العناصر التي قد تحمل بيانات شخصية.
    mask_all_text: true,
    mask_all_element_attributes: true,
    respect_dnt: true,
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
