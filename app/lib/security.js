import crypto from "node:crypto";

const buckets = new Map();

const limits = {
  login: { windowMs: 15 * 60 * 1000, max: 10 },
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

function getClientKey(request, scope) {
  const forwarded = request.headers.get("x-forwarded-for");
  const address = forwarded?.split(",")[0]?.trim() || "unknown";
  return `${scope}:${address}`;
}

export function enforceRateLimit(request, scope) {
  const limit = limits[scope];

  if (!limit) {
    throw new Error(`Unknown rate-limit scope: ${scope}`);
  }

  const key = getClientKey(request, scope);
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
