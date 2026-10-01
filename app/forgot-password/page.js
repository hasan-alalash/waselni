"use client";

import Link from "next/link";
import { useState } from "react";
import Toast from "@/app/components/Toast";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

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

      setMessage(data.message);
      setResetToken(data.resetToken || "");
    } catch (error) {
      console.error(error);
      setError("تعذر معالجة الطلب");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
      <Toast
        message={error || message}
        type={error ? "error" : "success"}
        onClose={() => {
          setError("");
          setMessage("");
        }}
      />
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow sm:p-8"
      >
        <h1 className="text-2xl font-bold">استعادة كلمة المرور</h1>
        <p className="text-sm text-gray-600">
          أدخل بريدك الإلكتروني لبدء الاستعادة.
        </p>
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="البريد الإلكتروني"
          className="w-full rounded-lg border p-3"
          required
        />
        <button
          disabled={loading}
          className="w-full rounded-lg bg-black p-3 text-white disabled:opacity-50"
        >
          {loading ? "جاري المعالجة..." : "إرسال طلب الاستعادة"}
        </button>
        {resetToken && (
          <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            وضع التطوير:{" "}
            <Link
              href={`/reset-password?token=${resetToken}`}
              className="font-bold underline"
            >
              فتح صفحة تعيين كلمة المرور
            </Link>
          </div>
        )}
      </form>
    </main>
  );
}
