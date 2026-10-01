"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/app/components/Icon";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      router.push(`/reset-password?email=${encodeURIComponent(email.trim())}`);
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر معالجة الطلب");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-auth">
      <div className="card card-pad w-full max-w-md">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
          <Icon name="lock" size={24} />
        </span>
        <h1 className="page-title mt-3">استعادة كلمة المرور</h1>
        <p className="page-subtitle">
          أدخل بريدك الإلكتروني وسنرسل لك رمزاً من 6 أرقام لتعيين كلمة مرور
          جديدة.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="email" className="label">
              البريد الإلكتروني
            </label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              dir="ltr"
              placeholder="name@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="field text-start"
              required
            />
          </div>

          {error && <p className="alert alert-error">{error}</p>}

          <button
            disabled={loading}
            className="btn btn-primary btn-lg btn-block"
          >
            {loading ? "جاري الإرسال..." : "إرسال الرمز"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          تذكرت كلمة المرور؟{" "}
          <Link href="/login" className="link">
            تسجيل الدخول
          </Link>
        </p>
      </div>
    </main>
  );
}
