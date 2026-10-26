"use client";

import Link from "next/link";
import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

export default function Error({ error, retry }) {
  useEffect(() => {
    console.error(error);
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="page-auth">
      <div className="card card-pad w-full max-w-md space-y-4 text-center">
        <p className="text-sm font-bold text-red-600">حدث خطأ</p>
        <h1 className="page-title">تعذر عرض هذه الصفحة</h1>
        <p className="text-sm text-muted">
          حدث خطأ غير متوقع. حاول مرة أخرى، وإذا استمرت المشكلة عد لاحقاً.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => retry()}
            className="btn btn-primary"
          >
            إعادة المحاولة
          </button>
          <Link href="/" className="btn btn-secondary">
            الصفحة الرئيسية
          </Link>
        </div>
      </div>
    </main>
  );
}
