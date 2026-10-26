"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ErrorState } from "@/app/components/ui";

export default function OAuthCompletePage() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function exchangeSession() {
      try {
        const response = await fetch("/api/auth/oauth-exchange", {
          method: "POST",
        });
        const data = await response.json();

        if (cancelled) return;

        if (!response.ok) {
          setError(data.message);
          return;
        }

        window.dispatchEvent(new Event("waselni-auth-changed"));
        router.replace("/dashboard");
      } catch (requestError) {
        console.error(requestError);
        if (!cancelled) setError("تعذر إكمال تسجيل الدخول");
      }
    }

    exchangeSession();

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (error) {
    return (
      <ErrorState
        message={error}
        action={{ href: "/login", label: "العودة لتسجيل الدخول" }}
      />
    );
  }

  return (
    <main className="page-auth">
      <div className="flex flex-col items-center gap-3 text-muted">
        <span className="loading-spinner" aria-hidden="true" />
        <p className="font-bold">جاري إكمال تسجيل الدخول...</p>
      </div>
    </main>
  );
}
