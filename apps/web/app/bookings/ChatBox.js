"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Icon from "@/app/components/Icon";
import { useUser } from "@/app/components/UserProvider";
import { formatTime } from "@waselni/shared/format";
import { useRealtimeChannel } from "@/app/lib/realtimeClient";

const MeetingPointMap = dynamic(
  () => import("@/app/components/MeetingPointMap"),
  {
    ssr: false,
    loading: () => (
      <div className="loading-block" style={{ height: "16rem" }}>
        <span className="loading-spinner" aria-hidden="true" />
        <span>يتم تجهيز الخريطة</span>
      </div>
    ),
  },
);

const POLL_INTERVAL_MS = 5000;
// مع الاتصال الفوري تصل الرسائل لحظياً، والاستطلاع احتياط فقط.
const LIVE_POLL_INTERVAL_MS = 30000;
const QUICK_REPLIES = ["في الطريق", "وصلت", "تأخرت 5 دقائق", "أين أنت؟"];

let nextClientId = 1;

function mapLink({ lat, lng }) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

function LocationBubble({ location, mine }) {
  return (
    <a
      href={mapLink(location)}
      target="_blank"
      rel="noopener noreferrer"
      className={`mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold ${
        mine ? "bg-white/15 text-white" : "bg-white text-brand"
      }`}
    >
      <Icon name="pin" size={18} />
      <span className="min-w-0 flex-1 truncate">
        {location.label || "نقطة الالتقاء"}
      </span>
      <span className="shrink-0 text-xs font-medium opacity-90">
        افتح الخريطة
      </span>
    </a>
  );
}

// ✓ أُرسلت، ✓✓ قرأها الطرف الآخر (readAt)، وساعة أثناء الإرسال.
function DeliveryState({ message }) {
  if (message.status === "sending") {
    return (
      <span className="inline-flex items-center gap-1">
        <Icon name="clock" size={12} />
        جارٍ الإرسال…
      </span>
    );
  }

  if (message.status === "failed") {
    return null;
  }

  return message.readAt ? (
    <span
      className="inline-flex items-center text-sky-200"
      title={`قُرئت ${formatTime(message.readAt)}`}
      aria-label="مقروءة"
    >
      <Icon name="checks" size={15} />
    </span>
  ) : (
    <span className="inline-flex items-center" aria-label="أُرسلت">
      <Icon name="check" size={14} />
    </span>
  );
}

