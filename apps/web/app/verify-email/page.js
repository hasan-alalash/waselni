"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/app/components/Icon";
import { useUser } from "@/app/components/UserProvider";
import { takePendingSignIn } from "@/app/lib/pendingSignIn";

const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<main className="page-auth" />}>
      <VerifyEmailForm />
    </Suspense>
  );
}

function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refreshUser } = useUser();
  const [email, setEmail] = useState(() => searchParams.get("email") || "");
  const [code, setCode] = useState("");
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  // رمز أُرسل للتو عند التسجيل، فيبدأ العدّ قبل السماح بطلب رمز آخر.
  // القادم من الدخول (send=1) لم يُرسل له رمز بعد، فيُطلب فور فتح الصفحة.
  const autoSend = searchParams.get("send") === "1";
  const [cooldown, setCooldown] = useState(autoSend ? 0 : RESEND_COOLDOWN_SECONDS);
  const autoSent = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) {
      return undefined;
    }

    const timer = window.setTimeout(
      () => setCooldown((seconds) => seconds - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus("loading");
    setError("");
    setInfo("");

    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        setStatus("idle");
        return;
      }

      setStatus("done");

      if (user) {
        await refreshUser();
        return;
      }

      // دخول تلقائي بعد التأكيد إلى الرئيسية؛ إن تعذر يذهب لصفحة الدخول.
      const pending = takePendingSignIn(email);
      if (pending) {
        const login = await fetch("/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pending),
        });

        if (login.ok) {
          window.dispatchEvent(new Event("waselni-auth-changed"));
          router.push("/");
          return;
        }
      }

      router.push("/login?verified=1");
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر الاتصال بالخادم");
      setStatus("idle");
    }
  }

  async function resend() {
    setError("");
    setInfo("");

    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();

      if (response.ok) {
        setInfo(data.message);
        setCooldown(RESEND_COOLDOWN_SECONDS);
      } else {
        setError(data.message);
      }
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر الاتصال بالخادم");
    }
  }

  useEffect(() => {
    if (!autoSend || autoSent.current || !email) return;
    autoSent.current = true;
    resend();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (status === "done" && user) {
    return (
      <main className="page-auth">
        <div className="card card-pad w-full max-w-md text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <Icon name="check" size={28} />
          </span>
          <h1 className="page-title mt-4">تم تأكيد بريدك</h1>
          <p className="page-subtitle">يمكنك الآن نشر الرحلات وحجز المقاعد.</p>
          <Link href="/dashboard" className="btn btn-primary btn-block mt-5">
            المتابعة إلى لوحة التحكم
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page-auth">
      <div className="card card-pad w-full max-w-md">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
          <Icon name="mail" size={24} />
        </span>
        <h1 className="page-title mt-3">تأكيد البريد الإلكتروني</h1>
        <p className="page-subtitle">
          أدخل الرمز المكوّن من 6 أرقام الذي أرسلناه إلى بريدك. الرمز صالح لمدة
          15 دقيقة.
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
              رمز التأكيد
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

          {error && <p className="alert alert-error">{error}</p>}
          {info && <p className="alert alert-success">{info}</p>}

          <button
            type="submit"
            disabled={status === "loading" || code.length !== 6}
            className="btn btn-primary btn-lg btn-block"
          >
            {status === "loading" ? "جاري التأكيد..." : "تأكيد البريد"}
          </button>
        </form>

        <div className="mt-4 text-center text-sm text-muted">
          لم يصلك الرمز؟ تحقق من مجلد الرسائل غير المرغوبة، أو{" "}
          <button
            type="button"
            onClick={resend}
            disabled={cooldown > 0 || !email}
            className="link disabled:text-muted disabled:no-underline"
          >
            {cooldown > 0 ? `أعد الإرسال بعد ${cooldown} ث` : "أعد إرسال الرمز"}
          </button>
        </div>
      </div>
    </main>
  );
}
