"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/app/components/Icon";
import { useUser } from "@/app/components/UserProvider";

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<main className="page-auth" />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}

function ForgotPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useUser() || {};
  const [typedEmail, setTypedEmail] = useState(
    () => searchParams.get("email") || "",
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // المستخدم المسجّل يستعيد كلمة مرور حسابه هو فقط، فلا يكتب بريداً آخر.
  const email = user?.email || typedEmail;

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

        {user ? (
          <p className="page-subtitle">
            سنرسل رمزاً من 6 أرقام إلى بريد حسابك لتعيين كلمة مرور جديدة دون
            الحاجة إلى كلمة المرور الحالية.
          </p>
        ) : (
          <p className="page-subtitle">
            أدخل بريدك الإلكتروني وسنرسل لك رمزاً من 6 أرقام لتعيين كلمة مرور
            جديدة.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {user ? (
            <div className="rounded-xl bg-brand-soft p-3 text-center">
              <p className="text-sm text-muted">سيصل الرمز إلى</p>
              <p className="font-bold" dir="ltr">
                {user.email}
              </p>
            </div>
          ) : (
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
                value={typedEmail}
                onChange={(event) => setTypedEmail(event.target.value)}
                className="field text-start"
                required
              />
            </div>
          )}

          {error && <p className="alert alert-error">{error}</p>}

          <button
            disabled={loading || !email}
            className="btn btn-primary btn-lg btn-block"
          >
            {loading ? "جاري الإرسال..." : "إرسال الرمز"}
          </button>
        </form>

        {user ? (
          <p className="mt-5 text-center text-sm text-muted">
            تتذكر كلمة المرور الحالية؟{" "}
            <Link href="/change-password" className="link">
              غيّرها مباشرة
            </Link>
          </p>
        ) : (
          <p className="mt-5 text-center text-sm text-muted">
            تذكرت كلمة المرور؟{" "}
            <Link href="/login" className="link">
              تسجيل الدخول
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}
