import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import {
  enforceRateLimit,
  getSignedUserId,
  validateSameOrigin,
} from "../app/lib/security.js";
import { compareVersions, normalizeClientInfo } from "@waselni/shared/validation";

const SECRET = "phase6-test-secret-0123456789abcdefghijklmnop";
const userA = "64b7f0c2a1b2c3d4e5f60718";
const userB = "64b7f0c2a1b2c3d4e5f60719";

function withSecret(fn) {
  return async () => {
    const previous = process.env.JWT_SECRET;
    process.env.JWT_SECRET = SECRET;
    try {
      await fn();
    } finally {
      process.env.JWT_SECRET = previous;
    }
  };
}

const bearer = (id, secret = SECRET) =>
  `Bearer ${jwt.sign({ id, v: 0, sid: userA, typ: "access" }, secret)}`;

test("mobile requests with a Bearer token skip the Origin check, even in production", () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";

  try {
    // متصفح بملف جلسة بلا Origin: يُرفض.
    const noOrigin = new Request("https://waselni.example/api/bookings", {
      method: "POST",
      headers: { cookie: "token=abc" },
    });
    assert.equal(validateSameOrigin(noOrigin)?.status, 403);

    const mobile = new Request("https://waselni.example/api/bookings", {
      method: "POST",
      headers: { authorization: "Bearer anything" },
    });
    assert.equal(validateSameOrigin(mobile), null);
  } finally {
    process.env.NODE_ENV = previous;
  }
});

test(
  "signed-in users are rate-limited per account, not per shared IP",
  withSecret(async () => {
    // مستخدمان خلف عنوان IP واحد (CGNAT): استنفاد أحدهما لا يوقف الآخر.
    const from = (authorization) =>
      new Request("http://localhost/api/bookings", {
        headers: { "x-forwarded-for": "10.9.9.9", authorization },
      });

    for (let attempt = 0; attempt < 20; attempt += 1) {
      assert.equal(await enforceRateLimit(from(bearer(userA)), "booking"), null);
    }
    assert.equal(
      (await enforceRateLimit(from(bearer(userA)), "booking"))?.status,
      429,
    );
    assert.equal(await enforceRateLimit(from(bearer(userB)), "booking"), null);
  }),
);

test(
  "only correctly signed tokens identify a user (cookie or Bearer)",
  withSecret(() => {
    const cookieToken = jwt.sign({ id: userB, v: 0 }, SECRET);
    const viaCookie = new Request("http://localhost/", {
      headers: { cookie: `theme=dark; token=${cookieToken}` },
    });
    assert.equal(getSignedUserId(viaCookie), userB);

    const viaBearer = new Request("http://localhost/", {
      headers: { authorization: bearer(userA) },
    });
    assert.equal(getSignedUserId(viaBearer), userA);

    // توكن بتوقيع آخر لا يمنح هوية: يبقى الحد على عنوان IP.
    const forged = new Request("http://localhost/", {
      headers: { authorization: bearer(userA, "attacker-secret") },
    });
    assert.equal(getSignedUserId(forged), null);
    assert.equal(getSignedUserId(new Request("http://localhost/")), null);
  }),
);

test("client info from the app is normalized", () => {
  assert.deepEqual(
    normalizeClientInfo({
      deviceName: "  Galaxy A15  ",
      platform: "android",
      appVersion: "1.2.3",
    }),
    { deviceName: "Galaxy A15", platform: "android", appVersion: "1.2.3" },
  );
  assert.deepEqual(normalizeClientInfo({ platform: "windows", appVersion: "x" }), {
    deviceName: "",
    platform: "other",
    appVersion: "",
  });
  assert.deepEqual(normalizeClientInfo(undefined), {
    deviceName: "",
    platform: "other",
    appVersion: "",
  });
});

test("app versions compare numerically", () => {
  assert.equal(compareVersions("1.10.0", "1.9.9"), 1);
  assert.equal(compareVersions("1.0", "1.0.0"), 0);
  assert.equal(compareVersions("0.9.5", "1.0.0"), -1);
  assert.equal(compareVersions("", "0.0.1"), -1);
});
