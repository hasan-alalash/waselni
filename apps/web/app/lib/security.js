import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { apiError } from "./apiError.js";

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
  message: { windowMs: 60 * 1000, max: 30 },
  alert: { windowMs: 60 * 60 * 1000, max: 30 },
  favorite: { windowMs: 60 * 1000, max: 60 },
  question: { windowMs: 60 * 60 * 1000, max: 20 },
  share: { windowMs: 60 * 60 * 1000, max: 20 },
  // زر الطوارئ لا يُقيَّد بشدة: ضغطه مرتين في ذعر يجب ألا يُرفض.
  sos: { windowMs: 10 * 60 * 1000, max: 10 },
  // رابط التتبع العام يُستطلع كل بضع ثوانٍ من متصفح العائلة دون حساب.
  track: { windowMs: 60 * 1000, max: 60 },
  "phone-code-account": { windowMs: 60 * 60 * 1000, max: 5 },
  support: { windowMs: 60 * 60 * 1000, max: 5 },
  "account-delete": { windowMs: 60 * 60 * 1000, max: 5 },
  // الجوال: شبكات الاتصالات تضع آلاف المشتركين خلف عنوان IP واحد (CGNAT)،
  // فحد الـ IP أعلى، والحد لكل حساب ("login-account") يبقى كما هو.
  "mobile-login": { windowMs: 15 * 60 * 1000, max: 100 },
  "mobile-register": { windowMs: 60 * 60 * 1000, max: 50 },
  "mobile-refresh": { windowMs: 15 * 60 * 1000, max: 600 },
  device: { windowMs: 60 * 60 * 1000, max: 30 },
  // تعديلات المستخدم العامة (قبول حجز، تعديل ملف، تقييم، حظر...): حد واسع يمنع الإغراق فقط.
  write: { windowMs: 60 * 1000, max: 60 },
  // يُطلب عند فتح محادثة أو تتبع، وعند تجديد التوكن كل ساعة.
  realtime: { windowMs: 15 * 60 * 1000, max: 120 },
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

function tooManyRequests(retryAfterMs) {
  return Response.json(
    { message: "محاولات كثيرة. حاول مرة أخرى لاحقاً.", code: "RATE_LIMITED" },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))),
      },
    },
  );
}

// العدّاد داخل ذاكرة هذه النسخة من الخادم: يكفي لخادم واحد وللتطوير.
function memoryHit(key, limit) {
  const now = Date.now();
  sweepExpiredBuckets(now);
  const current = buckets.get(key);

  if (!current || now >= current.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + limit.windowMs });
    return { count: 1, retryAfterMs: limit.windowMs };
  }

  current.count += 1;
  return { count: current.count, retryAfterMs: current.resetAt - now };
}

const REDIS_TIMEOUT_MS = 1500;
let redisFailureLoggedAt = 0;

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

// عدّاد مشترك بين كل نسخ الخادم عبر Upstash Redis (REST): نافذة ثابتة تبدأ
// مع أول طلب. PEXPIRE NX لا يمدّد النافذة مع كل طلب لاحق.
async function redisHit(config, key, limit) {
  const response = await fetch(`${config.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      ["INCR", `rl:${key}`],
      ["PEXPIRE", `rl:${key}`, String(limit.windowMs), "NX"],
      ["PTTL", `rl:${key}`],
    ]),
    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Upstash HTTP ${response.status}`);
  }

  const [incr, , ttl] = await response.json();

  if (incr?.error || !Number.isFinite(incr?.result)) {
    throw new Error(`Upstash: ${incr?.error || "رد غير متوقع"}`);
  }

  return {
    count: incr.result,
    retryAfterMs: ttl?.result > 0 ? ttl.result : limit.windowMs,
  };
}

function readCookie(request, name) {
  const header = request.headers.get("cookie") || "";

  for (const part of header.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }

  return "";
}

