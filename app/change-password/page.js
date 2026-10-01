"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Toast from "@/app/components/Toast";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      router.push("/profile?passwordChanged=1");
    } catch (error) {
      console.error(error);
      setError("تعذر تغيير كلمة المرور");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
      <Toast message={error} onClose={() => setError("")} />
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow sm:p-8"
      >
        <h1 className="text-2xl font-bold">تغيير كلمة المرور</h1>
        <input
          type="password"
          placeholder="كلمة المرور الحالية"
          value={form.currentPassword}
          onChange={(event) =>
            setForm({ ...form, currentPassword: event.target.value })
          }
          className="w-full rounded-lg border p-3"
          required
        />
        <input
          type="password"
          placeholder="كلمة المرور الجديدة"
          value={form.newPassword}
          onChange={(event) =>
            setForm({ ...form, newPassword: event.target.value })
          }
          className="w-full rounded-lg border p-3"
          minLength={8}
          required
        />
        <button
          disabled={loading}
          className="w-full rounded-lg bg-black p-3 text-white disabled:opacity-50"
        >
          {loading ? "جاري الحفظ..." : "تغيير كلمة المرور"}
        </button>
      </form>
    </main>
  );
}
