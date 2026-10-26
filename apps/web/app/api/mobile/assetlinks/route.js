// يُخدَّم على /.well-known/assetlinks.json (rewrite في next.config): يربط روابط
// الموقع (رحلة، تتبع) بتطبيق الأندرويد فتُفتح فيه مباشرة. البصمة SHA-256
// لمفتاح توقيع التطبيق تُؤخذ من Play Console بعد أول رفع.
export async function GET() {
  const packageName = process.env.ANDROID_PACKAGE_NAME;
  const fingerprints = (process.env.ANDROID_CERT_SHA256 || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (!packageName || fingerprints.length === 0) {
    return Response.json([]);
  }

  return Response.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: packageName,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ],
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
