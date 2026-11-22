// اختبار تحميل وضغط: مراحل متصاعدة من المستخدمين المتزامنين، ثم ذروة مفاجئة، ثم تعافٍ.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(new URL("../../package.json", import.meta.url));
const mongoose = require("mongoose");

const BASE = process.env.LOAD_BASE || "http://localhost:3200";
if (!new URL(BASE).hostname.match(/^(localhost|127\.0\.0\.1)$/)) { console.error("مرفوض: هذه السكربتات للبيئة المحلية المعزولة فقط (LOAD_BASE=" + BASE + ")"); process.exit(1); }
const SEED_RIDES = Number(process.env.SEED_RIDES || 5000);
const STAGE_SECONDS = Number(process.env.STAGE_SECONDS || 15);
const stagesEnv = (process.env.STAGES || "10,25,50,100,200").split(",").map(Number);
const { users, rideIds } = JSON.parse(fs.readFileSync(new URL("./.out/users.json", import.meta.url), "utf8"));
const tokens = users.map((u) => u.token).filter(Boolean);

const CITIES = ["دمشق", "حلب", "حمص", "حماة", "اللاذقية", "طرطوس", "دير الزور", "درعا", "السويداء", "إدلب", "الرقة", "الحسكة"];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// ---------- تعبئة بيانات واقعية الحجم ----------
await mongoose.connect(process.env.LOAD_MONGO || "mongodb://127.0.0.1:27018/waselni_loadtest");
const db = mongoose.connection.db;
const existing = await db.collection("rides").countDocuments();
if (existing < SEED_RIDES) {
  const template = await db.collection("rides").findOne({ status: "active" });
  const drivers = await db.collection("users").find({ isVerifiedDriver: true }).project({ _id: 1 }).toArray();
  const docs = Array.from({ length: SEED_RIDES }, () => {
    const from = pick(CITIES);
    let to = pick(CITIES);
    while (to === from) to = pick(CITIES);
    const { _id, ...rest } = template;
    const seats = 1 + Math.floor(Math.random() * 4);
    return { ...rest, from, to, driver: pick(drivers)._id, seats, availableSeats: seats, price: 5000 * (1 + Math.floor(Math.random() * 12)), date: new Date(Date.now() + (1 + Math.random() * 30) * 86400000), createdAt: new Date(), updatedAt: new Date() };
  });
  await db.collection("rides").insertMany(docs);
}
console.log(`قاعدة الاختبار: ${await db.collection("rides").countDocuments()} رحلة، ${await db.collection("users").countDocuments()} مستخدماً`);
const searchableRide = rideIds[0];
await mongoose.disconnect();

