"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Icon from "@/app/components/Icon";
import { useToast } from "@/app/components/ToastProvider";

// رقم الطوارئ في سوريا. عدّله إن نُشر التطبيق في بلد آخر.
export const EMERGENCY_NUMBER = "112";

// موقع الجهاز إن سمح المستخدم خلال ثوانٍ؛ زر الطوارئ لا ينتظر أكثر من ذلك.
function currentPosition(timeout = 5000) {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          lat: coords.latitude,
          lng: coords.longitude,
          accuracy: coords.accuracy,
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout, maximumAge: 60000 },
    );
  });
}

async function shareOrCopy({ title, text, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return "shared";
    } catch {
      // أغلق المستخدم نافذة المشاركة؛ يبقى الرابط ظاهراً للنسخ.
      return "dismissed";
    }
  }

  await navigator.clipboard.writeText(url);
  return "copied";
}

/**
 * مشاركة الرحلة مع العائلة: رابط تتبع يفتح دون حساب حتى نهاية الرحلة.
 */
export function FamilyShare({ rideId, ride }) {
  const { show } = useToast();
  const [url, setUrl] = useState("");
  const [working, setWorking] = useState(false);

  async function create() {
    setWorking(true);

    try {
      const response = await fetch(`/api/rides/${rideId}/share-link`, {
        method: "POST",
      });
      const data = await response.json();

      if (!response.ok) {
        show({ message: data.message, type: "error" });
        return;
      }

      setUrl(data.url);
      const result = await shareOrCopy({
        title: "تتبّع رحلتي على وصلني",
        text: `أنا في رحلة من ${ride.from} إلى ${ride.to}. تابع موقعي مباشرة من هذا الرابط:`,
        url: data.url,
      });

      if (result === "copied") show({ message: "تم نسخ رابط التتبع" });
    } catch (error) {
      console.error(error);
      show({ message: "تعذر إنشاء الرابط", type: "error" });
    } finally {
      setWorking(false);
    }
  }

  async function revoke() {
    setWorking(true);

    try {
      const response = await fetch(`/api/rides/${rideId}/share-link`, {
        method: "DELETE",
      });
      const data = await response.json();
      show({ message: data.message, type: response.ok ? "success" : "error" });
      if (response.ok) setUrl("");
    } catch (error) {
      console.error(error);
      show({ message: "تعذر الاتصال بالخادم", type: "error" });
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="panel">
      <p className="flex items-center gap-2 font-bold">
        <Icon name="users" size={18} className="text-brand" />
        شارك رحلتك مع العائلة
      </p>
      <p className="mt-1 text-sm text-muted">
        رابط يفتح دون حساب ويعرض المسار وموقع السائق المباشر حتى نهاية الرحلة.
      </p>

      {url && (
        <div className="mt-2 flex gap-2">
          <input
            readOnly
            value={url}
            dir="ltr"
            aria-label="رابط التتبع"
            className="field min-w-0 flex-1 text-sm"
            onFocus={(event) => event.target.select()}
          />
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(url);
              show({ message: "تم نسخ الرابط" });
            }}
            className="btn btn-sm btn-secondary"
          >
            نسخ
          </button>
        </div>
      )}

      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={create}
          disabled={working}
          className="btn btn-sm btn-primary"
        >
          <Icon name="share" size={16} />
          {url ? "رابط جديد" : "إنشاء رابط تتبع"}
        </button>
        <button
          type="button"
          onClick={revoke}
          disabled={working}
          className="btn btn-sm btn-ghost"
        >
          إيقاف روابطي
        </button>
      </div>
    </div>
  );
}

/**
 * زر الطوارئ أثناء الرحلة. الاتصال بالشرطة لا ينتظر الخادم؛ التنبيه للإدارة
 * ولجهة الطوارئ يُرسل في الخلفية.
 */
export function SosButton({ rideId, hasEmergencyContact }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState({ status: "idle", message: "", url: "" });

  useEffect(() => {
    if (!open) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") setOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  async function sendAlert() {
    if (state.status === "sending" || state.status === "sent") return;
    setState({ status: "sending", message: "", url: "" });

    const location = await currentPosition();

    try {
      const response = await fetch(`/api/rides/${rideId}/sos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location }),
        keepalive: true,
      });
      const data = await response.json();

      setState({
        status: response.ok ? "sent" : "error",
        message: data.message,
        url: data.trackingUrl || "",
      });
    } catch (error) {
      console.error(error);
      setState({
        status: "error",
        message: `تعذر إرسال التنبيه. اتصل بـ ${EMERGENCY_NUMBER} مباشرة`,
        url: "",
      });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn-danger btn-lg btn-block"
      >
        <Icon name="sos" size={22} />
        طوارئ SOS
      </button>

      {open &&
        createPortal(
          <div className="overlay" onClick={() => setOpen(false)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label="طلب مساعدة طارئة"
              className="sheet"
              onClick={(event) => event.stopPropagation()}
            >
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-red-700">
                <Icon name="sos" size={22} />
                هل أنت في خطر؟
              </h2>
              <p className="mt-2 text-sm text-muted">
                الاتصال بالطوارئ يرسل أيضاً تنبيهاً بموقعك لإدارة وصلني
                {hasEmergencyContact ? " ولجهة الطوارئ التي حددتها" : ""}.
              </p>

              <div className="mt-4 grid gap-2">
                <a
                  href={`tel:${EMERGENCY_NUMBER}`}
                  onClick={sendAlert}
                  className="btn btn-danger btn-lg"
                >
                  <Icon name="phone" size={20} />
                  اتصل بالطوارئ {EMERGENCY_NUMBER}
                </a>
                <button
                  type="button"
                  onClick={sendAlert}
                  disabled={state.status === "sending" || state.status === "sent"}
                  className="btn btn-danger-outline"
                >
                  {state.status === "sending"
                    ? "جاري إرسال التنبيه..."
                    : state.status === "sent"
                      ? "أُرسل التنبيه"
                      : "أرسل تنبيهاً دون اتصال"}
                </button>
              </div>

              {state.message && (
                <p
                  className={`alert mt-3 ${state.status === "sent" ? "alert-success" : "alert-error"}`}
                  role="status"
                >
                  {state.message}
                </p>
              )}

              {state.url && (
                <button
                  type="button"
                  onClick={() =>
                    shareOrCopy({
                      title: "تتبّع رحلتي",
                      text: "أحتاج مساعدة. هذا موقعي المباشر:",
                      url: state.url,
                    })
                  }
                  className="btn btn-secondary btn-block mt-2"
                >
                  <Icon name="share" size={17} />
                  أرسل رابط موقعي لشخص تثق به
                </button>
              )}

              {!hasEmergencyContact && (
                <p className="help mt-3">
                  أضف جهة طوارئ من{" "}
                  <Link href="/profile#emergency" className="link">
                    ملفك الشخصي
                  </Link>{" "}
                  لتصلها رسالة تلقائياً.
                </p>
              )}

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn btn-ghost btn-block mt-3"
              >
                إغلاق
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
