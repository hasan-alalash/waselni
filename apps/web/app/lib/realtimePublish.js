import { after } from "next/server";
import { isRealtimeEnabled, publish } from "@/app/lib/realtime";

// ينشر بعد إرسال الرد حتى لا ينتظر المستخدم Ably.
export function publishAfter(channel, name, data) {
  if (!isRealtimeEnabled()) return;
  after(() => publish(channel, name, data));
}

export { channels } from "@/app/lib/realtime";
