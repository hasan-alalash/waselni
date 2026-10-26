"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PasswordField from "@/app/components/PasswordField";
import { useUser } from "@/app/components/UserProvider";

// يطابق EMAIL_CODE_RESEND_COOLDOWN_MS في الخادم.
const RESEND_COOLDOWN_SECONDS = 60;

// يُظهر أول حرفين والنطاق فقط: ahmad@gmail.com ← ah***@gmail.com
function maskEmail(email) {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name.slice(0, 2)}***@${domain}`;
}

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
  const { user } = useUser() || {};
  const emailFromLink = searchParams.get("email") || "";
  const [email, setEmail] = useState(emailFromLink);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(
    emailFromLink ? RESEND_COOLDOWN_SECONDS : 0,
  );

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function handleResend() {
    setResending(true);
    setError("");
    setNotice("");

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

      setCode("");
      setNotice("أرسلنا رمزاً جديداً. الرمز السابق لم يعد صالحاً.");
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر إعادة إرسال الرمز");
    } finally {
      setResending(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");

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

      router.push(
        data.staysSignedIn ? "/profile?passwordChanged=1" : "/login?reset=1",
      );
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر استعادة كلمة المرور");
    } finally {
      setLoading(false);
    }
  }

  const changeEmailHref = `/forgot-password?email=${encodeURIComponent(email)}`;

  return (
    <main className="page-auth">
      <div className="card card-pad w-full max-w-md">
        <h1 className="page-title">تعيين كلمة مرور جديدة</h1>

        {emailFromLink ? (
          <div className="mt-3 rounded-xl bg-brand-soft p-3 text-center">
            <p className="text-sm text-muted">
              {user
                ? "أرسلنا رمزاً من 6 أرقام إلى بريد حسابك"
                : "إن كان هذا البريد مسجلاً فقد أرسلنا إليه رمزاً من 6 أرقام"}
            </p>
            <p className="font-bold" dir="ltr">
              {maskEmail(email)}
            </p>
            {!user && (
              <Link href={changeEmailHref} className="link text-sm">
                ليس بريدك؟ غيّر البريد
              </Link>
            )}
          </div>
        ) : (
          <p className="page-subtitle">
            أدخل بريدك والرمز الذي وصلك. الرمز صالح لمدة 15 دقيقة.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {!emailFromLink && (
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
          )}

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
            <p className="help">
              الرمز صالح لمدة 15 دقيقة. لم تجده؟ تحقق من مجلد الرسائل غير
              المرغوب فيها (Spam).
            </p>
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

          {notice && <p className="alert alert-success">{notice}</p>}
          {error && <p className="alert alert-error">{error}</p>}

          <button
            disabled={loading || code.length !== 6}
            className="btn btn-primary btn-lg btn-block"
          >
            {loading ? "جاري الحفظ..." : "حفظ كلمة المرور"}
          </button>
        </form>

        <div className="mt-5 space-y-2 text-center text-sm text-muted">
          <p>
            لم يصلك الرمز؟{" "}
            {email ? (
              <button
                type="button"
                onClick={handleResend}
                disabled={resending || cooldown > 0}
                className="link disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resending
                  ? "جاري الإرسال..."
                  : cooldown > 0
                    ? `أعد الإرسال بعد ${cooldown} ثانية`
                    : "أعد إرسال الرمز"}
              </button>
            ) : (
              <Link href="/forgot-password" className="link">
                اطلب رمزاً جديداً
              </Link>
            )}
          </p>
          {!user && (
            <p>
              ليس لديك حساب؟{" "}
              <Link href="/register" className="link">
                سجّل الآن
              </Link>
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
