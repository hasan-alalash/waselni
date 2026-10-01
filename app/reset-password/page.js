"use client";

import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Toast from "@/app/components/Toast";

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          جاري التحميل...
        </main>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [token, setToken] = useState(() => searchParams.get("token") || "");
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
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      router.push("/login?reset=1");
    } catch (error) {
      console.error(error);
      setError("تعذر استعادة كلمة المرور");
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
        <h1 className="text-2xl font-bold">تعيين كلمة مرور جديدة</h1>
        <input
          value={token}
          onChange={(event) => setToken(event.target.value)}
          placeholder="رمز الاستعادة"
          className="w-full rounded-lg border p-3"
          required
        />
        <input
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          placeholder="كلمة المرور الجديدة"
          minLength={8}
          className="w-full rounded-lg border p-3"
          required
        />
        <button
          disabled={loading}
          className="w-full rounded-lg bg-black p-3 text-white disabled:opacity-50"
        >
          {loading ? "جاري الحفظ..." : "حفظ كلمة المرور"}
        </button>
      </form>
    </main>
  );
}
