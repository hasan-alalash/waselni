import assert from "node:assert/strict";
import test from "node:test";
import {
  isDeleteConfirmation,
  normalizeReportCategory,
  validateAnnouncementInput,
  validateSupportInput,
} from "@waselni/shared/validation";
import { decodePolyline6 } from "../app/lib/geo.js";
import { deleteObject, getObject, putObject } from "../app/lib/storage.js";

test("support messages need name, valid email and a real message", () => {
  assert.ok(validateSupportInput({}).error);
  assert.ok(
    validateSupportInput({ name: "سارة", email: "bad", message: "x".repeat(20) })
      .error,
  );
  assert.ok(
    validateSupportInput({ name: "سارة", email: "s@t.io", message: "قصير" }).error,
  );

  const result = validateSupportInput({
    name: " سارة ",
    email: " S@T.IO ",
    category: "hacker",
    message: "لا أستطيع إلغاء حجزي من الصفحة",
  });
  assert.deepEqual(result.value, {
    name: "سارة",
    email: "s@t.io",
    category: "other",
    message: "لا أستطيع إلغاء حجزي من الصفحة",
  });
});

test("announcements need a title and a future end date", () => {
  assert.ok(validateAnnouncementInput({}).error);
  assert.ok(
    validateAnnouncementInput({ title: "صيانة", endsAt: "2000-01-01" }).error,
  );
  assert.ok(validateAnnouncementInput({ title: "صيانة", endsAt: "nope" }).error);

  const value = validateAnnouncementInput({
    title: "صيانة الليلة",
    level: "warning",
    notify: true,
  }).value;
  assert.equal(value.level, "warning");
  assert.equal(value.notify, true);
  assert.equal(value.endsAt, null);
  assert.equal(validateAnnouncementInput({ title: "x", level: "red" }).value.level, "info");
});

test("report categories fall back to 'other'", () => {
  assert.equal(normalizeReportCategory("safety"), "safety");
  assert.equal(normalizeReportCategory("__proto__"), "other");
  assert.equal(normalizeReportCategory(undefined), "other");
});

test("account deletion needs the exact confirmation phrase", () => {
  assert.equal(isDeleteConfirmation("حذف حسابي"), true);
  assert.equal(isDeleteConfirmation("  حذف   حسابي "), true);
  assert.equal(isDeleteConfirmation("حذف"), false);
  assert.equal(isDeleteConfirmation(null), false);
});

test("Valhalla polyline6 shapes decode to [lat, lng] pairs", () => {
  // مثال Google المعروف؛ بدقة 6 خانات تصبح القيم أصغر بعشر مرات.
  const points = decodePolyline6("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
  assert.deepEqual(points, [
    [3.85, -12.02],
    [4.07, -12.095],
    [4.3252, -12.6453],
  ]);
  assert.deepEqual(decodePolyline6(""), []);
});

test("storage rejects unsafe keys and round-trips files on local disk", async () => {
  await assert.rejects(putObject("uploads/../../etc/passwd.png", Buffer.from("x")));
  await assert.rejects(putObject("secrets/a.png", Buffer.from("x")));
  assert.equal(await getObject("driver-documents/../x.png"), null);

  const key = `uploads/storage-test-${Date.now()}.png`;
  await putObject(key, Buffer.from("png-bytes"));

  try {
    // اسم موجود لا يُستبدل.
    await assert.rejects(putObject(key, Buffer.from("other")));
    const file = await getObject(key);
    assert.equal(file.contentType, "image/png");
    assert.equal(file.buffer.toString(), "png-bytes");
  } finally {
    await deleteObject(key);
  }

  assert.equal(await getObject(key), null);
});

test("storage signs requests to the private R2 bucket when configured", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  Object.assign(process.env, {
    R2_ACCOUNT_ID: "acc123",
    R2_ACCESS_KEY_ID: "key",
    R2_SECRET_ACCESS_KEY: "secret",
    R2_BUCKET: "waselni",
  });

  globalThis.fetch = async (request) => {
    calls.push(request);
    return request.method === "GET"
      ? new Response(null, { status: 404 })
      : new Response(null, { status: 200 });
  };

  try {
    await putObject("driver-documents/licence-1.jpg", Buffer.from("jpg"));
    const [put] = calls;
    assert.equal(put.method, "PUT");
    assert.equal(
      put.url,
      "https://acc123.r2.cloudflarestorage.com/waselni/driver-documents/licence-1.jpg",
    );
    assert.match(put.headers.get("authorization"), /^AWS4-HMAC-SHA256 /);
    assert.equal(put.headers.get("if-none-match"), "*");

    assert.equal(await getObject("driver-documents/missing.jpg"), null);
  } finally {
    globalThis.fetch = originalFetch;
    for (const name of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"]) {
      delete process.env[name];
    }
  }
});
