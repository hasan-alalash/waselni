import Ably from "ably";
import Booking from "../models/Booking.js";
import Ride from "../models/Ride.js";

// يُستورد من اختبارات التكامل مباشرة، لذلك بمسارات نسبية لا عبر @/.
// الاتصال الفوري عبر Ably اختياري: بدون ABLY_API_KEY لا يُنشر شيء وتعمل
// الواجهات بالاستطلاع الدوري كما كانت. قاعدة البيانات هي المصدر الموثوق؛
// القنوات تنبّه فقط إلى أن شيئاً تغيّر (عدا الموقع المباشر الذي يُرسل كاملاً).

export const REALTIME_TOKEN_TTL_MS = 60 * 60 * 1000;
// حد القنوات في توكن واحد؛ الصفحة الواحدة تحتاج قناة أو اثنتين.
export const MAX_REALTIME_CHANNELS = 10;

const idPattern = "[a-f\\d]{24}";
const bookingChannelPattern = new RegExp(`^booking:(${idPattern})$`, "i");
const rideLocationChannelPattern = new RegExp(
  `^ride:(${idPattern}):location$`,
  "i",
);

export const channels = {
  user: (id) => `user:${id}`,
  booking: (id) => `booking:${id}`,
  rideLocation: (id) => `ride:${id}:location`,
};

export function isRealtimeEnabled() {
  return Boolean(process.env.ABLY_API_KEY);
}

let restClient = null;

function rest() {
  restClient ||= new Ably.Rest({ key: process.env.ABLY_API_KEY });
  return restClient;
}

// لا يرمي: فشل النشر يعني فقط أن الطرف الآخر سيرى التغيير عند الاستطلاع.
export async function publish(channel, name, data = {}) {
  if (!isRealtimeEnabled()) return;

  try {
    await rest().channels.get(channel).publish(name, data);
  } catch (error) {
    console.error("[realtime] تعذر النشر:", error?.message || error);
  }
}

// يقرأ قائمة القنوات المطلوبة "a,b" ويزيل المكرر والمشوّه.
export function parseRequestedChannels(value) {
  if (typeof value !== "string" || !value) return [];

  return [
    ...new Set(
      value
        .split(",")
        .map((name) => name.trim())
        .filter(
          (name) =>
            bookingChannelPattern.test(name) ||
            rideLocationChannelPattern.test(name),
        ),
    ),
  ].slice(0, MAX_REALTIME_CHANNELS);
}

/**
 * القنوات التي يحق للمستخدم الاستماع إليها من بين المطلوبة، وقناته الشخصية دائماً.
 * - booking:<id>: الراكب والسائق في حجز تتاح فيه المحادثة.
 * - ride:<id>:location: السائق والركاب المقبولون، كما في GET الموقع.
 */
export async function allowedChannels(userId, requested) {
  const allowed = [channels.user(userId)];

  for (const name of requested) {
    const bookingId = name.match(bookingChannelPattern)?.[1];

    if (bookingId) {
      const booking = await Booking.findById(bookingId)
        .select("passenger ride status")
        .populate("ride", "driver")
        .lean();
      const isMember =
        booking?.ride &&
        (booking.passenger.toString() === userId ||
          booking.ride.driver.toString() === userId);

      if (isMember && ["accepted", "completed"].includes(booking.status)) {
        allowed.push(channels.booking(bookingId));
      }
      continue;
    }

    const rideId = name.match(rideLocationChannelPattern)?.[1];

    if (rideId) {
      const ride = await Ride.findById(rideId).select("driver").lean();
      if (!ride) continue;

      const permitted =
        ride.driver.toString() === userId ||
        (await Booking.exists({
          ride: rideId,
          passenger: userId,
          status: "accepted",
        }));

      if (permitted) allowed.push(channels.rideLocation(rideId));
    }
  }

  return allowed;
}

// طلب توكن موقّع محلياً بالمفتاح (بلا اتصال بـ Ably). الاستماع فقط: النشر
// من الخادم وحده، فلا يستطيع مستخدم إرسال رسالة مزيفة عبر القناة.
export async function createRealtimeTokenRequest(userId, allowed) {
  return rest().auth.createTokenRequest({
    clientId: userId,
    ttl: REALTIME_TOKEN_TTL_MS,
    capability: JSON.stringify(
      Object.fromEntries(allowed.map((name) => [name, ["subscribe"]])),
    ),
  });
}
