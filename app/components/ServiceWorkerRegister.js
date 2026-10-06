"use client";

import { useEffect } from "react";

// في التطوير يتعارض التخزين المؤقت مع إعادة التحميل الفوري، فيُسجَّل في الإنتاج فقط.
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((error) => console.error("[sw] تعذر التسجيل:", error));
  }, []);

  return null;
}
