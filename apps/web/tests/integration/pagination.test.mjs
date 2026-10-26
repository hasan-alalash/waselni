import assert from "node:assert/strict";
import test, { after, before } from "node:test";

const enabled = Boolean(process.env.TEST_DATABASE_URI);

let mongoose;
let Notification;
let queries;

before(async () => {
  if (!enabled) return;
  mongoose = (await import("mongoose")).default;
  Notification = (await import("../../app/models/Notification.js")).default;
  queries = await import("../../app/lib/queryBuilders.js");
  await mongoose.connect(process.env.TEST_DATABASE_URI);
});

after(async () => {
  if (!enabled) return;
  await mongoose.disconnect();
});

test("walking pages returns every item once, even with equal dates", { skip: !enabled }, async () => {
  const recipient = new mongoose.Types.ObjectId();
  const sameTime = new Date("2026-10-01T10:00:00Z");
  // 25 إشعاراً، عشرة منها بالتوقيت نفسه تماماً.
  await Notification.insertMany(
    Array.from({ length: 25 }, (_, index) => ({
      recipient,
      type: "announcement",
      message: `إشعار ${index}`,
      createdAt: index < 10 ? sameTime : new Date(sameTime.getTime() + index * 1000),
    })),
  );

  const seen = [];
  let cursor = null;
  let pages = 0;

  do {
    const docs = await Notification.find({
      recipient,
      ...queries.afterCursor("createdAt", cursor),
    })
      .sort({ createdAt: -1, _id: -1 })
      .limit(7 + 1)
      .lean();
    const page = queries.pageOf(docs, 7, "createdAt");
    seen.push(...page.items.map((item) => item._id.toString()));
    cursor = page.nextCursor ? queries.decodeCursor(page.nextCursor) : null;
    pages += 1;
  } while (cursor && pages < 10);

  assert.equal(pages, 4);
  assert.equal(seen.length, 25);
  assert.equal(new Set(seen).size, 25);
});
