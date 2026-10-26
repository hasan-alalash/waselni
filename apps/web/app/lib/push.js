import DeviceToken from "../models/DeviceToken.js";
import MobileSession from "../models/MobileSession.js";
import Notification from "../models/Notification.js";
import PushTicket from "../models/PushTicket.js";
import User from "../models/User.js";
import {
  allowsPush,
  normalizeNotificationPrefs,
} from "@waselni/shared/notificationPrefs";

// يُستورد من اختبارات التكامل مباشرة، لذلك بمسارات نسبية لا عبر @/.
// المسارات تستخدم notify() من notify.js، لا هذا الملف مباشرة.

export const EXPO_SEND_URL = "https://exp.host/--/api/v2/push/send";
export const EXPO_RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";
// حدود Expo: 100 رسالة لكل طلب إرسال، و1000 إيصال لكل طلب فحص.
export const PUSH_BATCH_SIZE = 100;
export const RECEIPT_BATCH_SIZE = 1000;
// الإيصالات تجهز عادة خلال دقائق من الإرسال.
export const RECEIPT_DELAY_MS = 15 * 60 * 1000;

const idPattern = /^[a-f\d]{24}$/i;

export function isExpoPushToken(token) {
  return (
    typeof token === "string" &&
    token.length <= 200 &&
    /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,}\]$/.test(token)
  );
}

