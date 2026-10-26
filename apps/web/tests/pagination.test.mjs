import assert from "node:assert/strict";
import test from "node:test";
import {
  afterCursor,
  decodeCursor,
  DEFAULT_PAGE_LIMIT,
  encodeCursor,
  MAX_PAGE_LIMIT,
  pageOf,
  readPagination,
} from "../app/lib/queryBuilders.js";

const id = "64b7f0c2a1b2c3d4e5f60718";
const params = (query) => new URLSearchParams(query);

test("pagination: cursor round-trips date and id", () => {
  const date = new Date("2026-10-26T10:00:00.123Z");
  const decoded = decodeCursor(encodeCursor(date, id));
  assert.equal(decoded.value.getTime(), date.getTime());
  assert.equal(decoded.id, id);
});

test("pagination: tampered cursors are rejected", () => {
  for (const bad of [
    "",
    "not-base64-json",
    Buffer.from(JSON.stringify(["x", id])).toString("base64url"),
    Buffer.from(JSON.stringify([1, "not-an-id"])).toString("base64url"),
    Buffer.from(JSON.stringify([1, { $gt: "" }])).toString("base64url"),
    "a".repeat(200),
  ]) {
    assert.equal(decodeCursor(bad), null, bad);
  }
});

test("pagination: without limit or cursor the old response stays", () => {
  assert.deepEqual(readPagination(params("")), { paginated: false });
  assert.deepEqual(readPagination(params("count=1")), { paginated: false });
});

test("pagination: limit defaults and caps", () => {
  assert.equal(readPagination(params("limit=5")).limit, 5);
  assert.equal(readPagination(params("limit=0")).limit, DEFAULT_PAGE_LIMIT);
  assert.equal(readPagination(params("limit=abc")).limit, DEFAULT_PAGE_LIMIT);
  assert.equal(readPagination(params("limit=1000")).limit, MAX_PAGE_LIMIT);
  assert.equal(
    readPagination(params(`cursor=${encodeCursor(new Date(), id)}`)).limit,
    DEFAULT_PAGE_LIMIT,
  );
  assert.deepEqual(readPagination(params("cursor=broken")), {
    error: "INVALID_CURSOR",
  });
});

test("pagination: filter breaks ties on equal dates by id", () => {
  const cursor = { value: new Date(1000), id };
  assert.deepEqual(afterCursor("createdAt", null), {});
  assert.deepEqual(afterCursor("createdAt", cursor), {
    $or: [
      { createdAt: { $lt: cursor.value } },
      { createdAt: cursor.value, _id: { $lt: id } },
    ],
  });
});

test("pagination: next cursor only when an extra item exists", () => {
  const docs = [1, 2, 3].map((n) => ({
    _id: `64b7f0c2a1b2c3d4e5f6071${n}`,
    createdAt: new Date(n * 1000),
  }));

  const full = pageOf(docs, 2, "createdAt");
  assert.equal(full.items.length, 2);
  assert.deepEqual(decodeCursor(full.nextCursor), {
    value: docs[1].createdAt,
    id: docs[1]._id,
  });

  const last = pageOf(docs, 3, "createdAt");
  assert.equal(last.items.length, 3);
  assert.equal(last.nextCursor, null);
});
