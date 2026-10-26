import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { parse } from "yaml";

// openapi.yaml يجب أن يطابق المسارات الفعلية: كل مسار موثّق موجود بنفس
// الطرق، وكل مسار جديد يُوثَّق أو يُضاف صراحة إلى قائمة «الموقع والإدارة فقط».

const spec = parse(fs.readFileSync("openapi.yaml", "utf8"));
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

// مسارات لا يستخدمها تطبيق الجوال، فلا تُوثَّق.
const NOT_FOR_APP = [
  /^\/api\/admin(\/|$)/,
  /^\/api\/docs$/,
  /^\/api\/auth\/\[\.\.\.nextauth\]$/,
  /^\/api\/auth\/oauth-exchange$/,
  /^\/api\/(login|logout|register)$/,
  /^\/api\/mobile\/assetlinks$/,
  /^\/api\/uploads\/\[name\]$/,
  /^\/api\/track\/\[token\]$/,
];

function routeFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return routeFiles(full);
    return entry.name === "route.js" ? [full] : [];
  });
}

// { "/api/rides/[id]": Set(["GET", ...]) }
const routes = Object.fromEntries(
  routeFiles(path.join("app", "api")).map((file) => {
    const url =
      "/" + path.dirname(file).split(path.sep).join("/").replace(/^app\//, "");
    const source = fs.readFileSync(file, "utf8");
    const methods = METHODS.filter((method) =>
      new RegExp(`export\\s+(async\\s+)?function\\s+${method}\\b`).test(source),
    );
    return [url, new Set(methods)];
  }),
);

const toRoute = (specPath) => specPath.replace(/\{([^}]+)\}/g, "[$1]");

test("openapi: valid header and unique operation ids", () => {
  assert.match(spec.openapi, /^3\.1\./);
  const ids = [];
  for (const item of Object.values(spec.paths)) {
    for (const method of METHODS) {
      const operation = item[method.toLowerCase()];
      if (!operation) continue;
      assert.ok(operation.operationId, "operationId");
      assert.ok(operation.summary, `${operation.operationId} summary`);
      assert.ok(operation.responses, `${operation.operationId} responses`);
      ids.push(operation.operationId);
    }
  }
  assert.ok(ids.length >= 35, `documented ${ids.length} operations`);
  assert.equal(new Set(ids).size, ids.length, "duplicate operationId");
});

test("openapi: every documented operation exists in the code", () => {
  const wrong = [];
  for (const [specPath, item] of Object.entries(spec.paths)) {
    const methods = routes[toRoute(specPath)];
    for (const method of METHODS) {
      if (item[method.toLowerCase()] && !methods?.has(method)) {
        wrong.push(`${method} ${specPath}`);
      }
    }
  }
  assert.deepEqual(wrong, [], "documented but not implemented");
});

test("openapi: every app route is documented", () => {
  const missing = [];
  for (const [route, methods] of Object.entries(routes)) {
    if (NOT_FOR_APP.some((pattern) => pattern.test(route))) continue;
    const specPath = route.replace(/\[([^\]]+)\]/g, "{$1}");
    for (const method of methods) {
      if (!spec.paths[specPath]?.[method.toLowerCase()]) {
        missing.push(`${method} ${specPath}`);
      }
    }
  }
  assert.deepEqual(
    missing,
    [],
    "document these in openapi.yaml or add them to NOT_FOR_APP",
  );
});

test("openapi: every $ref points to an existing component", () => {
  const broken = [];
  (function walk(node) {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    if (typeof node.$ref === "string") {
      const target = node.$ref
        .replace(/^#\//, "")
        .split("/")
        .reduce((value, key) => value?.[key], spec);
      if (!target) broken.push(node.$ref);
    }
    Object.values(node).forEach(walk);
  })(spec);
  assert.deepEqual([...new Set(broken)], []);
});

test("openapi: path parameters are declared", () => {
  const missing = [];
  for (const [specPath, item] of Object.entries(spec.paths)) {
    const names = [...specPath.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
    for (const method of METHODS) {
      const operation = item[method.toLowerCase()];
      if (!operation) continue;
      const declared = [...(item.parameters || []), ...(operation.parameters || [])]
        .map((parameter) =>
          parameter.$ref
            ? spec.components.parameters[parameter.$ref.split("/").at(-1)]
            : parameter,
        )
        .filter((parameter) => parameter?.in === "path")
        .map((parameter) => parameter.name);
      for (const name of names) {
        if (!declared.includes(name)) missing.push(`${method} ${specPath} {${name}}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});
