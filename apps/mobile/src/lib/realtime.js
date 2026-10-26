import { useEffect, useRef, useSyncExternalStore } from "react";
import { api } from "./session";

// اتصال Ably واحد للتطبيق، بنفس منطق الموقع (apps/web/app/lib/realtimeClient.js):
// التوكن للاستماع فقط ويحدد القنوات المسموحة، والحدث تنبيه بأن شيئاً تغيّر
// فتُجلب البيانات من الخادم. إن لم يكن الاتصال الفوري مفعّلاً (REALTIME_DISABLED)
// لا يُحمَّل شيء وتبقى الشاشات على الاستطلاع.

const wanted = new Map(); // اسم القناة -> عدد المشتركين
const stateListeners = new Set();
let clientPromise = null;
let disabled = false;
let connected = false;
let grantedChannels = new Set();
let authorizing = Promise.resolve();

async function fetchTokenRequest() {
  const names = [...wanted.keys()].join(",");
  try {
    const data = await api.get(`/api/realtime/token?channels=${encodeURIComponent(names)}`);
    grantedChannels = new Set(data.channels);
    return data.tokenRequest;
  } catch (error) {
    if (error.code === "REALTIME_DISABLED") {
      disabled = true;
      return null;
    }
    throw error;
  }
}

function setConnected(value) {
  if (connected === value) return;
  connected = value;
  stateListeners.forEach((listener) => listener());
}

function subscribeConnection(listener) {
  stateListeners.add(listener);
  return () => stateListeners.delete(listener);
}

function getClient() {
  if (disabled) return Promise.resolve(null);

  clientPromise ||= (async () => {
    const first = await fetchTokenRequest();
    if (!first) return null;

    // يُحمَّل عند أول حاجة فقط.
    const Ably = require("ably");
    const Realtime = Ably.Realtime || Ably.default?.Realtime;
    let initial = first;

    const client = new Realtime({
      authCallback: (_params, callback) => {
        if (initial) {
          const tokenRequest = initial;
          initial = null;
          callback(null, tokenRequest);
          return;
        }
        fetchTokenRequest()
          .then((tokenRequest) =>
            tokenRequest ? callback(null, tokenRequest) : callback("الاتصال الفوري غير مفعّل", null),
          )
          .catch((error) => callback(error.message, null));
      },
      echoMessages: false,
    });

    client.connection.on((change) => setConnected(change.current === "connected"));
    return client;
  })().catch((error) => {
    console.warn("[realtime]", error?.message || error);
    // يُعاد المحاولة مع الاشتراك التالي.
    clientPromise = null;
    return null;
  });

  return clientPromise;
}

async function ensureGranted(client, name) {
  authorizing = authorizing.then(async () => {
    if (!grantedChannels.has(name)) await client.auth.authorize();
  });
  await authorizing.catch(() => {});
  return grantedChannels.has(name);
}

function subscribe(name, onMessage) {
  wanted.set(name, (wanted.get(name) || 0) + 1);
  let active = true;
  let channel = null;
  const listener = (message) => onMessage(message.name, message.data);

  (async () => {
    const client = await getClient();
    if (!client || !active) return;
    if (!(await ensureGranted(client, name)) || !active) return;

    channel = client.channels.get(name);
    channel.subscribe(listener).catch((error) => {
      console.warn("[realtime] تعذر الاشتراك:", error?.message || error);
    });
  })();

  return () => {
    active = false;
    channel?.unsubscribe(listener);
    const count = (wanted.get(name) || 1) - 1;
    if (count > 0) {
      wanted.set(name, count);
    } else {
      wanted.delete(name);
      channel?.detach().catch(() => {});
    }
  };
}

// عند تسجيل الخروج: التوكن الحالي يخص المستخدم السابق.
export async function closeRealtime() {
  const pending = clientPromise;
  clientPromise = null;
  grantedChannels = new Set();
  disabled = false;
  setConnected(false);
  const client = await pending?.catch(() => null);
  client?.close();
}

/**
 * يستمع إلى قناة ما دام enabled صحيحاً. يعيد true حين يكون الاتصال الفوري
 * قائماً، فتُبطئ الشاشة استطلاعها الاحتياطي.
 */
export function useRealtimeChannel(name, onMessage, enabled = true) {
  const handlerRef = useRef(onMessage);
  const isConnected = useSyncExternalStore(subscribeConnection, () => connected, () => false);

  useEffect(() => {
    handlerRef.current = onMessage;
  });

  useEffect(() => {
    if (!enabled || !name) return undefined;
    return subscribe(name, (event, data) => handlerRef.current?.(event, data));
  }, [name, enabled]);

  return enabled && isConnected;
}
