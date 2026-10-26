"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * يجلب JSON من مسار API ويعيد { data, error, reload }.
 * data تبقى null حتى ينجح أول طلب، وreload يعيد الجلب بعد تنفيذ إجراء.
 */
export function useApi(url) {
  const [state, setState] = useState({ data: null, error: "" });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(url, { cache: "no-store" });
        const data = await response.json();

        if (cancelled) return;

        setState(
          response.ok
            ? { data, error: "" }
            : { data: null, error: data.message || "تعذر تحميل البيانات" },
        );
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          setState({ data: null, error: "تعذر الاتصال بالخادم" });
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [url, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);

  return { ...state, reload };
}
