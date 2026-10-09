import crypto from "node:crypto";
import Booking from "@/app/models/Booking";
import TrackingLink from "@/app/models/TrackingLink";

// بعد الوصول المتوقع (أو الانطلاق إن لم يُحدَّد) يبقى الرابط صالحاً هذه المدة.
const LINK_GRACE_MS = 6 * 60 * 60 * 1000;
const DEFAULT_RIDE_DURATION_MS = 6 * 60 * 60 * 1000;

export function hashTrackingToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function isTrackingTokenFormat(token) {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function trackingLinkExpiry(ride) {
  const end = ride.expectedArrival
    ? new Date(ride.expectedArrival).getTime()
    : new Date(ride.date).getTime() + DEFAULT_RIDE_DURATION_MS;

  return new Date(end + LINK_GRACE_MS);
}

// السائق أو الراكب المقبول فقط يشارك الرحلة أو يضغط زر الطوارئ فيها.
export async function getRideParticipantRole(ride, userId) {
  const driverId = (ride.driver?._id || ride.driver).toString();

  if (driverId === userId) {
    return "driver";
  }

  const accepted = await Booking.exists({
    ride: ride._id,
    passenger: userId,
    status: { $in: ["accepted", "completed"] },
  });

  return accepted ? "passenger" : null;
}

// ينشئ رابطاً جديداً ويعيد الرمز الأصلي مرة واحدة؛ لا يمكن استرجاعه لاحقاً.
export async function createTrackingLink(ride, userId) {
  const token = crypto.randomBytes(32).toString("base64url");

  await TrackingLink.create({
    ride: ride._id,
    user: userId,
    tokenHash: hashTrackingToken(token),
    expiresAt: trackingLinkExpiry(ride),
  });

  return token;
}

export function trackingUrl(token) {
  const origin = (
    process.env.APP_ORIGIN ||
    process.env.NEXTAUTH_URL ||
    ""
  ).replace(/\/$/, "");
  return `${origin}/track/${token}`;
}
