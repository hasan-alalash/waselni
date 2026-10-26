import { redirect } from "next/navigation";
import connectDB from "@/app/lib/db";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { getAdminUser } from "@/app/lib/admin";
import { readOpenApiSpec } from "@/app/lib/openapiSpec";

export const metadata = { title: "توثيق الـ API" };

const METHODS = ["get", "post", "put", "patch", "delete"];
const METHOD_BADGES = {
  get: "badge-green",
  post: "badge-blue",
  put: "badge-amber",
  patch: "badge-amber",
  delete: "badge-red",
};

// يتبع $ref داخل الملف نفسه (#/components/...).
function resolve(spec, node) {
  let current = node;
  for (let depth = 0; current?.$ref && depth < 10; depth += 1) {
    current = current.$ref
      .replace(/^#\//, "")
      .split("/")
      .reduce((value, key) => value?.[key], spec);
  }
  return current;
}

function schemaFields(spec, schema) {
  const resolved = resolve(spec, schema);
  if (!resolved?.properties) return [];
  const required = new Set(resolved.required || []);

  return Object.entries(resolved.properties).map(([name, field]) => {
    const value = resolve(spec, field) || {};
    const type = field.$ref
      ? field.$ref.split("/").at(-1)
      : Array.isArray(value.type)
        ? value.type.join(" | ")
        : value.type || (value.oneOf ? "oneOf" : "");
    return { name, type, required: required.has(name), note: value.description };
  });
}

function FieldList({ fields }) {
  if (fields.length === 0) return null;

  return (
    <ul className="mt-1 space-y-0.5 text-sm" dir="ltr">
      {fields.map((field) => (
        <li key={field.name}>
          <code>{field.name}</code>
          {field.required && <span className="text-red-600"> *</span>}
          <span className="text-muted"> {field.type}</span>
          {field.note && (
            <span className="text-muted" dir="rtl">
              {" "}
              — {field.note}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Operation({ spec, path, method, operation }) {
  const isPublic = Array.isArray(operation.security) && !operation.security.length;
  const parameters = (operation.parameters || []).map((parameter) =>
    resolve(spec, parameter),
  );
  const body = Object.entries(operation.requestBody?.content || {})[0];

  return (
    <details className="card card-pad">
      <summary className="flex cursor-pointer flex-wrap items-center gap-2">
        <span className={`badge ${METHOD_BADGES[method]}`} dir="ltr">
          {method.toUpperCase()}
        </span>
        <code dir="ltr" className="text-sm font-bold">
          {path}
        </code>
        <span className="text-sm">{operation.summary}</span>
        {isPublic && <span className="badge">بلا تسجيل دخول</span>}
      </summary>

      <div className="mt-3 space-y-3">
        {operation.description && (
          <p className="whitespace-pre-line text-sm">{operation.description}</p>
        )}

        {parameters.length > 0 && (
          <div>
            <h4 className="text-sm font-bold">المعاملات</h4>
            <FieldList
              fields={parameters.map((parameter) => ({
                name: `${parameter.name} (${parameter.in})`,
                type: resolve(spec, parameter.schema)?.type || "",
                required: parameter.required,
                note: parameter.description,
              }))}
            />
          </div>
        )}

        {body && (
          <div>
            <h4 className="text-sm font-bold">
              جسم الطلب <span dir="ltr">({body[0]})</span>
            </h4>
            <FieldList fields={schemaFields(spec, body[1].schema)} />
          </div>
        )}

        <div>
          <h4 className="text-sm font-bold">الردود</h4>
          <ul className="mt-1 space-y-1 text-sm">
            {Object.entries(operation.responses || {}).map(([status, response]) => {
              const resolved = resolve(spec, response) || {};
              const schema = resolved.content?.["application/json"]?.schema;
              const fields = status.startsWith("2") ? schemaFields(spec, schema) : [];
              return (
                <li key={status}>
                  <span className="badge" dir="ltr">
                    {status}
                  </span>{" "}
                  {resolved.description}
                  <FieldList fields={fields} />
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </details>
  );
}

export default async function ApiDocsPage() {
  if (!(await getAuthenticatedUserId())) {
    redirect("/login");
  }

  await connectDB();
  if (!(await getAdminUser())) {
    redirect("/dashboard");
  }

  const spec = await readOpenApiSpec();
  const operations = Object.entries(spec.paths || {}).flatMap(([path, item]) =>
    METHODS.filter((method) => item[method]).map((method) => ({
      path,
      method,
      operation: item[method],
    })),
  );

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <p className="eyebrow">للمديرين فقط</p>
      <h1 className="page-title">توثيق الـ API</h1>
      <p className="help mt-1">
        {operations.length} عملية يستخدمها تطبيق الجوال. الملف الكامل:{" "}
        <a className="link" href="/api/docs" dir="ltr">
          /api/docs
        </a>{" "}
        (OpenAPI {spec.openapi}).
      </p>
      <p className="mt-3 whitespace-pre-line text-sm">{spec.info?.description}</p>

      {(spec.tags || []).map((tag) => {
        const items = operations.filter(({ operation }) =>
          (operation.tags || []).includes(tag.name),
        );
        if (items.length === 0) return null;

        return (
          <section key={tag.name} className="mt-6">
            <h2 className="section-title">
              {tag.description}{" "}
              <span className="text-muted text-sm" dir="ltr">
                ({tag.name})
              </span>
            </h2>
            <div className="mt-2 space-y-2">
              {items.map((item) => (
                <Operation
                  key={`${item.method} ${item.path}`}
                  spec={spec}
                  {...item}
                />
              ))}
            </div>
          </section>
        );
      })}
    </main>
  );
}
