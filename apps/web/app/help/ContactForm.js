"use client";

import { useState } from "react";
import { useUser } from "@/app/components/UserProvider";
import { SUPPORT_CATEGORIES } from "@waselni/shared/validation";

export default function ContactForm() {
  const { user } = useUser();
  const [form, setForm] = useState({
    name: "",
    email: "",
    category: "other",
    message: "",
  });
  const [status, setStatus] = useState({ type: "", message: "" });
  const [sending, setSending] = useState(false);

  function set(name) {
    return (event) => setForm({ ...form, [name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSending(true);
    setStatus({ type: "", message: "" });

    try {
      const response = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      setStatus({
        type: response.ok ? "success" : "error",
        message: data.message,
      });

      if (response.ok) {
        setForm({ ...form, message: "" });
      }
    } catch (error) {
      console.error(error);
      setStatus({ type: "error", message: "تعذر الاتصال بالخادم" });
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card card-pad space-y-3">
      {user ? (
        <p className="text-sm text-muted">
          سنرد على بريدك المسجّل: <b dir="ltr">{user.email}</b>
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="support-name" className="label">
              الاسم
            </label>
            <input
              id="support-name"
              value={form.name}
              onChange={set("name")}
              autoComplete="name"
              maxLength={80}
              className="field"
              required
            />
          </div>
          <div>
            <label htmlFor="support-email" className="label">
              البريد الإلكتروني
            </label>
            <input
              id="support-email"
              type="email"
              value={form.email}
              onChange={set("email")}
              autoComplete="email"
              dir="ltr"
              className="field text-start"
              required
            />
          </div>
        </div>
      )}

      <div>
        <label htmlFor="support-category" className="label">
          الموضوع
        </label>
        <select
          id="support-category"
          value={form.category}
          onChange={set("category")}
          className="field"
        >
          {Object.entries(SUPPORT_CATEGORIES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {form.category === "safety" && (
        <p className="alert alert-warning">
          إن كنت في خطر الآن فاتصل بالطوارئ 112 أولاً، ثم راسلنا.
        </p>
      )}

      <div>
        <label htmlFor="support-message" className="label">
          رسالتك
        </label>
        <textarea
          id="support-message"
          value={form.message}
          onChange={set("message")}
          rows={5}
          maxLength={2000}
          placeholder="اشرح المشكلة، واذكر الرحلة أو الحجز إن وُجد."
          className="field"
          required
        />
      </div>

      {status.message && (
        <p
          className={`alert ${status.type === "success" ? "alert-success" : "alert-error"}`}
          role="status"
        >
          {status.message}
        </p>
      )}

      <button disabled={sending} className="btn btn-primary">
        {sending ? "جاري الإرسال..." : "إرسال"}
      </button>
    </form>
  );
}
