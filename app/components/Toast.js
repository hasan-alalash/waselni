"use client";

import { useEffect } from "react";

export default function Toast({ message, type = "error", onClose }) {
  useEffect(() => {
    if (!message) {
      return undefined;
    }

    const timeout = window.setTimeout(onClose, 4000);

    return () => window.clearTimeout(timeout);
  }, [message, onClose]);

  if (!message) {
    return null;
  }

  const styles =
    type === "success"
      ? "border-green-200 bg-green-50 text-green-800"
      : "border-red-200 bg-red-50 text-red-800";

  return (
    <div
      role="status"
      className={`fixed inset-x-4 top-20 z-[1000] mx-auto flex max-w-md items-center justify-between gap-4 rounded-xl border p-4 shadow-lg sm:inset-x-auto sm:right-6 sm:left-auto ${styles}`}
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="إغلاق الإشعار"
        className="text-lg font-bold"
      >
        ×
      </button>
    </div>
  );
}
