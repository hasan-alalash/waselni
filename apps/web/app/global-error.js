"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

// يستبدل القالب الجذري عند فشله، لذلك يعرّف html و body وتنسيقه بنفسه.
export default function GlobalError({ error, retry }) {
  useEffect(() => {
    console.error(error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="ar" dir="rtl">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          fontFamily: "system-ui, sans-serif",
          background: "#f8fafc",
          color: "#0f172a",
          textAlign: "center",
        }}
      >
        <title>حدث خطأ | وصلني</title>
        <div>
          <h1 style={{ fontSize: "24px", margin: "0 0 12px" }}>
            تعذر تحميل وصلني
          </h1>
          <p style={{ margin: "0 0 20px", color: "#475569" }}>
            حدث خطأ غير متوقع. حاول مرة أخرى.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              padding: "12px 24px",
              border: 0,
              borderRadius: "12px",
              background: "#0f766e",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: "16px",
              cursor: "pointer",
            }}
          >
            إعادة المحاولة
          </button>
        </div>
      </body>
    </html>
  );
}
