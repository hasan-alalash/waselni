import assert from "node:assert/strict";
import test from "node:test";
import { chunk, isExpoPushToken, PUSH_BATCH_SIZE } from "../app/lib/push.js";
import {
  allowsPush,
  NOTIFICATION_CATEGORIES,
  normalizeNotificationPrefs,
  notificationCategory,
} from "@waselni/shared/notificationPrefs";

test("push: accepts only Expo push tokens", () => {
  assert.ok(isExpoPushToken("ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]"));
  assert.ok(isExpoPushToken("ExpoPushToken[abc_DEF-123456]"));
  assert.ok(!isExpoPushToken(""));
  assert.ok(!isExpoPushToken("ExponentPushToken[]"));
  assert.ok(!isExpoPushToken("fcm:abcdef"));
  assert.ok(!isExpoPushToken("ExponentPushToken[a b c d e f g h]"));
  assert.ok(!isExpoPushToken(`ExponentPushToken[${"a".repeat(300)}]`));
  assert.ok(!isExpoPushToken({ token: "x" }));
});

test("push: batches of 100 messages", () => {
  assert.equal(PUSH_BATCH_SIZE, 100);
  const batches = chunk(
    Array.from({ length: 250 }, (_, i) => i),
    100,
  );
  assert.deepEqual(
    batches.map((batch) => batch.length),
    [100, 100, 50],
  );
  assert.deepEqual(chunk([], 100), []);
});

test("notification prefs: missing means enabled", () => {
  assert.deepEqual(normalizeNotificationPrefs(undefined), {
    messages: true,
    bookings: true,
    alerts: true,
    announcements: true,
  });
  assert.deepEqual(normalizeNotificationPrefs({ messages: false, junk: false }), {
    messages: false,
    bookings: true,
    alerts: true,
    announcements: true,
  });
  assert.equal(Object.keys(NOTIFICATION_CATEGORIES).length, 4);
});

test("notification prefs: map types to categories", () => {
  const off = normalizeNotificationPrefs({
    messages: false,
    bookings: false,
    alerts: false,
    announcements: false,
  });
  assert.equal(notificationCategory("new-message"), "messages");
  assert.equal(notificationCategory("ride-cancelled"), "bookings");
  assert.equal(notificationCategory("favorite-driver"), "alerts");
  assert.ok(!allowsPush(off, "new-message"));
  assert.ok(!allowsPush(off, "announcement"));
  // الطوارئ والتوثيق لا يمكن إيقافهما.
  assert.ok(allowsPush(off, "sos"));
  assert.ok(allowsPush(off, "driver-verification"));
  assert.ok(allowsPush(normalizeNotificationPrefs({}), "booking-status"));
});
