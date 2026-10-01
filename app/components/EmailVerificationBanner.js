"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import { useUser } from "./UserProvider";

export default function EmailVerificationBanner() {
  const router = useRouter();
  const { user } = useUser();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  if (!user || user.emailVerified !== false) {
    return null;
  }

  async function sendCode() {
    setSending(true);
    setError("");

    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
      });
      const data = await response.json();

      // 429 تعني أن رمزاً صدر قبل أقل من دقيقة وما زال صالحاً للإدخال.
      if (!response.ok && response.status !== 429) {
        setError(data.message);
        return;
      }

      router.push(`/verify-email?email=${encodeURIComponent(user.email)}`);
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر الاتصال بالخادم");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="alert alert-warning">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 font-bold">
          <Icon name="mail" size={18} className="mt-0.5" />
          بريدك الإلكتروني غير مؤكد. أكّده لتتمكن من نشر الرحلات والحجز.
        </p>
        <button
          type="button"
          onClick={sendCode}
          disabled={sending}
          className="btn btn-sm btn-primary"
        >
          {sending ? "جاري الإرسال..." : "إرسال رمز التأكيد"}
        </button>
      </div>
      {error && <p className="mt-2 text-red-700">{error}</p>}
    </div>
  );
}
