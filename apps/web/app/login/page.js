"use client";

import { rememberPendingSignIn } from "@/app/lib/pendingSignIn";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import Toast from "@/app/components/Toast";
import GoogleMark from "@/app/components/GoogleMark";
import PasswordField from "@/app/components/PasswordField";

const notices = {
  registered: "تم إنشاء حسابك. سجّل الدخول للمتابعة.",
  verified: "تم تأكيد بريدك الإلكتروني. سجّل الدخول للمتابعة.",
  reset: "تم تغيير كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="page-auth" />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const notice = Object.keys(notices).find((key) => searchParams.get(key));
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();

      if (response.ok) {
        window.dispatchEvent(new Event("waselni-auth-changed"));
        router.push("/dashboard");
      } else if (data.code === "EMAIL_NOT_VERIFIED") {
        // حساب لم يُؤكد بريده: إلى شاشة الرمز مع طلب رمز جديد تلقائياً.
        rememberPendingSignIn({ email: form.email.trim(), password: form.password });
        router.push(`/verify-email?email=${encodeURIComponent(form.email)}&send=1`);
      } else {
        setError(data.message);
      }
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-auth">
      <Toast message={error} onClose={() => setError("")} />
      <div className="card card-pad w-full max-w-md">
        <p className="eyebrow">مرحباً بعودتك</p>
        <h1 className="page-title">تسجيل الدخول</h1>

        {notice && (
          <p className="alert alert-success mt-4">{notices[notice]}</p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="email" className="label">
              البريد الإلكتروني
            </label>
            <input
              id="email"
              type="email"
              name="email"
              inputMode="email"
              autoComplete="email"
              dir="ltr"
              placeholder="name@example.com"
              value={form.email}
              onChange={handleChange}
              className="field text-start"
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="label">
                كلمة المرور
              </label>
              <Link href="/forgot-password" className="link mb-1.5 text-sm">
                نسيت كلمة المرور؟
              </Link>
            </div>
            <PasswordField
              id="password"
              name="password"
              autoComplete="current-password"
              value={form.password}
              onChange={handleChange}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-lg btn-block"
          >
            {loading ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-sm text-muted">
          <span className="divider flex-1" />
          <span>أو</span>
          <span className="divider flex-1" />
        </div>

        <button
          type="button"
          onClick={() => signIn("google", { callbackUrl: "/oauth/complete" })}
          className="btn btn-secondary btn-block"
        >
          <GoogleMark />
          المتابعة عبر Google
        </button>

        <p className="mt-5 text-center text-sm text-muted">
          ليس لديك حساب؟{" "}
          <Link href="/register" className="link">
            إنشاء حساب
          </Link>
        </p>
      </div>
    </main>
  );
}
