import { withSentryConfig } from "@sentry/nextjs/config";

const isDev = process.env.NODE_ENV !== "production";

// PostHog يمر عبر /ingest على نطاقنا (منطقة EU افتراضياً).
const posthogRegion = process.env.NEXT_PUBLIC_POSTHOG_REGION === "us" ? "us" : "eu";

// سياسة بدون nonce حتى تبقى الصفحات الثابتة قابلة للبناء المسبق؛ لذلك يُسمح
// بالـ inline scripts التي يولدها Next، وتُقيَّد بقية المصادر.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // بلاطات OpenStreetMap وصور حسابات Google/Apple تأتي من نطاقات متعددة.
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  // Sentry وPostHog يمران عبر نطاقنا (tunnel وrewrites) فيكفيهما 'self'.
  // نطاقات Ably للاتصال الفوري (الأساسي ably.net والاحتياطية ably-realtime.com).
  `connect-src 'self' https://nominatim.openstreetmap.org https://router.project-osrm.org https://api.stadiamaps.com https://*.ably.net wss://*.ably.net https://*.ably.io wss://*.ably.io https://*.ably-realtime.com wss://*.ably-realtime.com${isDev ? " ws: wss:" : ""}`,
  "form-action 'self' https://accounts.google.com https://appleid.apple.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "geolocation=(self), camera=(), microphone=(), payment=()",
  },
];

if (!isDev) {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  });
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // مطلوب لمسارات PostHog التي تنتهي بشرطة مائلة.
  skipTrailingSlashRedirect: true,
  // توثيق الـ API يُقرأ من القرص عند الطلب.
  outputFileTracingIncludes: {
    "/api/docs": ["./openapi.yaml"],
    "/admin/api-docs": ["./openapi.yaml"],
  },
  rewrites() {
    return {
      beforeFiles: [
        {
          source: "/ingest/static/:path*",
          destination: `https://${posthogRegion}-assets.i.posthog.com/static/:path*`,
        },
        {
          source: "/ingest/:path*",
          destination: `https://${posthogRegion}.i.posthog.com/:path*`,
        },
        // ربط روابط الموقع بتطبيق الأندرويد (Android App Links).
        {
          source: "/.well-known/assetlinks.json",
          destination: "/api/mobile/assetlinks",
        },
      ],
      // الصورة الموجودة في public/uploads تُخدَّم مباشرة؛ غيرها يُقرأ من R2.
      fallback: [
        { source: "/uploads/:name", destination: "/api/uploads/:name" },
      ],
    };
  },
  headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // يجب أن يصل كل تحديث للـ service worker فوراً، فلا يُخزَّن مؤقتاً.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

// رفع خرائط المصدر يحتاج SENTRY_AUTH_TOKEN وSENTRY_ORG وSENTRY_PROJECT؛ دونها
// يُبنى التطبيق عادياً وتبقى تقارير الأخطاء تعمل بأسطر مضغوطة.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  tunnelRoute: "/monitoring",
  telemetry: false,
});