// معرّف المستخدم من توكن موقّع (Bearer أو ملف الارتباط) دون قراءة قاعدة
// البيانات. التوقيع يمنع اختلاق هويات وهمية للتهرب من الحدود.
export function getSignedUserId(request) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : readCookie(request, "token");

  if (!token || !process.env.JWT_SECRET) {
    return null;
  }

  try {
    const { id } = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    return /^[a-f\d]{24}$/i.test(String(id)) ? String(id) : null;
  } catch {
    return null;
  }
}

// identity (بريد أو معرّف مستخدم) يجعل الحد خاصاً بالحساب بدل الجهاز.
// دونه يُحسب الحد لحساب المستخدم المسجّل إن وُجد، ثم لعنوان IP: مستخدمو
// الجوال خلف IP مشترك لا يستهلك أحدهم حد الآخرين.
// عند تعطل Redis يُكمل الطلب بالعدّاد المحلي بدل رفض كل المستخدمين.
export async function enforceRateLimit(request, scope, identity) {
  const limit = limits[scope];

  if (!limit) {
    throw new Error(`Unknown rate-limit scope: ${scope}`);
  }

  const signedUserId = identity ? null : getSignedUserId(request);
  const key = identity
    ? `${scope}:id:${String(identity).toLowerCase()}`
    : signedUserId
      ? `${scope}:user:${signedUserId}`
      : `${scope}:ip:${getClientAddress(request)}`;
  const config = redisConfig();
  let hit;

  if (config) {
    try {
      hit = await redisHit(config, key, limit);
    } catch (error) {
      if (Date.now() - redisFailureLoggedAt > 60 * 1000) {
        redisFailureLoggedAt = Date.now();
        console.error("[rate-limit] تعذر الوصول إلى Redis:", error.message);
      }
    }
  }

  hit ||= memoryHit(key, limit);

  return hit.count > limit.max ? tooManyRequests(hit.retryAfterMs) : null;
}

function hasSessionCookie(request) {
  const cookie = request.headers.get("cookie") || "";
  return /(?:^|;\s*)(?:token|(?:__Secure-)?(?:authjs|next-auth)\.session-token)=/.test(
    cookie,
  );
}

export function validateSameOrigin(request) {
  // طلبات تطبيق الجوال تحمل توكناً في رأس لا يضيفه المتصفح تلقائياً، فلا
  // يمكن لموقع آخر تزويرها (CSRF يستغل ملفات الارتباط فقط). صلاحية التوكن
  // نفسه تُفحص في getAuthenticatedSession.
  if (request.headers.get("authorization")?.startsWith("Bearer ")) {
    return null;
  }

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const expectedOrigin =
    process.env.APP_ORIGIN ||
    process.env.NEXTAUTH_URL ||
    new URL(request.url).origin;

  const source = origin || (referer ? new URL(referer).origin : null);

  if (source && source !== expectedOrigin) {
    return apiError("مصدر الطلب غير صالح", "INVALID_ORIGIN", 403);
  }

  // بلا Origin ولا Referer: يُرفض فقط إن حمل الطلب ملف جلسة. طلب بلا ملف
  // جلسة لا يمكن استغلاله (CSRF يعتمد على ملفات الارتباط)، ومنه طلبات تطبيق
  // الجوال كضيف (نسيت كلمة المرور، التحقق من البريد، الدعم) التي لا ترسل Origin.
  if (
    !source &&
    process.env.NODE_ENV === "production" &&
    hasSessionCookie(request)
  ) {
    return apiError("رأس حماية الطلب مفقود", "INVALID_ORIGIN", 403);
  }

  return null;
}

// request.formData() يقرأ الطلب كاملاً في الذاكرة قبل أي فحص للحجم، فيُرفض
// الطلب الكبير من رأس Content-Length قبل قراءته.
export function rejectOversizedBody(request, maxBytes) {
  const length = Number(request.headers.get("content-length"));

  if (!Number.isFinite(length) || length <= 0) {
    return apiError("حجم الطلب مطلوب", "LENGTH_REQUIRED", 411);
  }

  if (length > maxBytes) {
    return apiError("حجم الملف أكبر من المسموح", "PAYLOAD_TOO_LARGE", 413);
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
