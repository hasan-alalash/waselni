import assert from "node:assert/strict";
import test from "node:test";
import {
  channels,
  createRealtimeTokenRequest,
  isRealtimeEnabled,
  MAX_REALTIME_CHANNELS,
  parseRequestedChannels,
  publish,
} from "../app/lib/realtime.js";

const id = "64b7f0c2a1b2c3d4e5f60718";

test("realtime: only known channel shapes are accepted", () => {
  assert.deepEqual(
    parseRequestedChannels(
      `booking:${id},ride:${id}:location,booking:${id},user:${id},booking:x,ride:${id},,*`,
    ),
    [`booking:${id}`, `ride:${id}:location`],
  );
  assert.deepEqual(parseRequestedChannels(undefined), []);
  assert.deepEqual(parseRequestedChannels(["booking:1"]), []);

  const many = Array.from(
    { length: 20 },
    (_, i) => `booking:${id.slice(0, -2)}${String(i).padStart(2, "0")}`,
  ).join(",");
  assert.equal(parseRequestedChannels(many).length, MAX_REALTIME_CHANNELS);
});

test("realtime: channel names", () => {
  assert.equal(channels.user(id), `user:${id}`);
  assert.equal(channels.booking(id), `booking:${id}`);
  assert.equal(channels.rideLocation(id), `ride:${id}:location`);
});

test("realtime: disabled without a key, publish is a no-op", async () => {
  const previous = process.env.ABLY_API_KEY;
  delete process.env.ABLY_API_KEY;
  try {
    assert.equal(isRealtimeEnabled(), false);
    await publish(channels.user(id), "notification", {});
  } finally {
    if (previous !== undefined) process.env.ABLY_API_KEY = previous;
  }
});

test("realtime: token requests are subscribe-only and signed locally", async () => {
  const previous = process.env.ABLY_API_KEY;
  process.env.ABLY_API_KEY = "appid.keyid:secretsecretsecret";
  try {
    const tokenRequest = await createRealtimeTokenRequest(id, [
      channels.user(id),
      channels.booking(id),
    ]);
    assert.equal(tokenRequest.keyName, "appid.keyid");
    assert.equal(tokenRequest.clientId, id);
    assert.ok(tokenRequest.mac, "signed");
    assert.ok(!JSON.stringify(tokenRequest).includes("secretsecret"));
    assert.deepEqual(JSON.parse(tokenRequest.capability), {
      [`user:${id}`]: ["subscribe"],
      [`booking:${id}`]: ["subscribe"],
    });
  } finally {
    if (previous === undefined) delete process.env.ABLY_API_KEY;
    else process.env.ABLY_API_KEY = previous;
  }
});
