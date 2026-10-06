import crypto from "node:crypto";

const buckets = new Map();

const limits = {
  login: { windowMs: 15 * 60 * 1000, max: 10 },
  register: { windowMs: 60 * 60 * 1000, max: 10 },
  password: { windowMs: 15 * 60 * 1000, max: 10 },
  report: { windowMs: 60 * 60 * 1000, max: 10 },
  // حدود لكل حساب، بجانب حدود كل جهاز: تغيير عنوان IP لا يمنح محاولات جديدة
  // على نفس الحساب.
  "login-account": { windowMs: 15 * 60 * 1000, max: 10 },
  "code-account": { windowMs: 60 * 60 * 1000, max: 10 },
  "email-account": { windowMs: 60 * 60 * 1000, max: 5 },
  booking: { windowMs: 60 * 1000, max: 20 },
  upload: { windowMs: 10 * 60 * 1000, max: 10 },
  admin: { windowMs: 60 * 1000, max: 60 },
  ride: { windowMs: 60 * 60 * 1000, max: 20 },
  email: { windowMs: 15 * 60 * 1000, max: 5 },
  // السائق يرسل موقعه كل بضع ثوانٍ أثناء الرحلة.
  location: { windowMs: 60 * 1000, max: 40 },
};

const SWEEP_INTERVAL_MS = 60 * 1000;
let lastSweepAt = 0;

function sweepExpiredBuckets(now) {
  if (now - lastSweepAt < SWEEP_INTERVAL_MS) {
    return;
  }

  lastSweepAt = now;

  for (const [key, bucket] of buckets) {
    if (now >= bucket.resetAt) {
      buckets.delete(key);
    }
  }
}

export function assertProductionSecurityConfiguration() {
  if (process.env.NODE_ENV !== "production") {
    return;
  }

  const requiredSecrets = ["JWT_SECRET", "NEXTAUTH_SECRET"];
  const hasWeakSecret = requiredSecrets.some((name) => {
    const value = process.env[name] || "";
    return (
      value.length < 32 ||
      value.includes("replace-with") ||
      value.includes("mysecret")
    );
  });

  if (hasWeakSecret) {
    throw new Error(
      "JWT_SECRET and NEXTAUTH_SECRET must be unique random values of at least 32 characters in production",
    );
  }

  if (!process.env.APP_ORIGIN || !process.env.MONGO_URI) {
    throw new Error("APP_ORIGIN and MONGO_URI are required in production");
  }
}

// أول قيمة في X-Forwarded-For يكتبها العميل نفسه، فتغييرها مع كل طلب كان
// يتجاوز كل الحدود. آخر قيمة يضيفها البروكسي الذي أمام الخادم فلا تُزوَّر.
// إن كانت المنصة تضع عنوان العميل في رأس موثوق (مثل cf-connecting-ip خلف
// Cloudflare) فاضبط اسمه في CLIENT_IP_HEADER.
export function getClientAddress(request) {
  const trustedHeader = process.env.CLIENT_IP_HEADER;

  if (trustedHeader) {
    const value = request.headers.get(trustedHeader)?.trim();
    if (value) return value;
  }

  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",").at(-1)?.trim() || "unknown";
}

// identity (بريد أو معرّف مستخدم) يجعل الحد خاصاً بالحساب بدل الجهاز.
export function enforceRateLimit(request, scope, identity) {
  const limit = limits[scope];

  if (!limit) {
    throw new Error(`Unknown rate-limit scope: ${scope}`);
  }

  const key = identity
    ? `${scope}:id:${String(identity).toLowerCase()}`
    : `${scope}:ip:${getClientAddress(request)}`;
  const now = Date.now();
  sweepExpiredBuckets(now);
  const current = buckets.get(key);

  if (!current || now >= current.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + limit.windowMs });
    return null;
  }

  if (current.count >= limit.max) {
    return Response.json(
      { message: "محاولات كثيرة. حاول مرة أخرى لاحقاً." },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil((current.resetAt - now) / 1000)),
        },
      },
    );
  }

  current.count += 1;
  return null;
}

export function validateSameOrigin(request) {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const expectedOrigin =
    process.env.APP_ORIGIN ||
    process.env.NEXTAUTH_URL ||
    new URL(request.url).origin;

  const source = origin || (referer ? new URL(referer).origin : null);

  if (source && source !== expectedOrigin) {
    return Response.json({ message: "مصدر الطلب غير صالح" }, { status: 403 });
  }

  if (!source && process.env.NODE_ENV === "production") {
    return Response.json({ message: "رأس حماية الطلب مفقود" }, { status: 403 });
  }

  return null;
}

// request.formData() يقرأ الطلب كاملاً في الذاكرة قبل أي فحص للحجم، فيُرفض
// الطلب الكبير من رأس Content-Length قبل قراءته.
export function rejectOversizedBody(request, maxBytes) {
  const length = Number(request.headers.get("content-length"));

  if (!Number.isFinite(length) || length <= 0) {
    return Response.json({ message: "حجم الطلب مطلوب" }, { status: 411 });
  }

  if (length > maxBytes) {
    return Response.json(
      { message: "حجم الملف أكبر من المسموح" },
      { status: 413 },
    );
  }

  return null;
}

export function getRequestId(request) {
  return request.headers.get("x-request-id") || crypto.randomUUID();
}

export function hasValidImageSignature(buffer, contentType) {
  if (contentType === "image/jpeg") {
    return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8;
  }

  if (contentType === "image/png") {
    return (
      buffer.length >= 8 &&
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    );
  }

  if (contentType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    );
  }

  if (contentType === "image/gif") {
    const header = buffer.toString("ascii", 0, 6);
    return header === "GIF87a" || header === "GIF89a";
  }

  return false;
}
