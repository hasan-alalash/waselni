"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import { useUser } from "./UserProvider";
import { EMAIL_VERIFICATION_REQUIRED } from "@/app/lib/features";

export default function EmailVerificationBanner() {
  const router = useRouter();
  const { user, refreshUser } = useUser();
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

  async function requestApproval() {
    setSending(true);
    setError("");

    try {
      const response = await fetch("/api/auth/request-verification", {
        method: "POST",
      });
      const data = await response.json();

      if (response.ok) {
        await refreshUser();
      } else {
        setError(data.message);
      }
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر الاتصال بالخادم");
    } finally {
      setSending(false);
    }
  }

  // التأكيد بالرمز موقوف: الإدارة هي من تؤكد البريد بعد طلب المستخدم.
  if (!EMAIL_VERIFICATION_REQUIRED) {
    const requested = Boolean(user.emailVerificationRequestedAt);

    return (
      <div className="alert alert-warning">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 font-bold">
            <Icon name="mail" size={18} className="mt-0.5" />
            {requested
              ? "بريدك الإلكتروني غير مؤكد. طلبك بانتظار موافقة الإدارة."
              : "بريدك الإلكتروني غير مؤكد. اطلب من الإدارة تأكيده."}
          </p>
          {!requested && (
            <button
              type="button"
              onClick={requestApproval}
              disabled={sending}
              className="btn btn-sm btn-primary"
            >
              {sending ? "جاري الإرسال..." : "طلب التأكيد"}
            </button>
          )}
        </div>
        {error && <p className="mt-2 text-red-700">{error}</p>}
      </div>
    );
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
