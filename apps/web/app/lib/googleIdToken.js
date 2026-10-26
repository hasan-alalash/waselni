import { createRemoteJWKSet, jwtVerify } from "jose";

// مفاتيح Google العامة؛ jose يخزنها مؤقتاً ويحدّثها عند تغيّرها.
const googleKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

// معرّفات عملاء OAuth المقبولة: عميل الويب وعملاء تطبيق الجوال.
function allowedAudiences() {
  return [
    process.env.AUTH_GOOGLE_ID,
    ...(process.env.GOOGLE_MOBILE_CLIENT_IDS || "").split(","),
  ]
    .map((value) => value?.trim())
    .filter(Boolean);
}

/**
 * يتحقق من idToken الذي أعطته Google لتطبيق الجوال. يعيد { email, name, image }
 * أو null إن كان التوقيع أو الجمهور أو الصلاحية غير صحيح أو البريد غير مؤكد.
 */
export async function verifyGoogleIdToken(idToken) {
  const audience = allowedAudiences();

  if (typeof idToken !== "string" || !idToken || audience.length === 0) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(idToken, googleKeys, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience,
    });

    if (payload.email_verified !== true || typeof payload.email !== "string") {
      return null;
    }

    return {
      email: payload.email.trim().toLowerCase(),
      name: typeof payload.name === "string" ? payload.name : "",
      image: typeof payload.picture === "string" ? payload.picture : "",
    };
  } catch {
    return null;
  }
}
