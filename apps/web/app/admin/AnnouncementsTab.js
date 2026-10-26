"use client";

import { useState } from "react";
import { formatDateTime, toLocalInputValue } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";
import { Action, Empty } from "./adminUi";

const emptyForm = {
  title: "",
  body: "",
  level: "info",
  endsAt: "",
  notify: false,
};

// إعلانات عامة تظهر شريطاً لكل المستخدمين، مع خيار إرسالها كإشعار أيضاً.
export default function AnnouncementsTab({ onToast }) {
  const { data, error, reload } = useApi("/api/admin/announcements");
  const [form, setForm] = useState(emptyForm);
  const [working, setWorking] = useState(false);

  async function send(method, body) {
    setWorking(true);

    try {
      const response = await fetch("/api/admin/announcements", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      onToast({
        message: result.message,
        type: response.ok ? "success" : "error",
      });

      if (response.ok) reload();
      return response.ok;
    } catch (requestError) {
      console.error(requestError);
      onToast({ message: "تعذر الاتصال بالخادم", type: "error" });
      return false;
    } finally {
      setWorking(false);
    }
  }

  async function publish(event) {
    event.preventDefault();

    const ok = await send("POST", {
      ...form,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
    });

    if (ok) setForm(emptyForm);
  }

  return (
    <div className="space-y-3">
      <form onSubmit={publish} className="card card-pad space-y-3">
        <h2 className="section-title">إعلان جديد</h2>
        <input
          value={form.title}
          onChange={(event) => setForm({ ...form, title: event.target.value })}
          placeholder="العنوان، مثلاً: صيانة مجدولة ليلة الجمعة"
          aria-label="عنوان الإعلان"
          maxLength={120}
          className="field"
          required
        />
        <textarea
          value={form.body}
          onChange={(event) => setForm({ ...form, body: event.target.value })}
          placeholder="التفاصيل (اختياري)"
          aria-label="نص الإعلان"
          maxLength={600}
          rows={3}
          className="field"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">النوع</span>
            <select
              value={form.level}
              onChange={(event) =>
                setForm({ ...form, level: event.target.value })
              }
              className="field"
            >
              <option value="info">معلومة</option>
              <option value="warning">تنبيه مهم</option>
            </select>
          </label>
          <label className="block">
            <span className="label">ينتهي في (اختياري)</span>
            <input
              type="datetime-local"
              value={form.endsAt}
              min={toLocalInputValue(new Date())}
              onChange={(event) =>
                setForm({ ...form, endsAt: event.target.value })
              }
              className="field"
            />
          </label>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={form.notify}
            onChange={(event) =>
              setForm({ ...form, notify: event.target.checked })
            }
          />
          أرسله أيضاً كإشعار لكل المستخدمين
        </label>
        <button disabled={working} className="btn btn-primary">
          نشر الإعلان
        </button>
      </form>

      {error && <p className="alert alert-error">{error}</p>}

      {data &&
        (data.announcements.length === 0 ? (
          <Empty text="لم تُنشر إعلانات بعد." />
        ) : (
          data.announcements.map((announcement) => {
            const live =
              announcement.active &&
              (!announcement.endsAt ||
                new Date(announcement.endsAt) > new Date());

            return (
              <div key={announcement._id} className="card card-pad">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`badge ${live ? "badge-green" : ""}`}>
                    {live ? "ظاهر الآن" : "منتهٍ"}
                  </span>
                  {announcement.level === "warning" && (
                    <span className="badge badge-amber">تنبيه مهم</span>
                  )}
                  <span className="text-sm text-muted">
                    {announcement.createdBy?.name} ·{" "}
                    {formatDateTime(announcement.createdAt)}
                    {announcement.endsAt &&
                      ` · حتى ${formatDateTime(announcement.endsAt)}`}
                  </span>
                </div>
                <p className="mt-2 font-bold">{announcement.title}</p>
                {announcement.body && (
                  <p className="mt-1 whitespace-pre-line text-sm text-muted">
                    {announcement.body}
                  </p>
                )}
                {live && (
                  <div className="mt-3">
                    <Action
                      danger
                      disabled={working}
                      label="إيقاف الإعلان"
                      onClick={() => send("PATCH", { id: announcement._id })}
                    />
                  </div>
                )}
              </div>
            );
          })
        ))}
    </div>
  );
}
