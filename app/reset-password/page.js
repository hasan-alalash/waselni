"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PasswordField from "@/app/components/PasswordField";

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="page-auth" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [email, setEmail] = useState(() => searchParams.get("email") || "");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, newPassword }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      router.push("/login?reset=1");
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر استعادة كلمة المرور");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-auth">
      <div className="card card-pad w-full max-w-md">
        <h1 className="page-title">تعيين كلمة مرور جديدة</h1>
        <p className="page-subtitle">
          إذا كان البريد مسجلاً فقد أرسلنا إليه رمزاً من 6 أرقام صالحاً لمدة 15
          دقيقة.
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
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="field text-start"
              required
            />
          </div>

          <div>
            <label htmlFor="code" className="label">
              رمز الاستعادة
            </label>
            <input
              id="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className="field code-input"
              required
            />
          </div>

          <div>
            <label htmlFor="newPassword" className="label">
              كلمة المرور الجديدة
            </label>
            <PasswordField
              id="newPassword"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              minLength={8}
              required
            />
            <p className="help">8 أحرف على الأقل.</p>
          </div>

          {error && <p className="alert alert-error">{error}</p>}

          <button
            disabled={loading || code.length !== 6}
            className="btn btn-primary btn-lg btn-block"
          >
            {loading ? "جاري الحفظ..." : "حفظ كلمة المرور"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          لم يصلك الرمز؟{" "}
          <Link href="/forgot-password" className="link">
            اطلب رمزاً جديداً
          </Link>
        </p>
      </div>
    </main>
  );
}
