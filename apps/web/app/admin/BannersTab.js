"use client";

import { useRef, useState } from "react";
import { formatDateTime, toLocalInputValue } from "@waselni/shared/format";
import {
  BANNER_INTERVAL_MAX,
  BANNER_INTERVAL_MIN,
  BANNER_THEMES,
} from "@waselni/shared/validation";
import { useApi } from "@/app/lib/useApi";
import { Action, Empty } from "./adminUi";
import ImageCropper from "./ImageCropper";

const emptyForm = {
  title: "",
  subtitle: "",
  sponsor: "",
  ctaLabel: "",
  linkUrl: "",
  theme: "blue",
  order: 0,
  imageUrl: "",
  startsAt: "",
  endsAt: "",
};

// ألوان المعاينة، نفس تدرجات التطبيق (apps/mobile/src/components/HeroCarousel.js).
const THEME_GRADIENTS = {
  blue: ["#0c2461", "#1747b8"],
  amber: ["#b45309", "#f59e0b"],
  green: ["#065f46", "#10b981"],
  purple: ["#4c1d95", "#7c3aed"],
  dark: ["#111827", "#374151"],
};

function status(banner) {
  const now = Date.now();

  if (!banner.active) return ["موقوفة", ""];
  if (banner.endsAt && new Date(banner.endsAt) <= now) return ["منتهية", ""];
  if (banner.startsAt && new Date(banner.startsAt) > now) return ["مجدولة", "badge-amber"];
  return ["ظاهرة الآن", "badge-green"];
}

function Preview({ form }) {
  const [from, to] = THEME_GRADIENTS[form.theme] || THEME_GRADIENTS.blue;

  return (
    <div
      className="relative overflow-hidden rounded-2xl p-4 text-white"
      style={{
        minHeight: 130,
        background: form.imageUrl
          ? `linear-gradient(rgba(12,36,97,.35), rgba(12,36,97,.75)), url(${form.imageUrl}) center/cover`
          : `linear-gradient(135deg, ${from}, ${to})`,
      }}
    >
      {form.sponsor && (
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold">
          إعلان · {form.sponsor}
        </span>
      )}
      <p className="mt-2 text-xl font-extrabold">{form.title || "عنوان الشريحة"}</p>
      {form.subtitle && <p className="mt-1 text-sm opacity-90">{form.subtitle}</p>}
      {form.ctaLabel && (
        <span className="mt-3 inline-block rounded-full bg-white px-3 py-1 text-sm font-bold text-slate-900">
          {form.ctaLabel}
        </span>
      )}
    </div>
  );
}

