import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createInstance } from "i18next";

const ar = JSON.parse(fs.readFileSync(new URL("../src/i18n/ar.json", import.meta.url), "utf8"));

test("arabic plurals pick the right form", async () => {
  const i18n = createInstance();
  await i18n.init({ resources: { ar: { translation: ar } }, lng: "ar" });
  const seats = (count) => i18n.t("rides.seatsLeft", { count });

  assert.equal(seats(1), "مقعد واحد متاح");
  assert.equal(seats(2), "مقعدان متاحان");
  assert.equal(seats(3), "3 مقاعد متاحة");
  assert.equal(seats(11), "11 مقعداً متاحاً");
  assert.equal(seats(100), "100 مقعد متاح");
  assert.equal(i18n.t("results.count", { count: 0 }), "لا توجد رحلات");
});

test("every key used in the screens exists in ar.json", () => {
  const files = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".js")) files.push(path);
    }
  })(fileURLToPath(new URL("../src", import.meta.url)));

  const has = (key) => {
    const value = key.split(".").reduce((node, part) => node?.[part], ar);
    if (value !== undefined) return true;
    // مفاتيح الجمع: rides.seatsLeft_one...
    const [parent, last] = [key.split(".").slice(0, -1), key.split(".").at(-1)];
    const node = parent.reduce((n, part) => n?.[part], ar);
    return node && Object.keys(node).some((k) => k.startsWith(`${last}_`));
  };

  const missing = [];
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(/\bt\(\s*"([a-zA-Z0-9_.]+)"/g)) {
      if (!has(match[1])) missing.push(`${match[1]} (${file.split("/src/")[1]})`);
    }
  }
  assert.deepEqual(missing, []);
});
