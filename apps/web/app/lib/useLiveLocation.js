"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRealtimeChannel } from "@/app/lib/realtimeClient";

const SEND_INTERVAL_MS = 5000;
const HEARTBEAT_INTERVAL_MS = 20000;
const POLL_INTERVAL_MS = 5000;
const HIDDEN_POLL_INTERVAL_MS = 20000;
// مع الاتصال الفوري يصل كل تحديث عبر القناة، والاستطلاع احتياط فقط.
const LIVE_POLL_INTERVAL_MS = 30000;

const geolocationErrors = {
  1: "اسمح للمتصفح بالوصول إلى موقعك لتبدأ المشاركة.",
  2: "تعذر تحديد موقعك. تأكد من تشغيل خدمة الموقع (GPS).",
  3: "استغرق تحديد الموقع وقتاً طويلاً. حاول مرة أخرى.",
};

/**
 * مشاركة السائق لموقعه: يراقب GPS ويرسل الموقع للخادم كل بضع ثوانٍ.
 * المشاركة تعمل ما دامت الصفحة مفتوحة، وتتوقف عند مغادرتها.
 */
export function useLocationSharing(rideId) {
  const [status, setStatus] = useState("idle"); // idle | starting | sharing
  const [position, setPosition] = useState(null);
  const [error, setError] = useState("");
  const watchRef = useRef(null);
  const lastSentRef = useRef(0);
  const wakeLockRef = useRef(null);
  const heartbeatRef = useRef(null);
  const lastPositionRef = useRef(null);
  const url = `/api/rides/${rideId}/location`;

  const release = useCallback(() => {
    if (watchRef.current !== null) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }

    clearInterval(heartbeatRef.current);
    heartbeatRef.current = null;
    lastPositionRef.current = null;
    wakeLockRef.current?.release().catch(() => {});
    wakeLockRef.current = null;
  }, []);

  const stop = useCallback(() => {
    const wasSharing = watchRef.current !== null;
    release();
    setStatus("idle");
    setPosition(null);

    if (wasSharing) {
      // keepalive حتى يكتمل الطلب ولو أُغلقت الصفحة.
      fetch(url, { method: "DELETE", keepalive: true }).catch(() => {});
    }
  }, [release, url]);

  const start = useCallback(() => {
    if (!navigator.geolocation) {
      setError("المتصفح لا يدعم تحديد الموقع");
      return;
    }

    setError("");
    setStatus("starting");
    lastSentRef.current = 0;

    // إبقاء الشاشة مضاءة؛ المتصفح يوقف GPS عند إطفائها.
    navigator.wakeLock
      ?.request("screen")
      .then((lock) => {
        wakeLockRef.current = lock;
      })
      .catch(() => {});

    async function send() {
      lastSentRef.current = Date.now();

      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(lastPositionRef.current),
        });

        if (watchRef.current === null) {
          return;
        }

        if (response.ok) {
          setStatus("sharing");
          setError("");
        } else if (response.status !== 429) {
          // رفض الخادم (الرحلة انتهت أو لم يحن وقتها): لا فائدة من المتابعة.
          const data = await response.json().catch(() => ({}));
          release();
          setStatus("idle");
          setPosition(null);
          setError(data.message || "تعذر مشاركة الموقع");
        }
      } catch {
        setError("انقطع الاتصال. سنعاود الإرسال تلقائياً.");
      }
    }

    watchRef.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const next = {
          lat: coords.latitude,
          lng: coords.longitude,
          heading: Number.isFinite(coords.heading) ? coords.heading : null,
          speed: Number.isFinite(coords.speed) ? coords.speed : null,
        };

        lastPositionRef.current = next;
        setPosition(next);

        if (Date.now() - lastSentRef.current >= SEND_INTERVAL_MS) {
          send();
        }
      },
      (geoError) => {
        // تعذّر مؤقت في GPS لا يوقف المشاركة؛ رفض الإذن فقط ينهيها.
        if (geoError.code === 1 || !lastPositionRef.current) {
          release();
          setStatus("idle");
          setPosition(null);
          setError(geolocationErrors[geoError.code] || "تعذر تحديد موقعك");
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );

    // السائق الواقف لا يولّد مواقع جديدة؛ نعيد إرسال آخر موقع حتى لا يبدو منقطعاً.
    heartbeatRef.current = setInterval(() => {
      if (
        lastPositionRef.current &&
        Date.now() - lastSentRef.current >= HEARTBEAT_INTERVAL_MS
      ) {
        send();
      }
    }, SEND_INTERVAL_MS);
  }, [release, url]);

  useEffect(() => {
    window.addEventListener("pagehide", stop);

    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [stop]);

  return { status, position, error, start, stop };
}

/**
 * متابعة الراكب لموقع السائق: عبر القناة الفورية إن كانت مفعّلة، مع استعلام
 * دوري احتياطي. يعيد null حتى يصل أول رد، ثم { active, stale, location, updatedAt }.
 */
export function useDriverLocation(rideId, enabled) {
  const [live, setLive] = useState(null);
  const realtime = useRealtimeChannel(
    `ride:${rideId}:location`,
    (event, data) => {
      if (event === "location" && data) setLive(data);
    },
    enabled,
  );

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    let cancelled = false;
    let timer;

    async function poll() {
      try {
        const response = await fetch(`/api/rides/${rideId}/location`, {
          cache: "no-store",
        });

        if (cancelled) return;

        if (response.ok) {
          const data = await response.json();
          // قاعدة البيانات تُحدَّث كل 15 ثانية؛ لا نعود إلى موقع أقدم وصل عبر القناة.
          setLive((current) =>
            data.active &&
            current?.active &&
            new Date(data.updatedAt) < new Date(current.updatedAt)
              ? current
              : data,
          );
        } else if (response.status === 401 || response.status === 403) {
          // لم يعد مسموحاً بالتتبع (أُلغي الحجز مثلاً).
          setLive({ active: false });
          return;
        }
      } catch {
        // انقطاع مؤقت: يبقى آخر موقع معروف حتى المحاولة التالية.
      }

      if (!cancelled) {
        timer = setTimeout(
          poll,
          realtime
            ? LIVE_POLL_INTERVAL_MS
            : document.hidden
              ? HIDDEN_POLL_INTERVAL_MS
              : POLL_INTERVAL_MS,
        );
      }
    }

    poll();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [rideId, enabled, realtime]);

  return enabled ? live : null;
}
