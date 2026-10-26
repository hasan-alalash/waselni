import crypto from "node:crypto";

export const EMAIL_CODE_TTL_MS = 15 * 60 * 1000;
export const EMAIL_CODE_MAX_ATTEMPTS = 5;
export const EMAIL_CODE_RESEND_COOLDOWN_MS = 60 * 1000;

export function generateEmailCode() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

// الرمز قصير، لذلك يُربط بالمستخدم والغرض ويُحمى بعدد محاولات محدود.
export function hashEmailCode(userId, purpose, code) {
  return crypto
    .createHmac("sha256", process.env.JWT_SECRET || "")
    .update(`${userId}:${purpose}:${code}`)
    .digest("hex");
}

export function isEmailCodeMatch(storedHash, userId, purpose, code) {
  if (!storedHash || typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return false;
  }

  const expected = Buffer.from(hashEmailCode(userId, purpose, code));
  const actual = Buffer.from(storedHash);

  return (
    expected.length === actual.length &&
    crypto.timingSafeEqual(expected, actual)
  );
}

// هل صدر الرمز الحالي قبل أقل من دقيقة؟ يمنع إغراق البريد بطلبات متتالية.
export function isWithinResendCooldown(expiresAt) {
  if (!expiresAt) {
    return false;
  }

  const issuedAt = new Date(expiresAt).getTime() - EMAIL_CODE_TTL_MS;
  return Date.now() - issuedAt < EMAIL_CODE_RESEND_COOLDOWN_MS;
}
