import assert from "node:assert/strict";
import test from "node:test";
import { ApiError, createApiClient } from "../src/lib/apiClient.js";

function memoryStore(initial = null) {
  let token = initial;
  return {
    getRefreshToken: async () => token,
    setRefreshToken: async (value) => {
      token = value;
    },
    clear: async () => {
      token = null;
    },
    peek: () => token,
  };
}

const json = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

// خادم وهمي: handlers[path](init) يعيد الرد ويسجل كل طلب.
function fakeServer(handlers) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const path = url.replace("https://api.test", "");
    calls.push({ path, init, body: init.body ? JSON.parse(init.body) : undefined });
    const handler = handlers[path];
    if (!handler) throw new Error(`no handler for ${path}`);
    return handler(init, calls);
  };
  return { calls, fetchImpl };
}

let clock = 1_000_000;
const now = () => clock;

test("attaches the access token and returns JSON", async () => {
  const server = fakeServer({
    "/api/profile": (init) => json(200, { auth: init.headers.Authorization }),
  });
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokenStore: memoryStore(),
    fetchImpl: server.fetchImpl,
    now,
  });
  await client.startSession({ accessToken: "A1", refreshToken: "R1", expiresIn: 900 });

  assert.deepEqual(await client.get("/api/profile"), { auth: "Bearer A1" });
});

test("concurrent requests share a single refresh", async () => {
  let refreshes = 0;
  const store = memoryStore("R1");
  const server = fakeServer({
    "/api/mobile/refresh": async (init) => {
      refreshes += 1;
      assert.equal(JSON.parse(init.body).refreshToken, "R1");
      await new Promise((resolve) => setTimeout(resolve, 10));
      return json(200, { accessToken: "A2", refreshToken: "R2", expiresIn: 900, sessionId: "s" });
    },
    "/api/rides/my-rides": (init) => json(200, { auth: init.headers.Authorization }),
  });
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokenStore: store,
    fetchImpl: server.fetchImpl,
    now,
  });

  const results = await Promise.all([
    client.get("/api/rides/my-rides"),
    client.get("/api/rides/my-rides"),
    client.get("/api/rides/my-rides"),
  ]);

  assert.equal(refreshes, 1);
  assert.ok(results.every((result) => result.auth === "Bearer A2"));
  assert.equal(store.peek(), "R2", "the rotated refresh token is saved");
});

test("refreshes ahead of expiry instead of sending a dying token", async () => {
  const server = fakeServer({
    "/api/mobile/refresh": () =>
      json(200, { accessToken: "A2", refreshToken: "R2", expiresIn: 900 }),
    "/api/notifications": (init) => json(200, { auth: init.headers.Authorization }),
  });
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokenStore: memoryStore(),
    fetchImpl: server.fetchImpl,
    now,
  });
  await client.startSession({ accessToken: "A1", refreshToken: "R1", expiresIn: 900 });

  clock += 850 * 1000; // أقل من دقيقة متبقية
  assert.deepEqual(await client.get("/api/notifications"), { auth: "Bearer A2" });
});

test("a 401 refreshes once and retries once", async () => {
  let attempts = 0;
  const server = fakeServer({
    "/api/mobile/refresh": () =>
      json(200, { accessToken: "A2", refreshToken: "R2", expiresIn: 900 }),
    "/api/bookings": (init) => {
      attempts += 1;
      return init.headers.Authorization === "Bearer A2"
        ? json(200, { bookings: [] })
        : json(401, { message: "x", code: "UNAUTHENTICATED" });
    },
  });
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokenStore: memoryStore(),
    fetchImpl: server.fetchImpl,
    now,
  });
  await client.startSession({ accessToken: "A1", refreshToken: "R1", expiresIn: 900 });

  assert.deepEqual(await client.get("/api/bookings"), { bookings: [] });
  assert.equal(attempts, 2);
});

test("a rejected refresh token ends the session", async () => {
  const ended = [];
  const store = memoryStore("OLD");
  const server = fakeServer({
    "/api/mobile/refresh": () =>
      json(401, { message: "انتهت", code: "TOKEN_REUSED" }),
  });
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokenStore: store,
    fetchImpl: server.fetchImpl,
    onSessionEnded: (code) => ended.push(code),
    now,
  });

  await assert.rejects(client.get("/api/profile"), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.code, "TOKEN_REUSED");
    return true;
  });
  assert.deepEqual(ended, ["TOKEN_REUSED"]);
  assert.equal(store.peek(), null);
});

test("network failures keep the session", async () => {
  const ended = [];
  const store = memoryStore("R1");
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokenStore: store,
    fetchImpl: async () => {
      throw new TypeError("Network request failed");
    },
    onSessionEnded: (code) => ended.push(code),
    now,
  });

  await assert.rejects(client.get("/api/profile"), { code: "NETWORK_ERROR", status: 0 });
  assert.deepEqual(ended, []);
  assert.equal(store.peek(), "R1");
});

test("API errors carry the server code and message", async () => {
  const server = fakeServer({
    "/api/bookings": () =>
      json(400, { message: "لم تعد هناك مقاعد كافية", code: "RIDE_FULL" }),
  });
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokenStore: memoryStore(),
    fetchImpl: server.fetchImpl,
    now,
  });
  await client.startSession({ accessToken: "A1", refreshToken: "R1", expiresIn: 900 });

  await assert.rejects(client.post("/api/bookings", { rideId: "x", seats: 1 }), {
    status: 400,
    code: "RIDE_FULL",
    message: "لم تعد هناك مقاعد كافية",
  });
  assert.equal(server.calls[0].init.headers["Content-Type"], "application/json");
});

test("public requests send no token and sign-out clears the device", async () => {
  const store = memoryStore();
  const server = fakeServer({
    "/api/mobile/config": (init) => json(200, { auth: init.headers.Authorization ?? null }),
    "/api/mobile/logout": () => json(200, { message: "ok" }),
  });
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokenStore: store,
    fetchImpl: server.fetchImpl,
    now,
  });
  await client.startSession({ accessToken: "A1", refreshToken: "R1", expiresIn: 900 });

  assert.deepEqual(await client.get("/api/mobile/config", { auth: false }), { auth: null });
  await client.signOut();
  assert.equal(store.peek(), null);
  assert.equal(await client.hasSession(), false);
  assert.deepEqual(server.calls.at(-1).body, { refreshToken: "R1" });
});

test("FormData requests go through formFetchImpl, JSON requests through fetchImpl", async () => {
  const calls = [];
  const response = () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
  const api = createApiClient({
    baseUrl: "https://x.test",
    tokenStore: {
      getRefreshToken: async () => "r",
      setRefreshToken: async () => {},
      clear: async () => {},
    },
    fetchImpl: async (url) => {
      calls.push(["json", url]);
      if (url.endsWith("/api/mobile/refresh")) {
        return { ok: true, status: 200, json: async () => ({ accessToken: "a", refreshToken: "r2", expiresIn: 900 }) };
      }
      return response();
    },
    formFetchImpl: async (url, init) => {
      calls.push(["form", url, init.headers.Authorization, init.headers["Content-Type"]]);
      return response();
    },
  });

  await api.post("/api/profile/image", new FormData());
  await api.get("/api/profile");

  const form = calls.find((call) => call[0] === "form");
  assert.equal(form[1], "https://x.test/api/profile/image");
  assert.equal(form[2], "Bearer a");
  // الحد الفاصل يضعه النظام؛ لا Content-Type يدوي.
  assert.equal(form[3], undefined);
  assert.ok(calls.some((call) => call[0] === "json" && call[1].endsWith("/api/profile")));
});
