import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeMeetingPoint,
  normalizePhoneNumber,
  timeOfDayCondition,
  validateCancelReason,
  validateEmergencyContact,
  validateQuestionText,
  validateReviewDetails,
  validateRideAlertInput,
} from "@waselni/shared/validation";
import { cancelReasonLabel } from "@waselni/shared/cancelReasons";

test("cancel reason must be a known code, and 'other' needs a note", () => {
  assert.equal(validateCancelReason(undefined).error, "اختر سبب الإلغاء");
  assert.equal(validateCancelReason({ code: "nope" }).error, "اختر سبب الإلغاء");
  assert.equal(validateCancelReason({ code: "other", note: "  " }).error, "اكتب سبب الإلغاء");
  // سبب السائق لا يُقبل من الراكب والعكس.
  assert.ok(validateCancelReason({ code: "car-problem" }, "passenger").error);
  assert.deepEqual(validateCancelReason({ code: "car-problem" }, "driver").value, {
    code: "car-problem",
    note: "",
  });
  assert.equal(
    validateCancelReason({ code: "other", note: "x".repeat(400) }).value.note.length,
    300,
  );
  assert.equal(
    cancelReasonLabel({ code: "emergency" }, "driver"),
    "ظرف طارئ",
  );
});

test("ride alert input normalizes places and rejects bad dates", () => {
  const result = validateRideAlertInput({
    from: "  Damascus   Mazzeh ",
    to: "حلب",
    date: "2030-01-05",
  });

  assert.equal(result.value.fromKey, "damascus mazzeh");
  assert.equal(result.value.toKey, "حلب");
  assert.equal(result.value.womenOnly, false);
  assert.ok(validateRideAlertInput({ from: "حلب" }).error);
  assert.ok(validateRideAlertInput({ from: "حلب", to: " حلب " }).error);
  assert.ok(validateRideAlertInput({ from: "حلب", to: "حمص", date: "5/1/2030" }).error);
});

test("time-of-day filter builds an $expr on the app timezone and wraps the night", () => {
  assert.equal(timeOfDayCondition("", "Asia/Damascus"), null);
  assert.equal(timeOfDayCondition("lunch", "Asia/Damascus"), null);

  const hour = { $hour: { date: "$date", timezone: "Asia/Damascus" } };
  assert.deepEqual(timeOfDayCondition("morning", "Asia/Damascus"), {
    $and: [{ $gte: [hour, 5] }, { $lt: [hour, 12] }],
  });
  assert.deepEqual(timeOfDayCondition("night", "Asia/Damascus"), {
    $or: [{ $gte: [hour, 22] }, { $lt: [hour, 5] }],
  });

  const combined = timeOfDayCondition("morning,evening,morning", "UTC");
  assert.equal(combined.$or.length, 2);
});

test("review details accept only integers 1-5 and ignore unknown aspects", () => {
  assert.deepEqual(validateReviewDetails(undefined).value, {});
  assert.deepEqual(
    validateReviewDetails({ punctuality: 5, driving: "4", cleanliness: "", hacker: 1 })
      .value,
    { punctuality: 5, driving: 4 },
  );
  assert.ok(validateReviewDetails({ driving: 6 }).error);
  assert.ok(validateReviewDetails({ driving: 2.5 }).error);
  assert.ok(validateReviewDetails("5").error);
});

test("questions need at least 3 characters and are capped at 500", () => {
  assert.ok(validateQuestionText("  ؟ ").error);
  assert.ok(validateQuestionText(42).error);
  assert.equal(validateQuestionText("x".repeat(600)).value.length, 500);
});

test("meeting point needs valid coordinates and keeps a short label", () => {
  assert.equal(normalizeMeetingPoint({ lat: 200, lng: 10 }), null);
  assert.equal(normalizeMeetingPoint(null), null);
  assert.deepEqual(
    normalizeMeetingPoint({ lat: "33.5", lng: 36.3, label: " أمام الجامع " }),
    { lat: 33.5, lng: 36.3, label: "أمام الجامع" },
  );
});

test("phone numbers are normalized to international format for SMS", () => {
  assert.equal(normalizePhoneNumber("0944 123 456"), "+963944123456");
  assert.equal(normalizePhoneNumber("00963944123456"), "+963944123456");
  assert.equal(normalizePhoneNumber("+1 (415) 555-0100"), "+14155550100");
  assert.equal(normalizePhoneNumber("12345"), "");
  assert.equal(normalizePhoneNumber(undefined), "");
});

test("emergency contact is all-or-nothing", () => {
  assert.deepEqual(validateEmergencyContact({}).value, { name: "", phone: "" });
  assert.ok(validateEmergencyContact({ name: "أمي" }).error);
  assert.ok(validateEmergencyContact({ name: "أمي", phone: "123" }).error);
  assert.deepEqual(
    validateEmergencyContact({ name: " أمي ", phone: "0944123456" }).value,
    { name: "أمي", phone: "+963944123456" },
  );
});
