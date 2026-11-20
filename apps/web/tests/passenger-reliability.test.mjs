import test from "node:test";
import assert from "node:assert/strict";
import { passengerReliabilityMatch } from "../app/lib/queryBuilders.js";

test("passenger reliability counts completed and accepted-then-cancelled bookings only", () => {
  const match = passengerReliabilityMatch("passenger-id");

  assert.equal(match.passenger, "passenger-id");
  assert.equal(match.$or.length, 2);
  assert.deepEqual(match.$or[0], { status: "completed" });
  // إلغاء الراكب يحمل سبباً، ويُحسب فقط إن كان الحجز قد قُبل قبل ذلك.
  assert.equal(match.$or[1].status, "cancelled");
  assert.deepEqual(match.$or[1]["cancelReason.code"], { $exists: true });
  assert.equal(match.$or[1]["statusHistory.status"], "accepted");
});