export function chunk(items, size) {
  const chunks = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

function uniqueIds(recipients) {
  const list = Array.isArray(recipients) ? recipients : [recipients];
  return [
    ...new Set(
      list
        .map((recipient) => recipient?.toString?.() || "")
        .filter((id) => idPattern.test(id)),
    ),
  ];
}

function expoHeaders() {
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  // اختياري: مع تفعيل «Enhanced Security» في Expo يُرفض الإرسال بدونه.
  if (process.env.EXPO_ACCESS_TOKEN) {
    headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  }
  return headers;
}

/**
 * يحفظ الإشعار داخل التطبيق لكل مستلم. يعيد { recipientIds, notificationIds }
 * حيث notificationIds خريطة من المستلم إلى معرّف إشعاره.
 * inApp: false يتخطى الحفظ (للـ Push فقط، مثل الرسائل المتتالية).
 */
export async function recordNotifications(
  recipients,
  { type, ride = null, message, inApp = true },
) {
  const recipientIds = uniqueIds(recipients);
  const notificationIds = new Map();

  if (recipientIds.length === 0 || !inApp) {
    return { recipientIds, notificationIds };
  }

  const created = await Notification.insertMany(
    recipientIds.map((recipient) => ({ recipient, ride, type, message })),
  );

  for (const notification of created) {
    notificationIds.set(
      notification.recipient.toString(),
      notification._id.toString(),
    );
  }

  return { recipientIds, notificationIds };
}

async function postJson(url, body, fetchImpl) {
  const response = await fetchImpl(url, {
    method: "POST",
    headers: expoHeaders(),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Expo push ${response.status}`);
  }

  return response.json();
}

// يحذف توكنات الأجهزة التي أبلغ Expo أن التطبيق لم يعد مثبتاً عليها.
async function dropUnregistered(tokens) {
  if (tokens.length > 0) {
    await DeviceToken.deleteMany({ token: { $in: tokens } });
  }
}

/**
 * يرسل Push إلى أجهزة المستلمين الذين تسمح تفضيلاتهم بهذا النوع.
 * لا يرمي أخطاء الشبكة: الإشعار داخل التطبيق محفوظ مسبقاً.
 * يعيد عدد الرسائل المقبولة من Expo.
 */
export async function deliverPush(
  recipientIds,
  { type, ride = null, message, title = "وصلني" },
  { notificationIds = new Map(), fetchImpl = fetch } = {},
) {
  const ids = uniqueIds(recipientIds);
  if (ids.length === 0) return 0;

  const users = await User.find({
    _id: { $in: ids },
    status: { $ne: "suspended" },
  })
    .select("notificationPrefs")
    .lean();
  const allowed = users
    .filter((user) =>
      allowsPush(normalizeNotificationPrefs(user.notificationPrefs), type),
    )
    .map((user) => user._id);

  if (allowed.length === 0) return 0;

  const devices = await DeviceToken.find({ user: { $in: allowed } })
    .select("user session token")
    .lean();
  if (devices.length === 0) return 0;

  // جهاز سجّل خروجه أو انتهت جلسته لا يستقبل إشعارات حساب لم يعد فيه.
  const activeSessions = new Set(
    (
      await MobileSession.find({
        _id: { $in: devices.map((device) => device.session) },
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      })
        .select("_id")
        .lean()
    ).map((session) => session._id.toString()),
  );
  const live = devices.filter((device) =>
    activeSessions.has(device.session.toString()),
  );
  const stale = devices.filter(
    (device) => !activeSessions.has(device.session.toString()),
  );
  if (stale.length > 0) {
    await DeviceToken.deleteMany({ _id: { $in: stale.map((d) => d._id) } });
  }

  const rideId = ride ? ride.toString() : null;
  // النص هو نص الإشعار نفسه، وهو لا يحتوي محتوى الرسائل الخاصة: قد يظهر
  // على شاشة هاتف مقفل.
  const messages = live.map((device) => ({
    to: device.token,
    title,
    body: message,
    sound: "default",
    priority: "high",
    channelId: "default",
    data: {
      type,
      rideId,
      notificationId: notificationIds.get(device.user.toString()) || null,
    },
  }));

  let accepted = 0;

  for (const batch of chunk(messages, PUSH_BATCH_SIZE)) {
    try {
      const { data: tickets = [] } = await postJson(
        EXPO_SEND_URL,
        batch,
        fetchImpl,
      );
      const unregistered = [];
      const saved = [];

      tickets.forEach((ticket, index) => {
        const token = batch[index]?.to;
        if (!token) return;
        if (ticket?.status === "ok" && ticket.id) {
          accepted += 1;
          const device = live.find((item) => item.token === token);
          saved.push({ ticketId: ticket.id, token, user: device?.user });
        } else if (ticket?.details?.error === "DeviceNotRegistered") {
          unregistered.push(token);
        }
      });

      await dropUnregistered(unregistered);
      if (saved.length > 0) {
        await PushTicket.insertMany(saved, { ordered: false }).catch(() => {});
      }
    } catch (error) {
      console.error("تعذر إرسال إشعارات Push", error);
    }
  }

  return accepted;
}

/**
 * يفحص إيصالات الإرسال التي مضى عليها وقت كافٍ ويحذف توكنات الأجهزة غير
 * المسجلة. يُستدعى بعد كل إرسال، فلا يحتاج مهمة مجدولة.
 */
export async function checkPushReceipts({ fetchImpl = fetch, now = new Date() } = {}) {
  const tickets = await PushTicket.find({
    createdAt: { $lte: new Date(now.getTime() - RECEIPT_DELAY_MS) },
  })
    .select("ticketId token")
    .limit(RECEIPT_BATCH_SIZE)
    .lean();

  if (tickets.length === 0) return 0;

  let receipts;
  try {
    ({ data: receipts = {} } = await postJson(
      EXPO_RECEIPTS_URL,
      { ids: tickets.map((ticket) => ticket.ticketId) },
      fetchImpl,
    ));
  } catch (error) {
    console.error("تعذر فحص إيصالات Push", error);
    return 0;
  }

  const unregistered = [];
  const done = [];

  for (const ticket of tickets) {
    const receipt = receipts[ticket.ticketId];
    // غياب الإيصال يعني أنه لم يجهز بعد؛ يُفحص في المرة القادمة.
    if (!receipt) continue;
    done.push(ticket._id);
    if (receipt.details?.error === "DeviceNotRegistered") {
      unregistered.push(ticket.token);
    }
  }

  await dropUnregistered(unregistered);
  if (done.length > 0) {
    await PushTicket.deleteMany({ _id: { $in: done } });
  }

  return done.length;
}
