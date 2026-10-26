"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import PasswordField from "@/app/components/PasswordField";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      router.push("/profile?passwordChanged=1");
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر تغيير كلمة المرور");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-auth">
      <div className="card card-pad w-full max-w-md">
        <h1 className="page-title">تغيير كلمة المرور</h1>
        <p className="page-subtitle">
          سيُسجَّل خروج حسابك من الأجهزة الأخرى بعد التغيير.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="currentPassword" className="label">
              كلمة المرور الحالية
            </label>
            <PasswordField
              id="currentPassword"
              autoComplete="current-password"
              value={form.currentPassword}
              onChange={(event) =>
                setForm({ ...form, currentPassword: event.target.value })
              }
              required
            />
            <Link
              href="/forgot-password"
              className="link mt-1 inline-block text-sm"
            >
              نسيت كلمة المرور الحالية؟
            </Link>
          </div>

          <div>
            <label htmlFor="newPassword" className="label">
              كلمة المرور الجديدة
            </label>
            <PasswordField
              id="newPassword"
              autoComplete="new-password"
              value={form.newPassword}
              onChange={(event) =>
                setForm({ ...form, newPassword: event.target.value })
              }
              minLength={8}
              required
            />
            <p className="help">8 أحرف على الأقل.</p>
          </div>

          {error && <p className="alert alert-error">{error}</p>}

          <button
            disabled={loading}
            className="btn btn-primary btn-lg btn-block"
          >
            {loading ? "جاري الحفظ..." : "تغيير كلمة المرور"}
          </button>
        </form>
      </div>
    </main>
  );
}