// ---------- السيناريو ----------
let ip = 1000;
const rndIp = () => `172.${(ip++ >> 16) & 255}.${(ip >> 8) & 255}.${ip & 255}`;
const scenarios = [
  [40, "بحث عن رحلات", () => ({ path: `/api/rides?from=${encodeURIComponent(pick(CITIES))}&to=${encodeURIComponent(pick(CITIES))}&limit=20&page=1` })],
  [12, "بحث بفلاتر وفرز", () => ({ path: `/api/rides?from=${encodeURIComponent(pick(CITIES))}&sort=price&maxPrice=40000&limit=20` })],
  [15, "تفاصيل رحلة", () => ({ path: `/api/rides/${searchableRide}` })],
  [8, "الشريط الإعلاني", () => ({ path: "/api/banners" })],
  [8, "الصفحة الرئيسية (HTML)", () => ({ path: "/" })],
  [9, "الملف الشخصي (مسجّل)", () => ({ path: "/api/profile", auth: true })],
  [5, "الإشعارات (مسجّل)", () => ({ path: "/api/notifications", auth: true })],
  [3, "مفضلة (كتابة)", () => ({ path: "/api/favorites", method: "POST", auth: true, body: { kind: "ride", id: searchableRide } })],
];
const totalWeight = scenarios.reduce((s, [w]) => s + w, 0);
function chooseScenario() {
  let r = Math.random() * totalWeight;
  for (const s of scenarios) { r -= s[0]; if (r <= 0) return s; }
  return scenarios[0];
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

async function runStage(concurrency, seconds) {
  const stats = { latencies: [], status: {}, perScenario: {}, errors: 0, timeouts: 0 };
  const end = Date.now() + seconds * 1000;

  async function worker() {
    while (Date.now() < end) {
      const [, name, build] = chooseScenario();
      const { path, method = "GET", auth, body } = build();
      const started = performance.now();
      try {
        const response = await fetch(BASE + path, {
          method,
          headers: {
            "x-test-ip": rndIp(),
            ...(body ? { "content-type": "application/json" } : {}),
            ...(auth ? { authorization: `Bearer ${tokens[Math.floor(Math.random() * tokens.length)]}` } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(15000),
        });
        await response.arrayBuffer();
        const ms = performance.now() - started;
        const key = response.status === 429 ? "429" : `${String(response.status)[0]}xx`;
        stats.status[key] = (stats.status[key] || 0) + 1;
        const slot = (stats.perScenario[name] ||= { n: 0, lat: [], bad: 0 });
        slot.n++; slot.lat.push(ms);
        if (response.status >= 500) slot.bad++;
        if (response.status < 500 && response.status !== 429) stats.latencies.push(ms);
      } catch (error) {
        if (error?.name === "TimeoutError") stats.timeouts++;
        else stats.errors++;
      }
    }
  }

  const started = Date.now();
  await Promise.all(Array.from({ length: concurrency }, worker));
  const elapsed = (Date.now() - started) / 1000;
  const lat = stats.latencies.sort((a, b) => a - b);
  const total = Object.values(stats.status).reduce((s, n) => s + n, 0);
  return { concurrency, elapsed, total, rps: total / elapsed, p50: percentile(lat, 50), p95: percentile(lat, 95), p99: percentile(lat, 99), max: lat.at(-1) || 0, status: stats.status, errors: stats.errors, timeouts: stats.timeouts, perScenario: stats.perScenario };
}

const fmt = (n) => n.toFixed(0).padStart(5);
console.log(`\nالمرحلة | متزامن |   طلب |  طلب/ث |  p50 |  p95 |  p99 |  أقصى | 2xx / 4xx / 429 / 5xx | انقطاع/مهلة`);
const rows = [];
for (const c of stagesEnv) {
  const r = await runStage(c, STAGE_SECONDS);
  rows.push(r);
  const s = r.status;
  console.log(`   ${String(c).padStart(4)} |        | ${String(r.total).padStart(5)} | ${fmt(r.rps)}  | ${fmt(r.p50)} | ${fmt(r.p95)} | ${fmt(r.p99)} | ${fmt(r.max)} | ${s["2xx"] || 0} / ${s["4xx"] || 0} / ${s["429"] || 0} / ${s["5xx"] || 0} | ${r.errors}/${r.timeouts}`);
}
if (process.env.SPIKE) {
  console.log(`\n-- ذروة مفاجئة: ${process.env.SPIKE} متزامن لمدة 10 ثوانٍ --`);
  const r = await runStage(Number(process.env.SPIKE), 10);
  const s = r.status;
  console.log(`   ${r.concurrency} | ${r.total} طلب | ${r.rps.toFixed(0)} طلب/ث | p50 ${r.p50.toFixed(0)} p95 ${r.p95.toFixed(0)} p99 ${r.p99.toFixed(0)} أقصى ${r.max.toFixed(0)}ms | 2xx ${s["2xx"] || 0} 4xx ${s["4xx"] || 0} 429 ${s["429"] || 0} 5xx ${s["5xx"] || 0} | انقطاع ${r.errors} مهلة ${r.timeouts}`);
  console.log("-- تعافٍ: 10 متزامن --");
  const rec = await runStage(10, 8);
  console.log(`   p50 ${rec.p50.toFixed(0)} p95 ${rec.p95.toFixed(0)}ms | 5xx ${rec.status["5xx"] || 0} | انقطاع ${rec.errors}`);
  rows.push(r, rec);
}

console.log("\nتفصيل حسب العملية في أعلى مرحلة:");
const last = rows[stagesEnv.length - 1];
for (const [name, v] of Object.entries(last.perScenario)) {
  const lat = v.lat.sort((a, b) => a - b);
  console.log(`  ${name.padEnd(26)} n=${String(v.n).padStart(5)}  p50=${fmt(percentile(lat, 50))}ms  p95=${fmt(percentile(lat, 95))}ms  أخطاء5xx=${v.bad}`);
}
fs.mkdirSync(new URL("./.out/", import.meta.url), { recursive: true });
fs.writeFileSync(new URL("./.out/load-result.json", import.meta.url), JSON.stringify(rows, null, 1));
