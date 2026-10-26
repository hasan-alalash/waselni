// صندوق إرسال المحادثة: الرسالة تظهر فوراً ثم تُرسل بالترتيب لكل حجز.
// JavaScript خالص بلا React Native حتى تختبره node --test (tests/outbox.test.mjs).
//
// حالات الرسالة:
// - sending: تُرسل الآن أو تنتظر دورها.
// - waiting: انقطعت الشبكة؛ تُرسل تلقائياً عند عودتها (resume).
// - failed: رفضها الخادم (حظر، حجز أُلغي…)، تبقى مع زر إعادة المحاولة.
//
// كل رسالة تحمل clientId: إن وصلت الخادم وضاع الرد، تعيد المحاولة الرسالة
// المحفوظة نفسها بدل تكرارها.

/**
 * send(entry): يرسل الرسالة ويعيد رسالة الخادم، ويرمي { status } عند الفشل
 * (status 0 = لا شبكة).
 * newId(): معرّف فريد (8–64 حرفاً من [A-Za-z0-9_-]).
 */
export function createOutbox({ send, newId, now = () => new Date().toISOString() }) {
  let entries = [];
  const listeners = new Set();
  const sentListeners = new Set();
  const running = new Set();

  function emit() {
    listeners.forEach((listener) => listener());
  }

  function update(clientId, changes) {
    entries = entries.map((entry) => (entry.clientId === clientId ? { ...entry, ...changes } : entry));
    emit();
  }

  async function flush(bookingId) {
    if (running.has(bookingId)) return;
    running.add(bookingId);

    try {
      for (;;) {
        const entry = entries.find((item) => item.bookingId === bookingId && item.status === "sending");
        if (!entry) break;

        try {
          const message = await send(entry);
          entries = entries.filter((item) => item.clientId !== entry.clientId);
          emit();
          sentListeners.forEach((listener) => listener(bookingId, message, entry));
        } catch (error) {
          if (!error?.status) {
            // لا شبكة: هذه وكل ما بعدها تنتظر عودة الاتصال، حتى يبقى الترتيب.
            entries = entries.map((item) =>
              item.bookingId === bookingId && item.status === "sending" ? { ...item, status: "waiting" } : item,
            );
            emit();
            break;
          }
          update(entry.clientId, { status: "failed", error: error.message || "" });
        }
      }
    } finally {
      running.delete(bookingId);
    }
  }

  return {
    // payload: { body } أو { body, location }
    queue(bookingId, payload) {
      const entry = {
        clientId: newId(),
        bookingId,
        body: payload.body,
        location: payload.location,
        createdAt: now(),
        status: "sending",
        error: "",
      };
      entries = [...entries, entry];
      emit();
      flush(bookingId);
      return entry;
    },

    retry(clientId) {
      const entry = entries.find((item) => item.clientId === clientId);
      if (!entry || entry.status === "sending") return;
      update(clientId, { status: "sending", error: "" });
      flush(entry.bookingId);
    },

    discard(clientId) {
      entries = entries.filter((item) => item.clientId !== clientId);
      emit();
    },

    // عند عودة الشبكة: كل ما ينتظر يُرسل من جديد.
    resume() {
      const bookings = new Set();
      entries = entries.map((entry) => {
        if (entry.status !== "waiting") return entry;
        bookings.add(entry.bookingId);
        return { ...entry, status: "sending" };
      });
      if (bookings.size === 0) return;
      emit();
      bookings.forEach((bookingId) => flush(bookingId));
    },

    clear() {
      entries = [];
      emit();
    },

    // نسخة ثابتة حتى تتغير (تناسب useSyncExternalStore).
    getEntries: () => entries,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    onSent(listener) {
      sentListeners.add(listener);
      return () => sentListeners.delete(listener);
    },
  };
}
