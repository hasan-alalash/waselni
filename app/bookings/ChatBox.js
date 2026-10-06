"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/app/components/Icon";
import { useUser } from "@/app/components/UserProvider";
import { formatTime } from "@/app/lib/format";

const POLL_INTERVAL_MS = 5000;

export default function ChatBox({ bookingId }) {
  const { user } = useUser();
  const [messages, setMessages] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);
  const lastSentAtRef = useRef(0);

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

    loadMessages();

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadMessages({ silent: true });
      }
    }, POLL_INTERVAL_MS);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        loadMessages({ silent: true });
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [bookingId]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  async function sendMessage(event) {
    event.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    setError("");

    try {
      const response = await fetch(`/api/bookings/${bookingId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.message);
        return;
      }
      lastSentAtRef.current = Date.now();
      setMessages((current) =>
        current.some((message) => message._id === data.message._id)
          ? current
          : [...current, data.message],
      );
      setBody("");
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر إرسال الرسالة");
    } finally {
      setSending(false);
    }
  }

  const lastIncoming = [...messages].reverse().find((message) => {
    const senderId = message.sender?._id || message.sender;
    return user && senderId !== user._id;
  });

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
        {messages.map((message) => {
          // الرسالة المرسلة للتو تعود بمعرّف المرسل فقط، والمجلوبة تعود بكائن المرسل.
          const senderId = message.sender?._id || message.sender;
          const mine = Boolean(user) && senderId === user._id;

          return (
            <div
              key={message._id}
              className={`flex ${mine ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2 ${
                  mine
                    ? "rounded-ee-md bg-brand text-white"
                    : "rounded-es-md bg-slate-100 text-slate-900"
                }`}
              >
                {!mine && message.sender?.name && (
                  <p className="text-xs font-bold text-brand-dark">
                    {message.sender.name}
                  </p>
                )}
                <p className="whitespace-pre-line wrap-break-word">
                  {message.body}
                </p>
                {message.createdAt && (
                  <p
                    className={`mt-0.5 text-xs ${mine ? "text-white/90" : "text-muted"}`}
                  >
                    {formatTime(message.createdAt)}
                  </p>
                )}
              </div>
            </div>
          );
        })}
        {loaded && messages.length === 0 && !error && (
          <p className="py-10 text-center text-sm text-muted">
            لا توجد رسائل بعد. ابدأ بالاتفاق على مكان اللقاء.
          </p>
        )}
      </div>

      {error && <p className="alert alert-error mx-3 mb-2">{error}</p>}

      <form
        onSubmit={sendMessage}
        className="flex gap-2 border-t border-line p-3"
        style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      >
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
          disabled={sending || !body.trim()}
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
