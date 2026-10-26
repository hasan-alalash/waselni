import assert from "node:assert/strict";
import test, { after, before } from "node:test";

const enabled = Boolean(process.env.TEST_DATABASE_URI);

let mongoose;
let User;
let Notification;
let DeviceToken;
let PushTicket;
let push;
let auth;

before(async () => {
  if (!enabled) return;
  process.env.JWT_SECRET ||= "integration-secret-0123456789abcdefghijklmnop";
  mongoose = (await import("mongoose")).default;
  User = (await import("../../app/models/User.js")).default;
  Notification = (await import("../../app/models/Notification.js")).default;
  DeviceToken = (await import("../../app/models/DeviceToken.js")).default;
  PushTicket = (await import("../../app/models/PushTicket.js")).default;
  push = await import("../../app/lib/push.js");
  auth = await import("../../app/lib/mobileAuth.js");
  await mongoose.connect(process.env.TEST_DATABASE_URI);
});

after(async () => {
  if (!enabled) return;
  await mongoose.disconnect();
});

let tokenCounter = 0;

async function makeDevice(prefs) {
  const user = await User.create({
    name: "اختبار الإشعارات",
    email: `push-${Date.now()}-${Math.random()}@test.io`,
    password: "not-a-real-hash",
    ...(prefs ? { notificationPrefs: prefs } : {}),
  });
  const tokens = await auth.createMobileSession(user, { platform: "android" });
  tokenCounter += 1;
  const device = await DeviceToken.create({
    user: user._id,
    session: tokens.sessionId,
    token: `ExponentPushToken[test${Date.now()}x${tokenCounter}]`,
    platform: "android",
  });
  return { user, tokens, device };
}

// Expo وهمي يسجل الطلبات ويرد حسب الدالة المعطاة.
function fakeExpo(respond) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, body });
    return { ok: true, json: async () => respond(url, body) };
  };
  return { calls, fetchImpl };
}

function okTickets(url, body) {
  return {
    data: body.map((_, index) => ({
      status: "ok",
      id: `ticket-${Date.now()}-${index}-${Math.random()}`,
    })),
  };
}

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60 * 1000);

test("notifications are saved once per recipient", { skip: !enabled }, async () => {
  const { user } = await makeDevice();
  const result = await push.recordNotifications(
    [user._id, user._id.toString(), "bad"],
    { type: "booking-status", message: "تم قبول حجزك" },
  );

  assert.deepEqual(result.recipientIds, [user._id.toString()]);
  assert.equal(await Notification.countDocuments({ recipient: user._id }), 1);
  assert.ok(result.notificationIds.get(user._id.toString()));

  const pushOnly = await push.recordNotifications(user._id, {
    type: "new-message",
    message: "x",
    inApp: false,
  });
  assert.equal(pushOnly.recipientIds.length, 1);
  assert.equal(await Notification.countDocuments({ recipient: user._id }), 1);
});

test("push reaches active devices and stores tickets", { skip: !enabled }, async () => {
  const { user, device } = await makeDevice();
  const expo = fakeExpo(okTickets);

  const sent = await push.deliverPush(
    [user._id],
    { type: "booking-status", message: "تم قبول حجزك" },
    { fetchImpl: expo.fetchImpl },
  );

  assert.equal(sent, 1);
  assert.equal(expo.calls.length, 1);
  assert.equal(expo.calls[0].url, push.EXPO_SEND_URL);
  const [message] = expo.calls[0].body;
  assert.equal(message.to, device.token);
  assert.equal(message.body, "تم قبول حجزك");
  assert.equal(message.data.type, "booking-status");
  assert.equal(await PushTicket.countDocuments({ token: device.token }), 1);
});

test("prefs turn push off but never for SOS", { skip: !enabled }, async () => {
  const { user } = await makeDevice({
    messages: false,
    bookings: false,
    alerts: false,
    announcements: false,
  });
  const expo = fakeExpo(okTickets);

  const muted = await push.deliverPush(
    [user._id],
    { type: "new-message", message: "x" },
    { fetchImpl: expo.fetchImpl },
  );
  assert.equal(muted, 0);
  assert.equal(expo.calls.length, 0);

  const sos = await push.deliverPush(
    [user._id],
    { type: "sos", message: "طوارئ" },
    { fetchImpl: expo.fetchImpl },
  );
  assert.equal(sos, 1);
});

test("logged-out devices get nothing and are removed", { skip: !enabled }, async () => {
  const { user, tokens, device } = await makeDevice();
  await auth.logoutMobileSession(tokens.refreshToken);
  const expo = fakeExpo(okTickets);

  const sent = await push.deliverPush(
    [user._id],
    { type: "booking-status", message: "x" },
    { fetchImpl: expo.fetchImpl },
  );

  assert.equal(sent, 0);
  assert.equal(expo.calls.length, 0);
  assert.equal(await DeviceToken.countDocuments({ _id: device._id }), 0);
});

test("DeviceNotRegistered in a ticket removes the token", { skip: !enabled }, async () => {
  const { user, device } = await makeDevice();
  const expo = fakeExpo(() => ({
    data: [
      {
        status: "error",
        message: "gone",
        details: { error: "DeviceNotRegistered" },
      },
    ],
  }));

  await push.deliverPush(
    [user._id],
    { type: "booking-status", message: "x" },
    { fetchImpl: expo.fetchImpl },
  );
  assert.equal(await DeviceToken.countDocuments({ _id: device._id }), 0);
});

test("late receipts remove uninstalled devices", { skip: !enabled }, async () => {
  const { user, device } = await makeDevice();
  await PushTicket.deleteMany({});
  const base = { token: device.token, user: user._id };
  await PushTicket.create([
    { ...base, ticketId: "late-ticket", createdAt: minutesAgo(20) },
    { ...base, ticketId: "pending-ticket", createdAt: minutesAgo(20) },
    { ...base, ticketId: "fresh-ticket" },
  ]);

  const receipts = fakeExpo((url, body) => {
    assert.equal(url, push.EXPO_RECEIPTS_URL);
    assert.deepEqual([...body.ids].sort(), ["late-ticket", "pending-ticket"]);
    return {
      data: {
        "late-ticket": {
          status: "error",
          details: { error: "DeviceNotRegistered" },
        },
      },
    };
  });

  assert.equal(await push.checkPushReceipts({ fetchImpl: receipts.fetchImpl }), 1);
  assert.equal(await DeviceToken.countDocuments({ _id: device._id }), 0);
  // الإيصال الذي لم يجهز بعد يبقى، والحديث لم يُفحص أصلاً.
  assert.deepEqual((await PushTicket.find().distinct("ticketId")).sort(), [
    "fresh-ticket",
    "pending-ticket",
  ]);
});

test("a network failure does not throw", { skip: !enabled }, async () => {
  const { user } = await makeDevice();
  const sent = await push.deliverPush(
    [user._id],
    { type: "booking-status", message: "x" },
    {
      fetchImpl: async () => {
        throw new Error("offline");
      },
    },
  );
  assert.equal(sent, 0);
});

test("sending is batched by 100", { skip: !enabled }, async () => {
  const users = [];
  for (let i = 0; i < 105; i += 1) {
    users.push((await makeDevice()).user._id);
  }
  const expo = fakeExpo(okTickets);

  const sent = await push.deliverPush(
    users,
    { type: "announcement", message: "إعلان" },
    { fetchImpl: expo.fetchImpl },
  );

  assert.equal(sent, 105);
  assert.deepEqual(
    expo.calls.map((call) => call.body.length),
    [100, 5],
  );
});