// الشريط الإعلاني في رئيسية التطبيق: شرائح بصور وإعلانات شركات تتبدل تلقائياً
// بالمدة التي تحددها هنا.
export default function BannersTab({ onToast }) {
  const { data, error, reload } = useApi("/api/admin/banners");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [interval, setInterval] = useState("");
  const [working, setWorking] = useState(false);
  const fileInput = useRef(null);
  // الملف المختار ينتظر القص والتكبير قبل الرفع.
  const [cropFile, setCropFile] = useState(null);

  const intervalValue = interval === "" ? data?.intervalSeconds ?? 5 : interval;

  async function send(url, method, body, { json = true } = {}) {
    setWorking(true);

    try {
      const response = await fetch(url, {
        method,
        ...(json
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : { body }),
      });
      const result = await response.json();

      if (result.message) {
        onToast({ message: result.message, type: response.ok ? "success" : "error" });
      }

      return response.ok ? result : null;
    } catch (requestError) {
      console.error(requestError);
      onToast({ message: "تعذر الاتصال بالخادم", type: "error" });
      return null;
    } finally {
      setWorking(false);
    }
  }

  async function saveInterval() {
    const result = await send("/api/admin/banners/settings", "PUT", {
      intervalSeconds: Number(intervalValue),
    });

    if (result) {
      setInterval("");
      reload();
    }
  }

  function chooseImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) setCropFile(file);
  }

  async function uploadImage(file) {
    setCropFile(null);

    const body = new FormData();
    body.append("file", file);
    const result = await send("/api/admin/banners/image", "POST", body, { json: false });

    if (result?.imageUrl) {
      setForm((current) => ({ ...current, imageUrl: result.imageUrl }));
    }
  }

  async function submit(event) {
    event.preventDefault();

    const payload = {
      ...form,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
    };
    const result = editingId
      ? await send("/api/admin/banners", "PATCH", { ...payload, id: editingId })
      : await send("/api/admin/banners", "POST", payload);

    if (result) {
      setForm(emptyForm);
      setEditingId("");
      reload();
    }
  }

  function edit(banner) {
    setEditingId(banner._id);
    setForm({
      title: banner.title || "",
      subtitle: banner.subtitle || "",
      sponsor: banner.sponsor || "",
      ctaLabel: banner.ctaLabel || "",
      linkUrl: banner.linkUrl || "",
      theme: banner.theme || "blue",
      order: banner.order ?? 0,
      imageUrl: banner.imageUrl || "",
      startsAt: toLocalInputValue(banner.startsAt),
      endsAt: toLocalInputValue(banner.endsAt),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggle(banner) {
    if (await send("/api/admin/banners", "PATCH", { id: banner._id, active: !banner.active })) {
      reload();
    }
  }

  async function remove(banner) {
    if (!window.confirm("حذف هذه الشريحة نهائياً؟")) return;

    if (await send("/api/admin/banners", "DELETE", { id: banner._id })) {
      if (editingId === banner._id) {
        setEditingId("");
        setForm(emptyForm);
      }
      reload();
    }
  }

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  return (
    <div className="space-y-3">
      <div className="card card-pad space-y-3">
        <h2 className="section-title">مدة ظهور كل شريحة</h2>
        <p className="text-sm text-muted">
          الشريحة الأولى دائماً هي ترحيب وصلني، وبعدها شرائحك بالترتيب. تتبدل تلقائياً
          بهذه المدة عند كل المستخدمين.
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="label">بالثواني ({BANNER_INTERVAL_MIN} إلى {BANNER_INTERVAL_MAX})</span>
            <input
              type="number"
              min={BANNER_INTERVAL_MIN}
              max={BANNER_INTERVAL_MAX}
              value={intervalValue}
              onChange={(event) => setInterval(event.target.value)}
              className="field w-32"
            />
          </label>
          <button type="button" onClick={saveInterval} disabled={working} className="btn btn-primary">
            حفظ المدة
          </button>
        </div>
      </div>

      {cropFile && (
        <ImageCropper
          file={cropFile}
          onDone={uploadImage}
          onUseOriginal={() => uploadImage(cropFile)}
          onCancel={() => setCropFile(null)}
        />
      )}

      <form onSubmit={submit} className="card card-pad space-y-3">
        <h2 className="section-title">{editingId ? "تعديل الشريحة" : "شريحة جديدة"}</h2>

        <Preview form={form} />

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={chooseImage}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={working}
            className="btn btn-secondary btn-sm"
          >
            {form.imageUrl ? "تغيير الصورة" : "رفع صورة (اختياري)"}
          </button>
          {form.imageUrl && (
            <button
              type="button"
              onClick={() => setForm({ ...form, imageUrl: "" })}
              className="btn btn-danger-outline btn-sm"
            >
              إزالة الصورة
            </button>
          )}
          <span className="text-xs text-muted">الأفضل صورة أفقية عريضة، حتى 5MB</span>
        </div>

        <input
          value={form.title}
          onChange={set("title")}
          placeholder="العنوان، مثلاً: خصم 20% على أول رحلة"
          aria-label="عنوان الشريحة"
          maxLength={80}
          className="field"
        />
        <textarea
          value={form.subtitle}
          onChange={set("subtitle")}
          placeholder="نص قصير تحت العنوان (اختياري)"
          aria-label="نص الشريحة"
          maxLength={200}
          rows={2}
          className="field"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">اسم الشركة المعلِنة (يُعلِّمها «إعلان»)</span>
            <input value={form.sponsor} onChange={set("sponsor")} maxLength={60} className="field" />
          </label>
          <label className="block">
            <span className="label">نص الزر (اختياري)</span>
            <input value={form.ctaLabel} onChange={set("ctaLabel")} maxLength={24} placeholder="مثلاً: اعرف أكثر" className="field" />
          </label>
          <label className="block sm:col-span-2">
            <span className="label">الرابط عند الضغط (اختياري، https فقط)</span>
            <input
              value={form.linkUrl}
              onChange={set("linkUrl")}
              placeholder="https://example.com"
              dir="ltr"
              className="field"
            />
          </label>
          <label className="block">
            <span className="label">اللون (بلا صورة)</span>
            <select value={form.theme} onChange={set("theme")} className="field">
              {Object.entries(BANNER_THEMES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">الترتيب (الأصغر أولاً)</span>
            <input type="number" min={0} max={999} value={form.order} onChange={set("order")} className="field" />
          </label>
          <label className="block">
            <span className="label">يبدأ في (اختياري)</span>
            <input type="datetime-local" value={form.startsAt} onChange={set("startsAt")} className="field" />
          </label>
          <label className="block">
            <span className="label">ينتهي في (اختياري)</span>
            <input
              type="datetime-local"
              value={form.endsAt}
              min={toLocalInputValue(new Date())}
              onChange={set("endsAt")}
              className="field"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button disabled={working} className="btn btn-primary">
            {editingId ? "حفظ التعديل" : "إضافة الشريحة"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId("");
                setForm(emptyForm);
              }}
              className="btn btn-secondary"
            >
              إلغاء التعديل
            </button>
          )}
        </div>
      </form>

      {error && <p className="alert alert-error">{error}</p>}

      {data &&
        (data.banners.length === 0 ? (
          <Empty text="لا شرائح بعد. يظهر ترحيب وصلني وحده." />
        ) : (
          data.banners.map((banner) => {
            const [label, tone] = status(banner);

            return (
              <div key={banner._id} className="card card-pad space-y-2">
                <Preview form={banner} />
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span className={`badge ${tone}`}>{label}</span>
                  <span>الترتيب {banner.order}</span>
                  {banner.startsAt && <span>من {formatDateTime(banner.startsAt)}</span>}
                  {banner.endsAt && <span>حتى {formatDateTime(banner.endsAt)}</span>}
                  {banner.linkUrl && <span dir="ltr">{banner.linkUrl}</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Action label="تعديل" disabled={working} onClick={() => edit(banner)} />
                  <Action
                    label={banner.active ? "إيقاف" : "تفعيل"}
                    disabled={working}
                    onClick={() => toggle(banner)}
                  />
                  <Action danger label="حذف" disabled={working} onClick={() => remove(banner)} />
                </div>
              </div>
            );
          })
        ))}
    </div>
  );
}
