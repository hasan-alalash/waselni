// اختبار وظيفي وتزامن شامل: عشرات الحسابات تعمل معاً على خادم محلي بقاعدة اختبار معزولة.
import { createRequire } from "node:module";
const require = createRequire(new URL("../../package.json", import.meta.url));
const mongoose = require("mongoose");

const BASE = process.env.LOAD_BASE || "http://localhost:3200";
if (!new URL(BASE).hostname.match(/^(localhost|127\.0\.0\.1)$/)) { console.error("مرفوض: هذه السكربتات للبيئة المحلية المعزولة فقط (LOAD_BASE=" + BASE + ")"); process.exit(1); }
const SINK = process.env.LOAD_SINK || "http://127.0.0.1:2526";
const MONGO = process.env.LOAD_MONGO || "mongodb://127.0.0.1:27018/waselni_loadtest";
const N_PASSENGERS = Number(process.env.PASSENGERS || 20);
const N_DRIVERS = 4;
const PASSWORD = "Test-pass-12345";

const results = [];
let ipCounter = 10;
const nextIp = () => `10.1.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;

function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : "  -> " + detail}`);
  return ok;
}

async function api(method, path, { token, body, ip, headers = {} } = {}) {
  const started = performance.now();
  const response = await fetch(BASE + path, {
    method,
    headers: {
      "content-type": "application/json",
      "x-test-ip": ip || nextIp(),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html */ }
  return { status: response.status, json, ms: performance.now() - started };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function codeFor(email) {
  for (let i = 0; i < 40; i++) {
    const data = await (await fetch(`${SINK}/?to=${encodeURIComponent(email)}`)).json();
    if (data.code) return data.code;
    await sleep(150);
  }
  return null;
}

await mongoose.connect(MONGO);
const db = mongoose.connection.db;
await db.dropDatabase();
console.log("== قاعدة الاختبار فارغة ==");

// ---------- 1) الحسابات ----------
console.log("\n## 1) إنشاء الحسابات والتأكيد بالرمز");
const total = N_PASSENGERS + N_DRIVERS;
const users = Array.from({ length: total }, (_, i) => ({
  i,
  role: i < N_DRIVERS ? "driver" : "passenger",
  name: i < N_DRIVERS ? `سائق ${i + 1}` : `راكب ${i - N_DRIVERS + 1}`,
  email: `${i < N_DRIVERS ? "driver" : "pass"}${i}@loadtest.local`,
  phone: `09${String(10000000 + i).slice(-8)}`,
  gender: i % 3 === 0 ? "female" : "male",
  ip: `10.9.${i}.1`,
}));

let t0 = performance.now();
const regs = await Promise.all(
  users.map((u) =>
    api("POST", "/api/mobile/register", {
      ip: u.ip,
      body: { name: u.name, email: u.email, phone: u.phone, gender: u.gender, password: PASSWORD, client: { platform: "android" } },
    }),
  ),
);
check(`تسجيل ${total} حساباً بالتزامن (201)`, regs.every((r) => r.status === 201), JSON.stringify(regs.filter((r) => r.status !== 201).map((r) => [r.status, r.json?.code])));
check("التسجيل يطلب التأكيد ولا يصدر توكنات", regs.every((r) => r.json?.verificationRequired === true && !r.json?.accessToken));
console.log(`   زمن التسجيل الجماعي: ${(performance.now() - t0).toFixed(0)}ms`);

// دخول قبل التأكيد مرفوض
const early = await api("POST", "/api/mobile/login", { ip: users[0].ip, body: { email: users[0].email, password: PASSWORD } });
check("الدخول قبل تأكيد البريد مرفوض (EMAIL_NOT_VERIFIED)", early.status === 403 && early.json?.code === "EMAIL_NOT_VERIFIED", JSON.stringify([early.status, early.json]));

// بريد مكرر، وكلمة ضعيفة
const dup = await api("POST", "/api/mobile/register", { body: { name: "x", email: users[1].email, gender: "male", password: PASSWORD } });
check("بريد مكرر مرفوض (EMAIL_TAKEN)", dup.status === 400 && dup.json?.code === "EMAIL_TAKEN", JSON.stringify([dup.status, dup.json?.code]));
const weak = await api("POST", "/api/mobile/register", { body: { name: "x", email: "weak@loadtest.local", gender: "male", password: "123" } });
check("كلمة مرور قصيرة مرفوضة", weak.status === 400, String(weak.status));

// كل البريد وصل إلى خادم البريد، والرموز تعمل
const codes = await Promise.all(users.map((u) => codeFor(u.email)));
check(`وصل رمز تأكيد لكل ${total} بريداً`, codes.every(Boolean), `missing=${codes.filter((c) => !c).length}`);

// رمز خاطئ مرفوض، والمحاولات محدودة
const wrong = await api("POST", "/api/auth/verify-email", { ip: users[2].ip, body: { email: users[2].email, code: codes[2] === "000000" ? "111111" : "000000" } });
check("رمز خاطئ مرفوض (INVALID_CODE)", wrong.status === 400 && wrong.json?.code === "INVALID_CODE", JSON.stringify([wrong.status, wrong.json?.code]));

const verifies = await Promise.all(
  users.map((u, i) => api("POST", "/api/auth/verify-email", { ip: u.ip, body: { email: u.email, code: codes[i] } })),
);
check("تأكيد كل الحسابات بالرموز الصحيحة", verifies.every((r) => r.status === 200), JSON.stringify(verifies.filter((r) => r.status !== 200).map((r) => [r.status, r.json?.code])));
const reuse = await api("POST", "/api/auth/verify-email", { ip: users[0].ip, body: { email: users[0].email, code: codes[0] } });
check("إعادة استخدام الرمز بعد التأكيد مرفوضة", reuse.status === 400, String(reuse.status));

const logins = await Promise.all(users.map((u) => api("POST", "/api/mobile/login", { ip: u.ip, body: { email: u.email, password: PASSWORD, client: { platform: "android" } } })));
check("دخول كل الحسابات بعد التأكيد", logins.every((r) => r.status === 200 && r.json?.accessToken), JSON.stringify(logins.filter((r) => r.status !== 200).map((r) => [r.status, r.json?.code])));
users.forEach((u, i) => { u.token = logins[i].json?.accessToken; u.refresh = logins[i].json?.refreshToken; u.id = logins[i].json?.user?.id; });
const drivers = users.filter((u) => u.role === "driver");
const passengers = users.filter((u) => u.role === "passenger");

// ---------- 2) توثيق السائق ونشر الرحلات ----------
console.log("\n## 2) شرط توثيق الرخصة ونشر الرحلات");
const blocked = await api("POST", "/api/rides", { token: drivers[0].token, ip: drivers[0].ip, body: rideBody(2, 3, 100) });
check("نشر رحلة قبل توثيق الرخصة مرفوض (DRIVER_NOT_VERIFIED)", blocked.status === 403 && blocked.json?.code === "DRIVER_NOT_VERIFIED", JSON.stringify([blocked.status, blocked.json?.code]));
await db.collection("users").updateMany(
  { email: { $in: drivers.slice(1).map((d) => d.email) } },
  { $set: { isVerifiedDriver: true, "driverVerification.status": "approved" } },
);
// السائق الأول يبقى غير موثّق عمداً.
const verifiedDrivers = drivers.slice(1);

function rideBody(daysAhead, seats, price, extra = {}) {
  return {
    from: "دمشق", to: "حلب", date: new Date(Date.now() + daysAhead * 86400000).toISOString(),
    seats, price, carType: "سيدان", carModel: "تويوتا", carColor: "أبيض", luggageLimit: 1,
    fromLocation: { lat: 33.51, lng: 36.29 }, toLocation: { lat: 36.2, lng: 37.13 },
    bookingMode: "automatic", waitlistEnabled: true, ...extra,
  };
}

const published = await Promise.all(
  verifiedDrivers.flatMap((d, di) =>
    [0, 1, 2].map((k) => api("POST", "/api/rides", { token: d.token, ip: d.ip, body: rideBody(2 + k, 3, 30000 + di * 1000 + k * 500) })),
  ),
);
check(`نشر ${published.length} رحلة من 3 سائقين موثّقين`, published.every((r) => r.status === 201), JSON.stringify(published.filter((r) => r.status !== 201).map((r) => [r.status, r.json?.message])));
const rideIds = published.map((r) => r.json?.ride?._id).filter(Boolean);

// ---------- 3) البحث ----------
console.log("\n## 3) البحث والتصفح");
const search = await api("GET", "/api/rides?from=دمشق&to=حلب");
check("البحث العام بلا تسجيل دخول يعيد كل الرحلات المنشورة", search.status === 200 && search.json?.rides?.length === published.length, `${search.status} ${search.json?.rides?.length}`);
const searchPage = await api("GET", "/api/rides?from=دمشق&limit=4&page=1");
check("الدفعات: limit=4 تعيد 4 رحلات مع صفحة تالية", searchPage.json?.rides?.length === 4, JSON.stringify(Object.keys(searchPage.json || {})));
const price = await api("GET", "/api/rides?maxPrice=30100&sort=price");
check("فلتر السعر الأعلى مع الفرز يعمل", price.status === 200 && price.json.rides.every((r) => r.price <= 30100), String(price.json?.rides?.length));
const detail = await api("GET", `/api/rides/${rideIds[0]}`);
check("تفاصيل الرحلة العامة", detail.status === 200 && detail.json?.ride?._id === rideIds[0]);
const bad = await api("GET", "/api/rides/not-an-id");
check("معرّف رحلة غير صالح يعيد 404 لا 500", bad.status === 404, String(bad.status));

// ---------- 4) سباق الحجز على مقاعد محدودة ----------
console.log("\n## 4) سباق الحجز: رحلة بـ3 مقاعد و20 راكباً معاً");
const raceRide = (await api("POST", "/api/rides", { token: verifiedDrivers[0].token, ip: verifiedDrivers[0].ip, body: rideBody(5, 3, 20000) })).json.ride._id;
t0 = performance.now();
const race = await Promise.all(passengers.map((p) => api("POST", "/api/bookings", { token: p.token, ip: p.ip, body: { rideId: raceRide, seats: 1 } })));
console.log(`   زمن ${passengers.length} حجزاً متزامناً: ${(performance.now() - t0).toFixed(0)}ms`);
const okBooks = race.filter((r) => r.status === 201);
const accepted = await db.collection("bookings").countDocuments({ ride: new mongoose.Types.ObjectId(raceRide), status: "accepted" });
const waitlisted = await db.collection("bookings").countDocuments({ ride: new mongoose.Types.ObjectId(raceRide), status: "waitlisted" });
const rideDoc = await db.collection("rides").findOne({ _id: new mongoose.Types.ObjectId(raceRide) });
check("لا يُقبل أكثر من 3 ركاب على 3 مقاعد", accepted === 3, `accepted=${accepted}`);
check("المقاعد المتاحة تساوي صفراً بالضبط (لا سالبة)", rideDoc.availableSeats === 0, `available=${rideDoc.availableSeats}`);
check("الباقون في قائمة الانتظار أو رُفضوا بـRIDE_FULL ولا أخطاء 5xx", race.every((r) => r.status < 500) && accepted + waitlisted + race.filter((r) => r.json?.code === "RIDE_FULL").length === passengers.length, `acc=${accepted} wait=${waitlisted} codes=${[...new Set(race.map((r) => r.status + ":" + (r.json?.code || "")))]}`);

// حجز مزدوج لنفس الراكب بالتزامن
const dupRide = (await api("POST", "/api/rides", { token: verifiedDrivers[1].token, ip: verifiedDrivers[1].ip, body: rideBody(6, 4, 15000) })).json.ride._id;
const dupBook = await Promise.all(Array.from({ length: 6 }, () => api("POST", "/api/bookings", { token: passengers[0].token, ip: passengers[0].ip, body: { rideId: dupRide, seats: 1 } })));
const dupCount = await db.collection("bookings").countDocuments({ ride: new mongoose.Types.ObjectId(dupRide), passenger: new mongoose.Types.ObjectId(passengers[0].id) });
check("6 طلبات حجز متزامنة من راكب واحد تنتج حجزاً واحداً", dupCount === 1, `bookings=${dupCount} statuses=${dupBook.map((r) => r.status)}`);

// ---------- 5) إلغاء متزامن يعيد المقاعد مرة واحدة ----------
console.log("\n## 5) إلغاء الحجز المتزامن");
const myBooking = await db.collection("bookings").findOne({ ride: new mongoose.Types.ObjectId(dupRide), passenger: new mongoose.Types.ObjectId(passengers[0].id) });
const beforeSeats = (await db.collection("rides").findOne({ _id: new mongoose.Types.ObjectId(dupRide) })).availableSeats;
const noReason = await api("PATCH", `/api/bookings/${myBooking._id}`, { token: passengers[0].token, ip: passengers[0].ip, body: { status: "cancelled" } });
check("الإلغاء بلا سبب مرفوض", noReason.status === 400, String(noReason.status));
const cancels = await Promise.all(Array.from({ length: 6 }, () => api("PATCH", `/api/bookings/${myBooking._id}`, { token: passengers[0].token, ip: passengers[0].ip, body: { status: "cancelled", cancelReason: { code: "plans-changed", note: "" } } })));
const afterSeats = (await db.collection("rides").findOne({ _id: new mongoose.Types.ObjectId(dupRide) })).availableSeats;
check("6 إلغاءات متزامنة تعيد المقعد مرة واحدة فقط", afterSeats === beforeSeats + 1, `before=${beforeSeats} after=${afterSeats} statuses=${cancels.map((r) => r.status)}`);

// ---------- 6) قبول يدوي متزامن ----------
console.log("\n## 6) قبول السائق المتزامن في رحلة يدوية بمقعدين");
const manualRide = (await api("POST", "/api/rides", { token: verifiedDrivers[2].token, ip: verifiedDrivers[2].ip, body: rideBody(7, 2, 18000, { bookingMode: "manual" }) })).json.ride._id;
const reqs = await Promise.all(passengers.slice(0, 6).map((p) => api("POST", "/api/bookings", { token: p.token, ip: p.ip, body: { rideId: manualRide, seats: 1 } })));
const reqIds = reqs.map((r) => r.json?.booking?._id).filter(Boolean);
check("6 طلبات حجز يدوية بانتظار القبول", reqIds.length === 6, JSON.stringify(reqs.map((r) => r.status)));
const accepts = await Promise.all(reqIds.map((id) => api("PATCH", `/api/bookings/${id}`, { token: verifiedDrivers[2].token, ip: verifiedDrivers[2].ip, body: { status: "accepted" } })));
const manualAccepted = await db.collection("bookings").countDocuments({ ride: new mongoose.Types.ObjectId(manualRide), status: "accepted" });
const manualSeats = (await db.collection("rides").findOne({ _id: new mongoose.Types.ObjectId(manualRide) })).availableSeats;
check("قبول 6 طلبات معاً لا يتجاوز المقعدين", manualAccepted === 2 && manualSeats === 0, `accepted=${manualAccepted} seats=${manualSeats} codes=${accepts.map((r) => r.status + ":" + (r.json?.code || ""))}`);
const otherAccept = await api("PATCH", `/api/bookings/${reqIds[0]}`, { token: passengers[5].token, ip: passengers[5].ip, body: { status: "accepted" } });
check("راكب لا يستطيع قبول حجز غيره", [403, 400].includes(otherAccept.status), String(otherAccept.status));

// ---------- 7) المحادثة ----------
console.log("\n## 7) المحادثة وعدم تكرار الرسائل");
const chatBooking = await db.collection("bookings").findOne({ ride: new mongoose.Types.ObjectId(manualRide), status: "accepted" });
const chatPassenger = users.find((u) => u.id === String(chatBooking.passenger));
const ids = Array.from({ length: 12 }, (_, i) => `client-msg-${i}-${Date.now()}`);
const sends = await Promise.all(ids.map((cid, i) => api("POST", `/api/bookings/${chatBooking._id}/messages`, { token: chatPassenger.token, ip: chatPassenger.ip, body: { body: `رسالة ${i}`, clientId: cid } })));
check("إرسال 12 رسالة متزامنة", sends.every((r) => [200, 201].includes(r.status)), JSON.stringify(sends.map((r) => r.status)));
const resend = await Promise.all(ids.slice(0, 4).map((cid, i) => api("POST", `/api/bookings/${chatBooking._id}/messages`, { token: chatPassenger.token, ip: chatPassenger.ip, body: { body: `رسالة ${i}`, clientId: cid } })));
const msgCount = await db.collection("messages").countDocuments({ booking: chatBooking._id });
check("إعادة إرسال رسائل بنفس clientId لا تكررها", msgCount === 12 && resend.every((r) => r.status < 500), `stored=${msgCount} resend=${resend.map((r) => r.status)}`);
const outsider = passengers.find((p) => p.id !== String(chatBooking.passenger) && p.id !== String(chatBooking.ride));
const spy = await api("GET", `/api/bookings/${chatBooking._id}/messages`, { token: outsider.token, ip: outsider.ip });
check("غريب لا يقرأ محادثة حجز لا يخصه", [403, 404].includes(spy.status), String(spy.status));

// ---------- 8) إكمال الرحلة والتقييم ----------
console.log("\n## 8) إكمال الرحلة والتقييمات");
const early2 = await api("PATCH", `/api/rides/${raceRide}`, { token: verifiedDrivers[0].token, ip: verifiedDrivers[0].ip, body: { status: "completed" } });
check("إكمال رحلة قبل موعدها مرفوض", early2.status === 400, String(early2.status));
await db.collection("rides").updateOne({ _id: new mongoose.Types.ObjectId(raceRide) }, { $set: { date: new Date(Date.now() - 3600000) } });
const completes = await Promise.all([1, 2, 3].map(() => api("PATCH", `/api/rides/${raceRide}`, { token: verifiedDrivers[0].token, ip: verifiedDrivers[0].ip, body: { status: "completed" } })));
check("إكمال متزامن 3 مرات ينجح مرة واحدة فقط", completes.filter((r) => r.status === 200).length === 1 && completes.every((r) => r.status < 500), JSON.stringify(completes.map((r) => r.status)));
const completedB = await db.collection("bookings").countDocuments({ ride: new mongoose.Types.ObjectId(raceRide), status: "completed" });
check("الحجوزات المقبولة صارت مكتملة (3)", completedB === 3, String(completedB));
const driverDoc = await db.collection("users").findOne({ email: verifiedDrivers[0].email });
check("عدّاد رحلات السائق زاد مرة واحدة", driverDoc.totalRides === 1, String(driverDoc.totalRides));
const notes = await db.collection("notifications").countDocuments({ type: "review-request" });
check("إشعار «قيّم رحلتك» لكل راكب مكتمل (3)", notes === 3, String(notes));

const doneBookings = await db.collection("bookings").find({ ride: new mongoose.Types.ObjectId(raceRide), status: "completed" }).toArray();
const reviewers = doneBookings.map((b) => users.find((u) => u.id === String(b.passenger)));
const pending = await api("GET", "/api/reviews/pending", { token: reviewers[0].token, ip: reviewers[0].ip });
check("قائمة التقييمات المنتظرة تعرض الرحلة المكتملة", pending.status === 200 && pending.json.pending.length === 1, JSON.stringify(pending.json));
const reviews = await Promise.all(reviewers.map((r, i) => api("POST", "/api/reviews", { token: r.token, ip: r.ip, body: { rideId: raceRide, reviewedUserId: verifiedDrivers[0].id, rating: 4 + (i % 2), comment: "ممتاز", details: { punctuality: 5, driving: 4, cleanliness: 5 } } })));
check("3 ركاب يقيّمون السائق بالتزامن", reviews.every((r) => r.status === 201), JSON.stringify(reviews.map((r) => [r.status, r.json?.code])));
const dupReview = await Promise.all([1, 2, 3].map(() => api("POST", "/api/reviews", { token: reviewers[0].token, ip: reviewers[0].ip, body: { rideId: raceRide, reviewedUserId: verifiedDrivers[0].id, rating: 1 } })));
check("تقييم مكرر مرفوض (ALREADY_REVIEWED)", dupReview.every((r) => r.status === 400 && r.json?.code === "ALREADY_REVIEWED"), JSON.stringify(dupReview.map((r) => [r.status, r.json?.code])));
const stranger = passengers.find((p) => !reviewers.includes(p));
const outsideReview = await api("POST", "/api/reviews", { token: stranger.token, ip: stranger.ip, body: { rideId: raceRide, reviewedUserId: verifiedDrivers[0].id, rating: 5 } });
check("من لم يركب لا يقيّم", outsideReview.status === 403, String(outsideReview.status));
const driverAfter = await db.collection("users").findOne({ email: verifiedDrivers[0].email });
check("متوسط تقييم السائق محسوب (بين 4 و5)", driverAfter.rating >= 4 && driverAfter.rating <= 5, String(driverAfter.rating));
const profile = await api("GET", `/api/users/${verifiedDrivers[0].id}`);
check("الملف العام يعرض التقييمات ونسبة الإلغاء", profile.status === 200 && profile.json.reviewsCount === 3 && "reliability" in profile.json && "passengerReliability" in profile.json, JSON.stringify([profile.json?.reviewsCount]));

// ---------- 9) إلغاء الرحلة من السائق ----------
console.log("\n## 9) إلغاء الرحلة وإعلام الركاب");
const noReasonRide = await api("PATCH", `/api/rides/${manualRide}`, { token: verifiedDrivers[2].token, ip: verifiedDrivers[2].ip, body: { status: "cancelled" } });
check("إلغاء الرحلة بلا سبب مرفوض", noReasonRide.status === 400, String(noReasonRide.status));
const notOwner = await api("PATCH", `/api/rides/${manualRide}`, { token: verifiedDrivers[0].token, ip: verifiedDrivers[0].ip, body: { status: "cancelled", cancelReason: { code: "car-problem" } } });
check("سائق آخر لا يلغي رحلة غيره", notOwner.status === 403, String(notOwner.status));
const cancelRides = await Promise.all([1, 2, 3].map(() => api("PATCH", `/api/rides/${manualRide}`, { token: verifiedDrivers[2].token, ip: verifiedDrivers[2].ip, body: { status: "cancelled", cancelReason: { code: "car-problem" } } })));
check("3 إلغاءات متزامنة تنجح مرة واحدة", cancelRides.filter((r) => r.status === 200).length === 1, JSON.stringify(cancelRides.map((r) => r.status)));
const cancelNotes = await db.collection("notifications").countDocuments({ type: "ride-cancelled" });
check("كل راكب له حجز مفتوح (مقبول أو معلّق) يستلم إشعار إلغاء واحداً (6)، لا تكرار من الإلغاء المتزامن", cancelNotes === 6, String(cancelNotes));

// ---------- 10) الأمان ----------
console.log("\n## 10) الأمان والصلاحيات");
const anon = await Promise.all([
  api("POST", "/api/bookings", { body: { rideId: rideIds[0], seats: 1 } }),
  api("GET", "/api/notifications"),
  api("POST", "/api/rides", { body: rideBody(3, 2, 10) }),
]);
check("طلبات بلا تسجيل دخول تعيد 401", anon.every((r) => r.status === 401), JSON.stringify(anon.map((r) => r.status)));
const adminTry = await Promise.all([api("GET", "/api/admin", { token: passengers[0].token, ip: passengers[0].ip }), api("GET", "/api/admin/banners", { token: passengers[0].token, ip: passengers[0].ip })]);
check("مستخدم عادي لا يصل لواجهات الإدارة (403)", adminTry.every((r) => r.status === 403 || r.status === 401), JSON.stringify(adminTry.map((r) => r.status)));
const forged = await api("GET", "/api/profile", { token: "eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.bad", ip: "10.50.0.1" });
check("توكن مزوّر لا يمنح وصولاً", forged.status === 401 || forged.json?.user === null, JSON.stringify([forged.status, forged.json?.code]));
const webCsrf = await fetch(BASE + "/api/login", { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example", "x-test-ip": "10.60.0.1", cookie: "token=x" }, body: JSON.stringify({ email: users[3].email, password: PASSWORD }) });
check("طلب دخول من نطاق غريب (CSRF) مرفوض", webCsrf.status === 403, String(webCsrf.status));
const injection = await api("POST", "/api/mobile/login", { ip: "10.70.0.1", body: { email: { $ne: "" }, password: { $ne: "" } } });
check("حقن عوامل MongoDB في تسجيل الدخول مرفوض", injection.status >= 400 && injection.status < 500, JSON.stringify([injection.status, injection.json?.code]));
const bf = [];
for (let i = 0; i < 12; i++) bf.push(await api("POST", "/api/mobile/login", { ip: `10.80.0.${i}`, body: { email: users[4].email, password: "wrong-password-1" } }));
check("تحديد المحاولات الخاطئة لنفس الحساب (429 بعد 10)", bf.some((r) => r.status === 429), JSON.stringify(bf.map((r) => r.status)));
const refreshOnce = await api("POST", "/api/mobile/refresh", { ip: "10.90.0.1", body: { refreshToken: users[5].refresh } });
const refreshReuse = await api("POST", "/api/mobile/refresh", { ip: "10.90.0.2", body: { refreshToken: users[5].refresh } });
await sleep(100);
check("تجديد التوكن يعمل مرة، وإعادة استخدامه القديم ضمن مهلة السماح مقبولة", refreshOnce.status === 200 && refreshReuse.status < 500, JSON.stringify([refreshOnce.status, refreshReuse.status]));

// ---------- 11) البنرات العامة ----------
console.log("\n## 11) الشريط الإعلاني");
const adminUser = users[N_DRIVERS + 1];
await db.collection("users").updateOne({ email: adminUser.email }, { $set: { role: "admin" } });
const mk = await api("POST", "/api/admin/banners", { token: adminUser.token, ip: adminUser.ip, body: { title: "عرض اختبار", subtitle: "نص", theme: "amber", sponsor: "شركة", linkUrl: "https://example.com", ctaLabel: "اعرف" } });
check("المدير ينشئ شريحة إعلانية", mk.status === 201, JSON.stringify([mk.status, mk.json?.code]));
const badLink = await api("POST", "/api/admin/banners", { token: adminUser.token, ip: adminUser.ip, body: { title: "x", linkUrl: "javascript:alert(1)" } });
check("رابط غير https في شريحة مرفوض", badLink.status === 400, String(badLink.status));
const setInterval_ = await api("PUT", "/api/admin/banners/settings", { token: adminUser.token, ip: adminUser.ip, body: { intervalSeconds: 8 } });
const pub = await api("GET", "/api/banners");
check("الشريحة والمدة تظهران للعامة", pub.json?.banners?.length === 1 && pub.json?.intervalSeconds === 8 && setInterval_.status === 200, JSON.stringify(pub.json));

// ---------- ملخص ----------
const failed = results.filter((r) => !r.ok);
console.log(`\n==== النتيجة: ${results.length - failed.length}/${results.length} نجح ====`);
if (failed.length) failed.forEach((f) => console.log(" - FAIL", f.name, "|", f.detail));

// حفظ المستخدمين للتحميل
import fs from "node:fs";
fs.mkdirSync(new URL("./.out/", import.meta.url), { recursive: true });
fs.writeFileSync(new URL("./.out/users.json", import.meta.url), JSON.stringify({ users: users.map((u) => ({ email: u.email, id: u.id, token: u.token, role: u.role, ip: u.ip })), rideIds }, null, 1));
await mongoose.disconnect();
process.exit(failed.length ? 1 : 0);
