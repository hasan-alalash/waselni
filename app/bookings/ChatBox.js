"use client";

import { useEffect, useRef, useState } from "react";

const POLL_INTERVAL_MS = 5000;

export default function ChatBox({ bookingId }) {
  const [messages, setMessages] = useState([]);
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
      } catch (error) {
        console.error(error);
        if (!cancelled && !silent) setError("تعذر جلب الرسائل");
      } finally {
        inFlight = false;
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

  return (
    <div className="mt-8 rounded-2xl bg-white p-5 shadow">
      <div ref={listRef} className="max-h-[420px] space-y-3 overflow-y-auto">
        {messages.map((message) => (
          <div key={message._id} className="rounded-xl bg-gray-50 p-3">
            <p className="text-sm font-bold">
              {message.sender?.name || "مستخدم"}
            </p>
            <p className="mt-1">{message.body}</p>
          </div>
        ))}
        {messages.length === 0 && (
          <p className="text-gray-500">لا توجد رسائل بعد.</p>
        )}
      </div>
      {error && <p className="mt-4 text-red-600">{error}</p>}
      <form onSubmit={sendMessage} className="mt-5 flex gap-2">
        <input
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="اكتب رسالة..."
          className="min-w-0 flex-1 rounded-lg border p-3"
          maxLength={2000}
        />
        <button
          disabled={sending}
          className="rounded-lg bg-black px-4 py-3 text-white disabled:opacity-50"
        >
          إرسال
        </button>
      </form>
    </div>
  );
}
