"use client";

import { rememberPendingSignIn } from "@/app/lib/pendingSignIn";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Toast from "@/app/components/Toast";
import GoogleMark from "@/app/components/GoogleMark";
import PasswordField from "@/app/components/PasswordField";
import { EMAIL_VERIFICATION_REQUIRED } from "@/app/lib/features";

function getPasswordStrength(password) {
  if (!password) return null;
  if (password.length < 8) return { label: "ضعيفة", level: 1 };
  if (password.length >= 12 && /\d/.test(password) && /\D/.test(password)) {
    return { label: "قوية", level: 3 };
  }
  return { label: "متوسطة", level: 2 };
}

const strengthColors = ["", "bg-red-500", "bg-amber-500", "bg-emerald-500"];

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    gender: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const strength = getPasswordStrength(form.password);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.gender) {
      setError("اختر الجنس");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("تأكيد كلمة المرور غير مطابق");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone,
          gender: form.gender,
          password: form.password,
        }),
      });
      const data = await response.json();

      if (response.ok && data.verificationRequired) {
        rememberPendingSignIn({
          email: form.email.trim(),
          password: form.password,
        });
        router.push(
          `/verify-email?email=${encodeURIComponent(form.email.trim())}`,
        );
      } else if (response.ok) {
        window.dispatchEvent(new Event("waselni-auth-changed"));
        router.push("/dashboard");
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
        <p className="eyebrow">انضم إلى وصلني</p>
        <h1 className="page-title">إنشاء حساب</h1>
        {EMAIL_VERIFICATION_REQUIRED && (
          <p className="page-subtitle">
            سنرسل رمز تأكيد إلى بريدك الإلكتروني بعد التسجيل.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="name" className="label">
              الاسم الكامل
            </label>
            <input
              id="name"
              type="text"
              name="name"
              autoComplete="name"
              value={form.name}
              onChange={handleChange}
              className="field"
              required
            />
          </div>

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
            <label htmlFor="phone" className="label">
              رقم الهاتف{" "}
              <span className="font-medium text-muted">(اختياري)</span>
            </label>
            <input
              id="phone"
              type="tel"
              name="phone"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              value={form.phone}
              onChange={handleChange}
              className="field text-start"
            />
          </div>

          <fieldset>
            <legend className="label">الجنس</legend>
            <div className="grid grid-cols-2 gap-2">
              {[
                ["male", "ذكر"],
                ["female", "أنثى"],
              ].map(([value, label]) => (
                <label
                  key={value}
                  className={`chip justify-center ${form.gender === value ? "chip-active" : ""}`}
                >
                  <input
                    type="radio"
                    name="gender"
                    value={value}
                    checked={form.gender === value}
                    onChange={handleChange}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
            <p className="help">
              يُستخدم لإتاحة الرحلات النسائية ولا يمكن تغييره لاحقاً.
            </p>
          </fieldset>

          <div>
            <label htmlFor="password" className="label">
              كلمة المرور
            </label>
            <PasswordField
              id="password"
              name="password"
              autoComplete="new-password"
              value={form.password}
              onChange={handleChange}
              minLength={8}
              required
            />
            {strength ? (
              <div className="mt-2 flex items-center gap-2">
                <div className="flex flex-1 gap-1" aria-hidden="true">
                  {[1, 2, 3].map((level) => (
                    <span
                      key={level}
                      className={`h-1.5 flex-1 rounded-full ${level <= strength.level ? strengthColors[strength.level] : "bg-slate-200"}`}
                    />
                  ))}
                </div>
                <span className="text-xs font-bold text-muted">
                  {strength.label}
                </span>
              </div>
            ) : (
              <p className="help">8 أحرف على الأقل.</p>
            )}
          </div>

          <div>
            <label htmlFor="confirmPassword" className="label">
              تأكيد كلمة المرور
            </label>
            <PasswordField
              id="confirmPassword"
              name="confirmPassword"
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={handleChange}
              minLength={8}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-lg btn-block"
          >
            {loading ? "جاري إنشاء الحساب..." : "إنشاء حساب"}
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
          إنشاء حساب عبر Google
        </button>

        <p className="mt-4 text-center text-xs text-muted">
          بإنشائك حساباً توافق على{" "}
          <Link href="/terms" className="link">
            شروط الاستخدام
          </Link>{" "}
          و
          <Link href="/privacy" className="link">
            سياسة الخصوصية
          </Link>
          ، وتؤكد أن عمرك 18 عاماً أو أكثر.
        </p>

        <p className="mt-5 text-center text-sm text-muted">
          لديك حساب؟{" "}
          <Link href="/login" className="link">
            تسجيل الدخول
          </Link>
        </p>
      </div>
    </main>
  );
}
