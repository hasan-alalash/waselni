import fs from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";

// توثيق الـ API (openapi.yaml في جذر apps/web). يُقرأ عند الطلب فقط، وهو
// مُدرج في الحزمة عبر outputFileTracingIncludes في next.config.mjs.
const SPEC_PATH = path.join(process.cwd(), "openapi.yaml");

export async function readOpenApiText() {
  return fs.readFile(SPEC_PATH, "utf8");
}

export async function readOpenApiSpec() {
  return parse(await readOpenApiText());
}
