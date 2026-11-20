import test from "node:test";
import assert from "node:assert/strict";
import {
  validateBannerInput,
  validateBannerInterval,
} from "@waselni/shared/validation";

const image = "/uploads/banner-123e4567-e89b-12d3-a456-426614174000.jpg";

test("banner needs a title or an image", () => {
  assert.ok(validateBannerInput({}).error);
  assert.equal(validateBannerInput({ title: "عرض" }).value.theme, "blue");
  assert.equal(validateBannerInput({ imageUrl: image }).value.imageUrl, image);
});

test("banner image must be one uploaded by the admin panel", () => {
  assert.ok(validateBannerInput({ title: "x", imageUrl: "https://evil.example/a.jpg" }).error);
  assert.ok(validateBannerInput({ title: "x", imageUrl: "/uploads/profile-1.jpg" }).error);
});

test("banner link must be https", () => {
  assert.equal(validateBannerInput({ title: "x", linkUrl: "https://example.com/a" }).value.linkUrl, "https://example.com/a");
  assert.ok(validateBannerInput({ title: "x", linkUrl: "http://example.com" }).error);
  assert.ok(validateBannerInput({ title: "x", linkUrl: "javascript:alert(1)" }).error);
});

test("banner dates and theme", () => {
  const past = new Date(Date.now() - 1000).toISOString();
  assert.ok(validateBannerInput({ title: "x", endsAt: past }).error);
  assert.equal(validateBannerInput({ title: "x", theme: "nope" }).value.theme, "blue");
  assert.equal(validateBannerInput({ title: "x", theme: "amber" }).value.theme, "amber");
  assert.equal(validateBannerInput({ title: "x", order: 5000 }).value.order, 999);
});

test("banner interval is limited to 3..30 seconds", () => {
  assert.equal(validateBannerInterval("5").value, 5);
  assert.ok(validateBannerInterval(1).error);
  assert.ok(validateBannerInterval(31).error);
  assert.ok(validateBannerInterval("abc").error);
});
