"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Toast from "@/app/components/Toast";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const passwordStrength = useMemo(() => {
    if (!form.password) return "";
    if (form.password.length < 8) return "ضعيفة";
    if (form.password.length >= 12 && /\d/.test(form.password)) return "قوية";
    return "متوسطة";
  }, [form.password]);

  function handleChange(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value,
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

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
          password: form.password,
        }),
      });
      const data = await response.json();

      if (response.ok) {
        router.push("/login?registered=1");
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
    <main className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 py-10">
      <Toast message={error} onClose={() => setError("")} />
      <div className="surface w-full max-w-md p-6 sm:p-8">
        <p className="text-sm font-bold text-teal-700">انضم إلى وصلني</p>
        <h1 className="mt-2 text-3xl font-black text-slate-950">إنشاء حساب</h1>
        <p className="mt-2 text-sm text-gray-600">
          رقم الهاتف اختياري حالياً ولا يحتاج إلى توثيق.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="text"
            name="name"
            placeholder="الاسم"
            value={form.name}
            onChange={handleChange}
            className="field w-full"
            required
          />
          <input
            type="email"
            name="email"
            placeholder="البريد الإلكتروني"
            value={form.email}
            onChange={handleChange}
            className="field w-full"
            required
          />
          <input
            type="tel"
            name="phone"
            placeholder="رقم الهاتف - اختياري"
            value={form.phone}
            onChange={handleChange}
            className="field w-full"
          />
          <div>
            <input
              type="password"
              name="password"
              placeholder="كلمة المرور - 8 أحرف على الأقل"
              value={form.password}
              onChange={handleChange}
              className="field w-full"
              minLength={8}
              required
            />
            {passwordStrength && (
              <p className="mt-1 text-sm text-gray-500">
                قوة كلمة المرور: {passwordStrength}
              </p>
            )}
          </div>
          <input
            type="password"
            name="confirmPassword"
            placeholder="تأكيد كلمة المرور"
            value={form.confirmPassword}
            onChange={handleChange}
            className="field w-full"
            minLength={8}
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="btn-brand w-full rounded-xl p-3 font-bold disabled:opacity-50"
          >
            {loading ? "جاري إنشاء الحساب..." : "إنشاء حساب"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-sm text-gray-400">
          <span className="h-px flex-1 bg-gray-200" />
          <span>أو</span>
          <span className="h-px flex-1 bg-gray-200" />
        </div>

        <button
          type="button"
          onClick={() => signIn("google", { callbackUrl: "/oauth/complete" })}
          className="w-full rounded-xl border border-slate-200 px-4 py-3 text-center font-bold hover:border-teal-300 hover:bg-teal-50"
        >
          إنشاء حساب عبر Google
        </button>

        <p className="mt-5 text-center text-sm text-gray-600">
          لديك حساب؟{" "}
          <Link
            href="/login"
            className="font-bold text-blue-600 hover:underline"
          >
            تسجيل الدخول
          </Link>
        </p>
      </div>
    </main>
  );
}
