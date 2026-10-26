"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import { useToast } from "./ToastProvider";
import { track } from "@/app/lib/analytics";

/**
 * «أبلغني عند توفر رحلة» على مسار آخر بحث. يظهر بارزاً حين لا توجد نتائج،
 * وبشكل مختصر تحت النتائج حين توجد.
 */
export default function RideAlertPrompt({ search, prominent = false }) {
  const router = useRouter();
  const { show } = useToast();
  const [saved, setSaved] = useState(false);
  const [working, setWorking] = useState(false);

  if (!search?.from?.trim() || !search?.to?.trim()) {
    return null;
  }

  async function createAlert() {
    setWorking(true);

    try {
      const response = await fetch("/api/ride-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from: search.from,
          to: search.to,
          date: search.date || "",
          womenOnly: Boolean(search.womenOnly),
        }),
      });
      const data = await response.json();

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      show({ message: data.message, type: response.ok ? "success" : "error" });
      if (response.ok) {
        setSaved(true);
        track("ride_alert_created", { has_date: Boolean(search.date) });
      }
    } catch (error) {
      console.error(error);
      show({ message: "تعذر الاتصال بالخادم", type: "error" });
    } finally {
      setWorking(false);
    }
  }

  const route = `${search.from.trim()} ← ${search.to.trim()}`;

  if (saved) {
    return (
      <div className="alert alert-success flex flex-wrap items-center gap-2">
        <Icon name="check" size={18} />
        <span className="flex-1">
          سنبلغك فور نشر رحلة على مسار {route}.
        </span>
        <Link href="/alerts" className="link">
          إدارة التنبيهات
        </Link>
      </div>
    );
  }

  return (
    <div
      className={`card flex flex-wrap items-center gap-3 ${prominent ? "card-pad border-brand/40 bg-brand-soft" : "p-3"}`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
        <Icon name="bellPlus" size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-extrabold">
          {prominent ? "أبلغني عند توفر رحلة" : "لم تجد ما يناسبك؟"}
        </p>
        <p className="text-sm text-muted">
          نرسل لك إشعاراً حين ينشر سائق رحلة على مسار {route}
          {search.date ? " في هذا اليوم" : ""}.
        </p>
      </div>
      <button
        type="button"
        onClick={createAlert}
        disabled={working}
        className={`btn ${prominent ? "btn-primary" : "btn-sm btn-secondary"}`}
      >
        <Icon name="bell" size={17} />
        {working ? "جاري الحفظ..." : "أبلغني"}
      </button>
    </div>
  );
}
