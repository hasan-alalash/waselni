"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Toast from "@/app/components/Toast";
import PageSkeleton from "@/app/components/PageSkeleton";

export default function OAuthCompletePage() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    async function exchangeSession() {
      try {
        const response = await fetch("/api/auth/oauth-exchange", {
          method: "POST",
        });
        const data = await response.json();

        if (!response.ok) {
          setError(data.message);
          return;
        }

        window.dispatchEvent(new Event("waselni-auth-changed"));
        router.replace("/dashboard");
      } catch (requestError) {
        console.error(requestError);
        setError("تعذر إكمال تسجيل الدخول الاجتماعي");
      }
    }

    exchangeSession();
  }, [router]);

  return (
    <main className="bg-[var(--background)] px-4">
      <Toast message={error} onClose={() => setError("")} />
      {error ? (
        <div className="flex min-h-screen items-center justify-center text-red-600">
          حدث خطأ أثناء تسجيل الدخول
        </div>
      ) : (
        <PageSkeleton variant="detail" />
      )}
    </main>
  );
}