export default function ChatBox({ bookingId }) {
  const { user } = useUser();
  const [messages, setMessages] = useState([]);
  // رسائل أُرسلت ولم يؤكدها الخادم بعد؛ تبقى منفصلة حتى لا يمحوها الاستطلاع.
  const [outbox, setOutbox] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [point, setPoint] = useState(null);
  const [pointLabel, setPointLabel] = useState("");
  const [locating, setLocating] = useState(false);
  const listRef = useRef(null);
  const lastSentAtRef = useRef(0);
  const loadRef = useRef(null);
  // الحدث تنبيه فقط: الرسائل تُجلب من الخادم، فتُعلَّم مقروءة ويبقى الترتيب صحيحاً.
  const live = useRealtimeChannel(`booking:${bookingId}`, (event) => {
    loadRef.current?.({ silent: event !== "booking" });
  });

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;

    async function loadMessages({ silent = false } = {}) {
      if (inFlight) return;
      inFlight = true;
      const startedAt = Date.now();

      try {
        const response = await fetch(`/api/bookings/${bookingId}/messages`, {
          cache: "no-store",
        });
        const data = await response.json();

        if (cancelled) return;
        // نتيجة طلب بدأ قبل آخر إرسال قد لا تحتوي الرسالة الجديدة.
        if (startedAt < lastSentAtRef.current) return;
        if (response.ok) {
          setMessages(data.messages);
          setError("");
        } else if (!silent) {
          setError(data.message);
        }
      } catch (requestError) {
        console.error(requestError);
        if (!cancelled && !silent) setError("تعذر جلب الرسائل");
      } finally {
        inFlight = false;
        if (!cancelled) setLoaded(true);
      }
    }

    loadRef.current = loadMessages;
    loadMessages();

    const interval = setInterval(
      () => {
        if (document.visibilityState === "visible") {
          loadMessages({ silent: true });
        }
      },
      live ? LIVE_POLL_INTERVAL_MS : POLL_INTERVAL_MS,
    );

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        loadMessages({ silent: true });
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      loadRef.current = null;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [bookingId, live]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length, outbox.length]);

  // تظهر الرسالة فوراً بحالة «جارٍ الإرسال…» ثم تُستبدل برد الخادم.
  async function deliver(item) {
    setOutbox((current) => [
      ...current.filter((entry) => entry.clientId !== item.clientId),
      { ...item, status: "sending" },
    ]);
    setError("");

    try {
      const response = await fetch(`/api/bookings/${bookingId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          item.location ? { location: item.location } : { body: item.body },
        ),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        setOutbox((current) =>
          current.map((entry) =>
            entry.clientId === item.clientId
              ? { ...entry, status: "failed" }
              : entry,
          ),
        );
        return;
      }

      lastSentAtRef.current = Date.now();
      setMessages((current) =>
        current.some((message) => message._id === data.message._id)
          ? current
          : [...current, data.message],
      );
      setOutbox((current) =>
        current.filter((entry) => entry.clientId !== item.clientId),
      );
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر إرسال الرسالة. تحقق من الاتصال");
      setOutbox((current) =>
        current.map((entry) =>
          entry.clientId === item.clientId
            ? { ...entry, status: "failed" }
            : entry,
        ),
      );
    }
  }

  function queue(payload) {
    deliver({
      clientId: `local-${nextClientId++}`,
      createdAt: new Date().toISOString(),
      ...payload,
    });
  }

  function sendMessage(event) {
    event.preventDefault();
    const text = body.trim();
    if (!text) return;
    setBody("");
    queue({ body: text });
  }

  function sendMeetingPoint() {
    if (!point) return;
    const label = pointLabel.trim();
    queue({
      body: `📍 نقطة الالتقاء${label ? `: ${label}` : ""}`,
      location: { ...point, label },
    });
    setPickerOpen(false);
    setPoint(null);
    setPointLabel("");
  }

  function pickMyLocation() {
    if (!navigator.geolocation) {
      setError("المتصفح لا يدعم تحديد الموقع");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPoint({ lat: coords.latitude, lng: coords.longitude });
        setLocating(false);
      },
      () => {
        setError("تعذر تحديد موقعك. اختر النقطة على الخريطة");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }

  const lastIncoming = [...messages].reverse().find((message) => {
    const senderId = message.sender?._id || message.sender;
    return user && senderId !== user._id;
  });

  const items = [
    ...messages.map((message) => ({ ...message, key: message._id })),
    ...outbox.map((entry) => ({
      ...entry,
      key: entry.clientId,
      sender: user?._id,
    })),
  ];

  return (
    <div className="card flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* القائمة كلها كانت منطقة aria-live فيعيد قارئ الشاشة قراءتها مع كل تحديث؛
          الآن تُعلن آخر رسالة واردة فقط. */}
      <p className="sr-only" aria-live="polite">
        {lastIncoming
          ? `رسالة من ${lastIncoming.sender?.name || "الطرف الآخر"}: ${lastIncoming.body}`
          : ""}
      </p>
      <div
        ref={listRef}
        className="flex-1 space-y-2 overflow-y-auto p-3 sm:p-4"
        role="log"
        aria-label="الرسائل"
      >
        {items.map((message) => {
          // الرسالة المرسلة للتو تعود بمعرّف المرسل فقط، والمجلوبة تعود بكائن المرسل.
          const senderId = message.sender?._id || message.sender;
          const mine = Boolean(user) && senderId === user._id;

          return (
            <div
              key={message.key}
              className={`flex ${mine ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2 ${
                  mine
                    ? "rounded-ee-md bg-brand text-white"
                    : "rounded-es-md bg-slate-100 text-slate-900"
                } ${message.status === "sending" ? "opacity-75" : ""} ${
                  message.status === "failed" ? "ring-2 ring-red-400" : ""
                }`}
              >
                {!mine && message.sender?.name && (
                  <p className="text-xs font-bold text-brand-dark">
                    {message.sender.name}
                  </p>
                )}
                {message.location ? (
                  <LocationBubble location={message.location} mine={mine} />
                ) : (
                  <p className="whitespace-pre-line wrap-break-word">
                    {message.body}
                  </p>
                )}
                <p
                  className={`mt-0.5 flex items-center justify-end gap-1.5 text-xs ${mine ? "text-white/90" : "text-muted"}`}
                >
                  {message.createdAt && message.status !== "sending" && (
                    <span>{formatTime(message.createdAt)}</span>
                  )}
                  {mine && <DeliveryState message={message} />}
                </p>
                {message.status === "failed" && (
                  <button
                    type="button"
                    onClick={() => deliver(message)}
                    className="mt-1 text-xs font-bold underline"
                  >
                    لم تُرسل · أعد المحاولة
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {loaded && items.length === 0 && !error && (
          <p className="py-10 text-center text-sm text-muted">
            لا توجد رسائل بعد. ابدأ بالاتفاق على مكان اللقاء.
          </p>
        )}
      </div>

      {error && <p className="alert alert-error mx-3 mb-2">{error}</p>}

      {pickerOpen && (
        <div className="space-y-2 border-t border-line p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold">حدّد نقطة الالتقاء</p>
            <button
              type="button"
              onClick={pickMyLocation}
              disabled={locating}
              className="btn btn-sm btn-secondary"
            >
              <Icon name="locate" size={16} />
              {locating ? "جاري التحديد..." : "موقعي الحالي"}
            </button>
          </div>
          <MeetingPointMap point={point} onPick={setPoint} />
          <p className="help">اضغط على الخريطة أو اسحب الدبوس لتعديل المكان.</p>
          <input
            value={pointLabel}
            onChange={(event) => setPointLabel(event.target.value)}
            placeholder="وصف المكان، مثلاً: أمام الجامع الكبير"
            aria-label="وصف نقطة الالتقاء"
            maxLength={120}
            className="field"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="btn btn-secondary"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={sendMeetingPoint}
              disabled={!point}
              className="btn btn-primary"
            >
              إرسال الموقع
            </button>
          </div>
        </div>
      )}

      <div
        className="flex gap-2 overflow-x-auto border-t border-line px-3 pt-2"
        aria-label="ردود سريعة"
      >
        {QUICK_REPLIES.map((reply) => (
          <button
            key={reply}
            type="button"
            onClick={() => queue({ body: reply })}
            className="chip shrink-0 text-sm"
          >
            {reply}
          </button>
        ))}
      </div>

      <form
        onSubmit={sendMessage}
        className="flex gap-2 p-3"
        style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      >
        <button
          type="button"
          onClick={() => setPickerOpen((open) => !open)}
          aria-expanded={pickerOpen}
          className={`icon-btn shrink-0 border border-line ${pickerOpen ? "bg-brand-soft text-brand" : ""}`}
          aria-label="مشاركة نقطة الالتقاء"
          title="مشاركة نقطة الالتقاء"
        >
          <Icon name="pin" size={20} />
        </button>
        <input
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="اكتب رسالة..."
          aria-label="نص الرسالة"
          className="field min-w-0 flex-1"
          maxLength={2000}
          enterKeyHint="send"
          autoComplete="off"
        />
        <button
          disabled={!body.trim()}
          className="btn btn-primary"
          aria-label="إرسال"
        >
          <Icon name="arrowForward" size={20} className="flip-ltr" />
          <span className="hidden sm:inline">إرسال</span>
        </button>
      </form>
    </div>
  );
}
