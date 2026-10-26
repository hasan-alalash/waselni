// إعدادات يقرؤها التطبيق عند كل فتح. أقل نسخة مدعومة تُرفع عندما يتغير
// الـ API بشكل لا تفهمه النسخ القديمة، فيُطلب من مستخدميها التحديث.
export async function GET() {
  const packageName = process.env.ANDROID_PACKAGE_NAME || "com.waselni.app";

  return Response.json(
    {
      minVersion: process.env.MOBILE_MIN_VERSION || "1.0.0",
      latestVersion: process.env.MOBILE_LATEST_VERSION || "1.0.0",
      storeUrl: `https://play.google.com/store/apps/details?id=${packageName}`,
      supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "",
      features: {
        emailVerificationRequired:
          process.env.NEXT_PUBLIC_REQUIRE_EMAIL_VERIFICATION === "true",
        mapProvider: process.env.NEXT_PUBLIC_MAP_PROVIDER || "osm",
      },
    },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
