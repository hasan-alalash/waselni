"use client";

import { useEffect } from "react";
import Icon from "./Icon";

export default function Toast({ message, type = "error", onClose }) {
  useEffect(() => {
    if (!message) {
      return undefined;
    }

    const timeout = window.setTimeout(onClose, 4500);

    return () => window.clearTimeout(timeout);
  }, [message, onClose]);

  if (!message) {
    return null;
  }

  const success = type === "success";

  return (
    <div
      role={success ? "status" : "alert"}
      className={`toast ${success ? "alert-success" : "alert-error"}`}
    >
      <span className="flex items-start gap-2">
        <Icon name={success ? "check" : "alert"} size={18} className="mt-0.5" />
        <span>{message}</span>
      </span>
      <button
        type="button"
        onClick={onClose}
        aria-label="إغلاق الإشعار"
        className="-m-1 p-1 opacity-70 hover:opacity-100"
      >
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}
