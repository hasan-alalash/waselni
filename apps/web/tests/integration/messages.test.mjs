import assert from "node:assert/strict";
import test, { after, before } from "node:test";

const enabled = Boolean(process.env.TEST_DATABASE_URI);

let mongoose;
let Message;

before(async () => {
  if (!enabled) return;
  mongoose = (await import("mongoose")).default;
  Message = (await import("../../app/models/Message.js")).default;
  await mongoose.connect(process.env.TEST_DATABASE_URI);
  await Message.syncIndexes();
});

after(async () => {
  if (!enabled) return;
  await mongoose.disconnect();
});

function fields(sender, extra = {}) {
  return {
    booking: new mongoose.Types.ObjectId(),
    ride: new mongoose.Types.ObjectId(),
    sender,
    recipient: new mongoose.Types.ObjectId(),
    body: "مرحبا",
    ...extra,
  };
}

test("the same clientId from one sender is saved once", { skip: !enabled }, async () => {
  const sender = new mongoose.Types.ObjectId();
  await Message.create(fields(sender, { clientId: "retry-abc-123" }));

  await assert.rejects(
    Message.create(fields(sender, { clientId: "retry-abc-123" })),
    (error) => error.code === 11000,
  );

  // مرسل آخر بالمعرّف نفسه لا يتعارض.
  await Message.create(fields(new mongoose.Types.ObjectId(), { clientId: "retry-abc-123" }));
});

test("messages without clientId never conflict", { skip: !enabled }, async () => {
  const sender = new mongoose.Types.ObjectId();
  await Message.create(fields(sender));
  await Message.create(fields(sender));
  assert.equal(await Message.countDocuments({ sender }), 2);
});
