"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

// اتصال Ably واحد لكل تبويب، يُحمَّل عند الحاجة فقط. إن لم يكن الاتصال
// الفوري مفعّلاً على الخادم (404) لا يُحمَّل شيء وتبقى الصفحات على الاستطلاع.

const wanted = new Map(); // اسم القناة -> عدد المشتركين
const stateListeners = new Set();
let clientPromise = null;
let disabled = false;
let connected = false;
// القنوات التي يغطيها التوكن الحالي؛ قناة جديدة تحتاج توكناً جديداً.
let grantedChannels = new Set();
let authorizing = Promise.resolve();

async function fetchTokenRequest() {
  const names = [...wanted.keys()].join(",");
  const response = await fetch(
    `/api/realtime/token?channels=${encodeURIComponent(names)}`,
    { cache: "no-store" },
  );

  if (response.status === 404) {
    disabled = true;
    return null;
  }

  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "realtime token");

  grantedChannels = new Set(data.channels);
  return data.tokenRequest;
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

    const Ably = await import("ably");
    const Realtime = Ably.Realtime || Ably.default?.Realtime;
    let initial = first;

    const client = new Realtime({
      // يُستدعى عند الاتصال، وقبل انتهاء التوكن، وعند authorize().
      authCallback: (_params, callback) => {
        if (initial) {
          const tokenRequest = initial;
          initial = null;
          callback(null, tokenRequest);
          return;
        }

        fetchTokenRequest()
          .then((tokenRequest) =>
            tokenRequest
              ? callback(null, tokenRequest)
              : callback("الاتصال الفوري غير مفعّل", null),
          )
          .catch((error) => callback(error.message, null));
      },
      echoMessages: false,
      closeOnUnload: true,
    });

    client.connection.on((change) => {
      setConnected(change.current === "connected");
    });

    return client;
  })().catch((error) => {
    console.error("[realtime]", error);
    // يُعاد المحاولة في الاشتراك التالي.
    clientPromise = null;
    return null;
  });

  return clientPromise;
}

async function ensureGranted(client, name) {
  // التوكن يغطي قنوات الطلب السابق؛ قناة جديدة تحتاج تجديده بصلاحياتها.
  authorizing = authorizing.then(async () => {
    if (!grantedChannels.has(name)) {
      await client.auth.authorize();
    }
  });
  await authorizing.catch(() => {});
  return grantedChannels.has(name);
}

/**
 * يشترك في قناة. onMessage(name, data) يُستدعى مع كل حدث.
 * يعيد دالة إلغاء الاشتراك.
 */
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
      console.error("[realtime] تعذر الاشتراك:", error?.message || error);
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

/**
 * يستمع إلى قناة ما دام enabled صحيحاً. يعيد connected: true حين يصل
 * الاتصال الفوري، فتُبطئ الصفحة استطلاعها الاحتياطي.
 */
export function useRealtimeChannel(name, onMessage, enabled = true) {
  const handlerRef = useRef(onMessage);
  const isConnected = useSyncExternalStore(
    subscribeConnection,
    () => connected,
    () => false,
  );

  useEffect(() => {
    handlerRef.current = onMessage;
  });

  useEffect(() => {
    if (!enabled || !name) return undefined;

    return subscribe(name, (event, data) => handlerRef.current?.(event, data));
  }, [name, enabled]);

  return enabled && isConnected;
}
