import assert from "node:assert/strict";
import test, { after, before } from "node:test";

const enabled = Boolean(process.env.TEST_DATABASE_URI);

let mongoose;
let User;
let MobileSession;
let auth;

before(async () => {
  if (!enabled) return;
  process.env.JWT_SECRET ||= "integration-secret-0123456789abcdefghijklmnop";
  mongoose = (await import("mongoose")).default;
  User = (await import("../../app/models/User.js")).default;
  MobileSession = (await import("../../app/models/MobileSession.js")).default;
  auth = await import("../../app/lib/mobileAuth.js");
  await mongoose.connect(process.env.TEST_DATABASE_URI);
});

after(async () => {
  if (!enabled) return;
  await mongoose.disconnect();
});

async function makeUser() {
  return User.create({
    name: "اختبار الجوال",
    email: `mobile-${Date.now()}-${Math.random()}@test.io`,
    password: "not-a-real-hash",
  });
}

test("a new session issues working tokens", { skip: !enabled }, async () => {
  const user = await makeUser();
  const tokens = await auth.createMobileSession(user, {
    deviceName: "Galaxy",
    platform: "android",
  });

  const verified = await auth.verifyAccessToken(tokens.accessToken);
  assert.equal(verified.userId, user._id.toString());
  assert.equal(verified.sessionId, tokens.sessionId);

  const stored = await MobileSession.findById(tokens.sessionId);
  assert.notEqual(stored.tokenHash, tokens.refreshToken, "only the hash is stored");
  assert.equal(stored.deviceName, "Galaxy");
});

test("refresh rotates the token and keeps one session per device", { skip: !enabled }, async () => {
  const user = await makeUser();
  const first = await auth.createMobileSession(user);
  const second = await auth.refreshMobileSession(first.refreshToken);

  assert.ok(second.tokens);
  assert.notEqual(second.tokens.refreshToken, first.refreshToken);
  assert.equal(second.tokens.sessionId, first.sessionId);
  assert.equal(await MobileSession.countDocuments({ user: user._id }), 1);

  // الرد الضائع: التوكن السابق مقبول خلال مهلة السماح.
  const retry = await auth.refreshMobileSession(first.refreshToken);
  assert.ok(retry.tokens, "previous token accepted within the grace window");
});

test("reusing an old refresh token after the grace window revokes the session", { skip: !enabled }, async () => {
  const user = await makeUser();
  const first = await auth.createMobileSession(user);
  const second = await auth.refreshMobileSession(first.refreshToken);

  await MobileSession.updateOne(
    { _id: first.sessionId },
    { $set: { rotatedAt: new Date(Date.now() - auth.ROTATION_GRACE_MS - 1000) } },
  );

  assert.deepEqual(await auth.refreshMobileSession(first.refreshToken), {
    error: "TOKEN_REUSED",
  });
  // حتى التوكن الصحيح الأحدث لم يعد يعمل: الجلسة كلها أُلغيت.
  assert.deepEqual(await auth.refreshMobileSession(second.tokens.refreshToken), {
    error: "INVALID_REFRESH",
  });
  assert.equal(await auth.verifyAccessToken(second.tokens.accessToken), null);
});

test("concurrent refreshes with the same token both succeed", { skip: !enabled }, async () => {
  const user = await makeUser();
  const first = await auth.createMobileSession(user);
  const results = await Promise.all([
    auth.refreshMobileSession(first.refreshToken),
    auth.refreshMobileSession(first.refreshToken),
  ]);

  assert.ok(results.every((result) => result.tokens));
});

test("password change (tokenVersion) and logout end the session", { skip: !enabled }, async () => {
  const user = await makeUser();
  const tokens = await auth.createMobileSession(user);

  await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
  assert.equal(await auth.verifyAccessToken(tokens.accessToken), null);
  assert.deepEqual(await auth.refreshMobileSession(tokens.refreshToken), {
    error: "ACCOUNT_UNAVAILABLE",
  });

  const fresh = await auth.createMobileSession(await User.findById(user._id));
  await auth.logoutMobileSession(fresh.refreshToken);
  assert.equal(await auth.verifyAccessToken(fresh.accessToken), null);
  assert.deepEqual(await auth.refreshMobileSession(fresh.refreshToken), {
    error: "INVALID_REFRESH",
  });
});

test("malformed or foreign tokens are rejected", { skip: !enabled }, async () => {
  assert.deepEqual(await auth.refreshMobileSession("short"), {
    error: "INVALID_REFRESH",
  });
  assert.deepEqual(await auth.refreshMobileSession("x".repeat(43)), {
    error: "INVALID_REFRESH",
  });
  assert.equal(await auth.verifyAccessToken("not.a.jwt"), null);

  // ملف ارتباط الموقع (بلا typ) ليس توكن وصول للجوال.
  const jwt = (await import("jsonwebtoken")).default;
  const cookieStyle = jwt.sign(
    { id: new mongoose.Types.ObjectId().toString(), v: 0 },
    process.env.JWT_SECRET,
  );
  assert.equal(await auth.verifyAccessToken(cookieStyle), null);
});
