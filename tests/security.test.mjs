import test from "node:test";
import assert from "node:assert/strict";
import {
  enforceRateLimit,
  hasValidImageSignature,
  validateSameOrigin,
} from "../app/lib/security.js";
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

test("image validation checks file signatures, not only MIME types", () => {
  const validPng = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const fakePng = Buffer.from("not an image");

  assert.equal(hasValidImageSignature(validPng, "image/png"), true);
  assert.equal(hasValidImageSignature(fakePng, "image/png"), false);
});

test("login rate limit returns 429 after the configured threshold", () => {
  const request = new Request("http://localhost:3000/api/login", {
    headers: { "x-forwarded-for": "security-test-client" },
  });

  for (let attempt = 0; attempt < 10; attempt += 1) {
    assert.equal(enforceRateLimit(request, "login"), null);
  }

  assert.equal(enforceRateLimit(request, "login")?.status, 429);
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
