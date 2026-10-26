import * as Sentry from "@sentry/nextjs";

// بدون SENTRY_DSN لا يُرسل شيء (التطوير والاختبارات).
Sentry.init({
  dsn: process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  // لا تُرسل ملفات الارتباط وعناوين IP وبيانات المستخدم مع تقارير الأخطاء.
  sendDefaultPii: false,
});
