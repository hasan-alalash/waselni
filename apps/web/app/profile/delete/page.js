"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/app/components/Icon";
import PasswordField from "@/app/components/PasswordField";
import PageSkeleton from "@/app/components/PageSkeleton";
import { useUser } from "@/app/components/UserProvider";
import { ErrorState } from "@/app/components/ui";
import { DELETE_ACCOUNT_PHRASE } from "@waselni/shared/validation";

export default function DeleteAccountPage() {
  const router = useRouter();
  const { user, loading, setUser } = useUser();
  const [method, setMethod] = useState("password");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });

  if (loading) {
    return <PageSkeleton variant="detail" />;
  }

  if (!user) {
    return (
      <ErrorState
        message="سجّل الدخول لحذف حسابك"
        action={{ href: "/login", label: "تسجيل الدخول" }}
      />
    );
  }

  async function sendCode() {
    setWorking(true);
    setStatus({ type: "", message: "" });

    try {
      const response = await fetch("/api/account", { method: "POST" });
      const data = await response.json();
      setStatus({
        type: response.ok ? "success" : "error",
        message: data.message,
      });
      if (response.ok) setCodeSent(true);
    } catch (error) {
      console.error(error);
      setStatus({ type: "error", message: "تعذر الاتصال بالخادم" });
    } finally {
      setWorking(false);
    }
  }

  async function deleteAccount(event) {
    event.preventDefault();
    setWorking(true);
    setStatus({ type: "", message: "" });

    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmation,
          ...(method === "password" ? { password } : { code }),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setStatus({ type: "error", message: data.message });
        return;
      }

      setUser(null);
      window.dispatchEvent(new Event("waselni-auth-changed"));
      router.replace("/?accountDeleted=1");
    } catch (error) {
      console.error(error);
      setStatus({ type: "error", message: "تعذر الاتصال بالخادم" });
    } finally {
      setWorking(false);
    }
  }

  const ready =
    confirmation.trim() === DELETE_ACCOUNT_PHRASE &&
    (method === "password" ? password : code.length === 6);

  return (
    <main className="page page-narrow">
      <h1 className="page-title">حذف حسابي</h1>
      <p className="page-subtitle">هذا الإجراء نهائي ولا يمكن التراجع عنه.</p>

      <section className="alert alert-error mt-5">
        <p className="font-bold">سيُحذف فوراً:</p>
        <ul className="mt-1 list-disc space-y-0.5 ps-5 text-sm">
          <li>حسابك وملفك الشخصي وصورتك ورخصة القيادة.</li>
          <li>رحلاتك كسائق، ويُبلَّغ الركاب الحاجزون بإلغائها.</li>
          <li>حجوزاتك ومحادثاتك وتقييماتك وتنبيهاتك ومفضلتك.</li>
        </ul>
        <p className="mt-2 text-sm">
          التفاصيل في{" "}
          <Link href="/account-deletion" className="underline">
            صفحة حذف الحساب
          </Link>
          .
        </p>
      </section>

      <form onSubmit={deleteAccount} className="card card-pad mt-4 space-y-4">
        <div className="segmented" role="tablist" aria-label="طريقة التأكيد">
          {[
            ["password", "بكلمة المرور"],
            ["code", "برمز على البريد"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={method === value}
              onClick={() => setMethod(value)}
              className={`segmented-item ${method === value ? "segmented-active" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>

        {method === "password" ? (
          <div>
            <label htmlFor="delete-password" className="label">
              كلمة المرور
            </label>
            <PasswordField
              id="delete-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
          </div>
        ) : (
          <div>
            <p className="help mb-2 mt-0">
              لمن يدخل عبر Google أو Apple. نرسل الرمز إلى{" "}
              <b dir="ltr">{user.email}</b>.
            </p>
            {codeSent && (
              <input
                value={code}
                onChange={(event) =>
                  setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="الرمز من 6 أرقام"
                aria-label="رمز التأكيد"
                dir="ltr"
                className="field code-input mb-2"
              />
            )}
            <button
              type="button"
              onClick={sendCode}
              disabled={working}
              className="btn btn-sm btn-secondary"
            >
              <Icon name="mail" size={16} />
              {codeSent ? "إعادة إرسال الرمز" : "أرسل الرمز"}
            </button>
          </div>
        )}

        <div>
          <label htmlFor="delete-confirmation" className="label">
            اكتب «{DELETE_ACCOUNT_PHRASE}» للتأكيد
          </label>
          <input
            id="delete-confirmation"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            className="field"
          />
        </div>

        {status.message && (
          <p
            className={`alert ${status.type === "success" ? "alert-success" : "alert-error"}`}
            role="status"
          >
            {status.message}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Link href="/profile" className="btn btn-secondary">
            تراجع
          </Link>
          <button disabled={working || !ready} className="btn btn-danger">
            {working ? "جاري الحذف..." : "احذف حسابي نهائياً"}
          </button>
        </div>
      </form>
    </main>
  );
}
