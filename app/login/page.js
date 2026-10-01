"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Toast from "@/app/components/Toast";

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (response.ok) {
        window.dispatchEvent(new Event("waselni-auth-changed"));
        router.push("/dashboard");
      } else {
        setError(data.message);
      }
    } catch (error) {
      console.error(error);
      setError("تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 py-10">
      <Toast message={error} onClose={() => setError("")} />
      <div className="surface w-full max-w-md p-6 sm:p-8">
        <p className="text-sm font-bold text-teal-700">مرحباً بعودتك</p>
        <h1 className="mt-2 text-3xl font-black text-slate-950">
          تسجيل الدخول
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            name="email"
            placeholder="البريد الإلكتروني"
            value={form.email}
            onChange={handleChange}
            className="field w-full"
          />

          <input
            type="password"
            name="password"
            placeholder="كلمة المرور"
            value={form.password}
            onChange={handleChange}
            className="field w-full"
          />

          <button
            type="submit"
            disabled={loading}
            className="btn-brand w-full rounded-xl p-3 font-bold disabled:opacity-50"
          >
            {loading ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}
          </button>
        </form>
        <div className="my-5 flex items-center gap-3 text-sm text-gray-400">
          <span className="h-px flex-1 bg-gray-200" />
          <span>أو</span>
          <span className="h-px flex-1 bg-gray-200" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => signIn("google", { callbackUrl: "/oauth/complete" })}
            className="rounded-xl border border-slate-200 px-4 py-3 text-center font-bold hover:border-teal-300 hover:bg-teal-50"
          >
            المتابعة عبر Google
          </button>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          تتطلب Google إعداد مفاتيح OAuth في ملف البيئة.
        </p>
        <Link
          href="/forgot-password"
          className="mt-4 block text-sm font-bold text-blue-600 hover:underline"
        >
          نسيت كلمة المرور؟
        </Link>
        <p className="mt-4 text-center text-sm text-gray-600">
          ليس لديك حساب؟{" "}
          <Link
            href="/register"
            className="font-bold text-blue-600 hover:underline"
          >
            إنشاء حساب
          </Link>
        </p>
      </div>
    </main>
  );
}
