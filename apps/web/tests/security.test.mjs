import test from "node:test";
import assert from "node:assert/strict";
import {
  enforceRateLimit,
  getClientAddress,
  hasValidImageSignature,
  rejectOversizedBody,
  validateSameOrigin,
} from "../app/lib/security.js";
import { profileImagePattern } from "@waselni/shared/validation";
import {
  generateEmailCode,
  hashEmailCode,
  isEmailCodeMatch,
} from "../app/lib/emailCodes.js";

test("CSRF protection rejects a different origin", () => {
  const request = new Request("http://localhost:3000/api/profile", {
    method: "POST",
    headers: { origin: "https://attacker.example" },
  });

  assert.equal(validateSameOrigin(request)?.status, 403);
});

test("CSRF: missing Origin is rejected in production only with a session cookie", () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const post = (headers) =>
      validateSameOrigin(
        new Request("http://localhost:3000/api/auth/forgot-password", {
          method: "POST",
          headers,
        }),
      );

    // متصفح يحمل ملف الجلسة بلا Origin: مشبوه.
    assert.equal(post({ cookie: "theme=dark; token=abc" })?.status, 403);
    assert.equal(
      post({ cookie: "__Secure-authjs.session-token=abc" })?.status,
      403,
    );
    // تطبيق الجوال كضيف: لا Origin ولا ملف جلسة.
    assert.equal(post({}), null);
    assert.equal(post({ cookie: "theme=dark; mytoken=1" }), null);
  } finally {
    process.env.NODE_ENV = previous;
  }
});

test("image validation checks file signatures, not only MIME types", () => {
  const validPng = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const fakePng = Buffer.from("not an image");

  assert.equal(hasValidImageSignature(validPng, "image/png"), true);
  assert.equal(hasValidImageSignature(fakePng, "image/png"), false);
});

test("login rate limit returns 429 after the configured threshold", async () => {
  const request = new Request("http://localhost:3000/api/login", {
    headers: { "x-forwarded-for": "security-test-client" },
  });

  for (let attempt = 0; attempt < 10; attempt += 1) {
    assert.equal(await enforceRateLimit(request, "login"), null);
  }

  assert.equal((await enforceRateLimit(request, "login"))?.status, 429);
});

test("email codes are 6 digits and only match their own user and purpose", () => {
  const code = generateEmailCode();
  const hash = hashEmailCode("user-1", "verify", code);

  assert.match(code, /^\d{6}$/);
  assert.equal(isEmailCodeMatch(hash, "user-1", "verify", code), true);
  assert.equal(isEmailCodeMatch(hash, "user-2", "verify", code), false);
  assert.equal(isEmailCodeMatch(hash, "user-1", "reset", code), false);
  assert.equal(isEmailCodeMatch(hash, "user-1", "verify", "abc123"), false);
  assert.equal(isEmailCodeMatch("", "user-1", "verify", code), false);
});

test("rate-limit key ignores client-spoofed X-Forwarded-For entries", async () => {
  // العميل يكتب أول القيم؛ البروكسي يضيف آخرها. تغيير الأولى لا يمنح حداً جديداً.
  const requestFrom = (spoofed) =>
    new Request("http://localhost:3000/api/login", {
      headers: { "x-forwarded-for": `${spoofed}, 203.0.113.7` },
    });

  assert.equal(getClientAddress(requestFrom("1.1.1.1")), "203.0.113.7");

  for (let attempt = 0; attempt < 10; attempt += 1) {
    assert.equal(
      await enforceRateLimit(requestFrom(`10.0.0.${attempt}`), "password"),
      null,
    );
  }

  assert.equal(
    (await enforceRateLimit(requestFrom("10.0.0.99"), "password"))?.status,
    429,
  );
});

test("per-account limits hold across different client addresses", async () => {
  const email = `victim-${Date.now()}@example.com`;

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const request = new Request("http://localhost:3000/api/login", {
      headers: { "x-forwarded-for": `198.51.100.${attempt}` },
    });
    assert.equal(await enforceRateLimit(request, "login-account", email), null);
  }

  const fresh = new Request("http://localhost:3000/api/login", {
    headers: { "x-forwarded-for": "192.0.2.200" },
  });
  assert.equal(
    (await enforceRateLimit(fresh, "login-account", email.toUpperCase()))?.status,
    429,
  );
});

test("upload bodies are rejected by Content-Length before being read", () => {
  const withLength = (length) =>
    new Request("http://localhost:3000/api/profile/image", {
      method: "POST",
      headers: length === null ? {} : { "content-length": String(length) },
    });

  assert.equal(rejectOversizedBody(withLength(1024), 5_000_000), null);
  assert.equal(
    rejectOversizedBody(withLength(2_000_000_000), 5_000_000)?.status,
    413,
  );
  assert.equal(rejectOversizedBody(withLength(null), 5_000_000)?.status, 411);
});

test("profile image path must be exactly an upload of the same user", () => {
  const userId = "507f1f77bcf86cd799439011";
  const pattern = profileImagePattern(userId);
  const uuid = "123e4567-e89b-12d3-a456-426614174000";

  assert.equal(pattern.test(`/uploads/profile-${userId}-${uuid}.jpg`), true);
  assert.equal(
    pattern.test(`/uploads/profile-${userId}-/../../api/notifications`),
    false,
  );
  assert.equal(
    pattern.test(`/uploads/profile-507f1f77bcf86cd799439012-${uuid}.jpg`),
    false,
  );
  assert.equal(pattern.test(`/uploads/profile-${userId}-${uuid}.svg`), false);
  assert.equal(pattern.test(`/uploads/profile-${userId}-${uuid}xjpg`), false);
  assert.equal(
    pattern.test(`https://evil.example/profile-${userId}-${uuid}.jpg`),
    false,
  );
});

test("rate limit is shared through Upstash Redis when configured", async () => {
  const counters = new Map();
  const originalFetch = globalThis.fetch;
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
  process.env.UPSTASH_REDIS_REST_TOKEN = "token";

  // Redis وهمي ينفّذ INCR وPTTL كما يفعل Upstash.
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://redis.example/pipeline");
    assert.equal(options.headers.Authorization, "Bearer token");
    const [[, key]] = JSON.parse(options.body);
    counters.set(key, (counters.get(key) || 0) + 1);
    return Response.json([
      { result: counters.get(key) },
      { result: 1 },
      { result: 30000 },
    ]);
  };

  try {
    const request = new Request("http://localhost:3000/api/register", {
      headers: { "x-forwarded-for": "redis-test-client" },
    });

    for (let attempt = 0; attempt < 10; attempt += 1) {
      assert.equal(await enforceRateLimit(request, "register"), null);
    }

    const blocked = await enforceRateLimit(request, "register");
    assert.equal(blocked?.status, 429);
    assert.equal(blocked.headers.get("Retry-After"), "30");
    assert.equal(counters.get("rl:register:ip:redis-test-client"), 11);

    // تعطل Redis لا يرفض الطلبات: يُكمل الحد بعدّاد الذاكرة.
    globalThis.fetch = async () => {
      throw new Error("down");
    };
    const fresh = new Request("http://localhost:3000/api/register", {
      headers: { "x-forwarded-for": "redis-down-client" },
    });
    assert.equal(await enforceRateLimit(fresh, "register"), null);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  }
});
