import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { apiError } from "../app/lib/apiError.js";
import { defaultErrorCode, ERROR_CODES } from "@waselni/shared/errorCodes";

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return entry.name.endsWith(".js") ? [full] : [];
  });
}

test("error codes: every code used in the API is declared", () => {
  const used = new Set();
  const patterns = [
    /code: "([A-Z][A-Z_]+)"/g,
    /apiError\([^;]*?, "([A-Z][A-Z_]+)", \d{3}/gs,
    /fail\([^;]*?, \d{3}, "([A-Z][A-Z_]+)"\)/gs,
    /error: "([A-Z][A-Z_]+)"/g,
  ];

  for (const file of sourceFiles("app")) {
    const source = fs.readFileSync(file, "utf8");
    for (const pattern of patterns) {
      for (const match of source.matchAll(pattern)) used.add(match[1]);
    }
  }

  const declared = new Set(Object.values(ERROR_CODES));
  const missing = [...used].filter((code) => !declared.has(code));
  assert.ok(used.size > 20, "the scan found the codes");
  assert.deepEqual(missing, [], `add to packages/shared errorCodes.js: ${missing}`);
});

test("error codes: names equal values", () => {
  for (const [key, value] of Object.entries(ERROR_CODES)) {
    assert.equal(key, value);
  }
});

test("error codes: defaults follow the HTTP status", () => {
  assert.equal(defaultErrorCode(400), "VALIDATION_FAILED");
  assert.equal(defaultErrorCode(401), "UNAUTHENTICATED");
  assert.equal(defaultErrorCode(404), "NOT_FOUND");
  assert.equal(defaultErrorCode(429), "RATE_LIMITED");
  assert.equal(defaultErrorCode(500), "SERVER_ERROR");
  assert.equal(defaultErrorCode(502), "SERVER_ERROR");
  assert.equal(defaultErrorCode(418), "VALIDATION_FAILED");
});

test("error codes: apiError builds { message, code }", async () => {
  const response = apiError("الرحلة غير موجودة", "NOT_FOUND", 404);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    message: "الرحلة غير موجودة",
    code: "NOT_FOUND",
  });

  const fallback = apiError("x", undefined, 401, { headers: { "X-A": "1" } });
  assert.equal((await fallback.json()).code, "UNAUTHENTICATED");
  assert.equal(fallback.headers.get("X-A"), "1");
});
