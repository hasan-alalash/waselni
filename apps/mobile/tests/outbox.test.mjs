import assert from "node:assert/strict";
import test from "node:test";
import { createOutbox } from "../src/lib/outbox.js";

const tick = () => new Promise((resolve) => setImmediate(resolve));

function setup(handler) {
  const calls = [];
  let id = 0;
  const outbox = createOutbox({
    newId: () => `client-id-${++id}`,
    send: async (entry) => {
      calls.push(entry);
      return handler(entry, calls.length);
    },
  });
  const sent = [];
  outbox.onSent((bookingId, message) => sent.push(message));
  return { outbox, calls, sent };
}

const networkError = () => Object.assign(new Error("offline"), { status: 0 });

test("sends in order and removes sent messages", async () => {
  const { outbox, calls, sent } = setup((entry) => ({ _id: entry.clientId, body: entry.body }));
  outbox.queue("b1", { body: "أولى" });
  outbox.queue("b1", { body: "ثانية" });
  assert.equal(outbox.getEntries().length, 2);
  await tick();
  await tick();
  assert.deepEqual(calls.map((entry) => entry.body), ["أولى", "ثانية"]);
  assert.equal(sent.length, 2);
  assert.equal(outbox.getEntries().length, 0);
});

test("a network error keeps messages waiting until resume, with the same clientId", async () => {
  let online = false;
  const { outbox, calls } = setup((entry) => {
    if (!online) throw networkError();
    return { _id: "m", body: entry.body };
  });
  outbox.queue("b1", { body: "أولى" });
  outbox.queue("b1", { body: "ثانية" });
  await tick();
  assert.deepEqual(outbox.getEntries().map((entry) => entry.status), ["waiting", "waiting"]);
  // الثانية لم تُرسل قبل الأولى.
  assert.equal(calls.length, 1);

  online = true;
  outbox.resume();
  await tick();
  await tick();
  assert.equal(outbox.getEntries().length, 0);
  assert.equal(calls[0].clientId, calls[1].clientId);
});

test("a server rejection marks the message failed and moves on; retry resends it", async () => {
  let reject = true;
  const { outbox, calls } = setup((entry) => {
    if (entry.body === "مرفوضة" && reject) {
      throw Object.assign(new Error("لا يمكنك التفاعل مع هذا المستخدم"), { status: 403 });
    }
    return { _id: entry.clientId };
  });
  const failed = outbox.queue("b1", { body: "مرفوضة" });
  outbox.queue("b1", { body: "عادية" });
  await tick();
  await tick();
  assert.equal(outbox.getEntries().length, 1);
  assert.equal(outbox.getEntries()[0].status, "failed");
  assert.equal(outbox.getEntries()[0].error, "لا يمكنك التفاعل مع هذا المستخدم");

  reject = false;
  outbox.retry(failed.clientId);
  await tick();
  assert.equal(outbox.getEntries().length, 0);
  assert.equal(calls.length, 3);
});

test("bookings are independent", async () => {
  const { outbox } = setup((entry) => {
    if (entry.bookingId === "b1") throw networkError();
    return { _id: entry.clientId };
  });
  outbox.queue("b1", { body: "أ" });
  outbox.queue("b2", { body: "ب" });
  await tick();
  assert.deepEqual(outbox.getEntries().map((entry) => [entry.bookingId, entry.status]), [["b1", "waiting"]]);
});
