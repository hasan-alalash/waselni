import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import MobileSession from "../models/MobileSession.js";
import User from "../models/User.js";

// يُستورد من اختبارات التكامل مباشرة، لذلك بمسارات نسبية لا عبر @/.

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_MS = 60 * 24 * 60 * 60 * 1000;
// إن ضاع رد التجديد في شبكة ضعيفة يعيد التطبيق المحاولة بالتوكن السابق.
// نقبله خلال هذه المهلة فقط؛ بعدها يعني استخدامه أنه مسروق.
export const ROTATION_GRACE_MS = 30 * 1000;

export function hashRefreshToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function newRefreshToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function isRefreshTokenFormat(token) {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function signAccessToken(user, sessionId) {
  return jwt.sign(
    {
      id: user._id.toString(),
      v: user.tokenVersion || 0,
      sid: sessionId.toString(),
      typ: "access",
    },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL_SECONDS, algorithm: "HS256" },
  );
}

function tokenPair(user, session, refreshToken) {
  return {
    accessToken: signAccessToken(user, session._id),
    refreshToken,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    sessionId: session._id.toString(),
  };
}

// جلسة جديدة لجهاز بعد دخول ناجح.
export async function createMobileSession(user, client = {}) {
  const refreshToken = newRefreshToken();
  const session = await MobileSession.create({
    user: user._id,
    tokenHash: hashRefreshToken(refreshToken),
    tokenVersion: user.tokenVersion || 0,
    deviceName: client.deviceName || "",
    platform: client.platform || "other",
    appVersion: client.appVersion || "",
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  });

  return tokenPair(user, session, refreshToken);
}

export async function revokeMobileSessions(filter, reason) {
  await MobileSession.updateMany(
    { ...filter, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } },
  );
}

async function rotate(session, matchField, matchHash, user) {
  const refreshToken = newRefreshToken();
  const now = new Date();

  // ذرياً: تجديدان متزامنان بالتوكن نفسه لا يصدران زوجين.
  const updated = await MobileSession.findOneAndUpdate(
    { _id: session._id, revokedAt: null, [matchField]: matchHash },
    {
      $set: {
        previousTokenHash:
          matchField === "tokenHash" ? matchHash : session.previousTokenHash,
        tokenHash: hashRefreshToken(refreshToken),
        rotatedAt: now,
        lastUsedAt: now,
        expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
      },
    },
    { returnDocument: "after" },
  );

  return updated ? { tokens: tokenPair(user, updated, refreshToken) } : null;
}

/**
 * يجدد زوج التوكنات. يعيد { tokens } أو { error } حيث error رمز ثابت:
 * INVALID_REFRESH (غير موجود أو منتهٍ أو ملغى)، TOKEN_REUSED (توكن قديم بعد
 * مهلة السماح: تُلغى الجلسة)، ACCOUNT_UNAVAILABLE (حساب معلّق أو كلمة مرور تغيّرت).
 */
export async function refreshMobileSession(refreshToken) {
  if (!isRefreshTokenFormat(refreshToken)) {
    return { error: "INVALID_REFRESH" };
  }

  const hash = hashRefreshToken(refreshToken);
  const session = await MobileSession.findOne({
    $or: [{ tokenHash: hash }, { previousTokenHash: hash }],
  });

  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    return { error: "INVALID_REFRESH" };
  }

  const isCurrent = session.tokenHash === hash;

  if (
    !isCurrent &&
    Date.now() - (session.rotatedAt?.getTime() || 0) > ROTATION_GRACE_MS
  ) {
    await revokeMobileSessions({ _id: session._id }, "reuse");
    return { error: "TOKEN_REUSED" };
  }

  const user = await User.findById(session.user).select("status tokenVersion");

  if (!user || user.status === "suspended") {
    await revokeMobileSessions({ _id: session._id }, "user");
    return { error: "ACCOUNT_UNAVAILABLE" };
  }

  if ((user.tokenVersion || 0) !== session.tokenVersion) {
    await revokeMobileSessions({ _id: session._id }, "password");
    return { error: "ACCOUNT_UNAVAILABLE" };
  }

  const result = await rotate(
    session,
    isCurrent ? "tokenHash" : "previousTokenHash",
    hash,
    user,
  );

  // خسر سباقاً مع تجديد متزامن: التوكن صار «السابق»، فيُعاد بمسار المهلة.
  return result || refreshMobileSession(refreshToken);
}

// تسجيل خروج جهاز بتوكن التجديد الخاص به.
export async function logoutMobileSession(refreshToken) {
  if (!isRefreshTokenFormat(refreshToken)) return;

  const hash = hashRefreshToken(refreshToken);
  await revokeMobileSessions(
    { $or: [{ tokenHash: hash }, { previousTokenHash: hash }] },
    "logout",
  );
}

// يتحقق من توكن الوصول ومن أن جلسته لم تُلغَ. يعيد { userId, sessionId } أو null.
export async function verifyAccessToken(token) {
  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    return null;
  }

  const userId = decoded?.id?.toString() || "";
  const sessionId = decoded?.sid?.toString() || "";

  if (
    decoded?.typ !== "access" ||
    !/^[a-f\d]{24}$/i.test(userId) ||
    !/^[a-f\d]{24}$/i.test(sessionId)
  ) {
    return null;
  }

  const [user, session] = await Promise.all([
    User.findById(userId).select("status tokenVersion").lean(),
    MobileSession.exists({ _id: sessionId, user: userId, revokedAt: null }),
  ]);

  if (
    !user ||
    !session ||
    user.status === "suspended" ||
    (user.tokenVersion || 0) !== (decoded.v || 0)
  ) {
    return null;
  }

  return { userId, sessionId };
}
