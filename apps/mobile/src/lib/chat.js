import { useMemo, useSyncExternalStore } from "react";
import * as Crypto from "expo-crypto";
import { api } from "./session";
import { queryClient } from "./queryClient";
import { onReconnect } from "./network";
import { createOutbox } from "./outbox";

export const chatKey = (bookingId) => ["chat", bookingId];

// صندوق إرسال واحد للتطبيق: يكمل الإرسال حتى لو أُغلقت شاشة المحادثة.
export const outbox = createOutbox({
  newId: () => Crypto.randomUUID(),
  send: (entry) =>
    api
      .post(
        `/api/bookings/${entry.bookingId}/messages`,
        entry.location
          ? { location: entry.location, clientId: entry.clientId }
          : { body: entry.body, clientId: entry.clientId },
      )
      .then((data) => data.message),
});

onReconnect(() => outbox.resume());

// الرسالة المرسلة تُضاف إلى آخر دفعة فوراً، ثم يُعاد الجلب (يلغي أي جلب
// بدأ قبل الإرسال ولا يحتويها).
outbox.onSent((bookingId, message) => {
  queryClient.setQueryData(chatKey(bookingId), (data) => {
    if (!data?.pages?.length) return data;
    const exists = data.pages.some((page) => page.messages.some((item) => item._id === message._id));
    if (exists) return data;
    const [newest, ...older] = data.pages;
    return { ...data, pages: [{ ...newest, messages: [...newest.messages, message] }, ...older] };
  });
  queryClient.invalidateQueries({ queryKey: chatKey(bookingId) });
  queryClient.invalidateQueries({ queryKey: ["conversations"] });
});

export function useOutbox(bookingId) {
  const entries = useSyncExternalStore(outbox.subscribe, outbox.getEntries, outbox.getEntries);
  return useMemo(() => entries.filter((entry) => entry.bookingId === bookingId), [entries, bookingId]);
}
