"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

export default function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel = "تأكيد",
  cancelLabel = "تراجع",
  danger = false,
  loading = false,
  onConfirm,
  onClose,
  children,
}) {
  useEffect(() => {
    if (!open) {
      return undefined;
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  // يُرسم في body مباشرة: حركة دخول الصفحة (page-enter) تنشئ سياق تكديس
  // يحبس z-index، فكانت النافذة تظهر تحت الشريط السفلي وشريط الحجز.
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="sheet"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="text-lg font-extrabold">{title}</h2>
        {text && <p className="mt-2 text-sm text-muted">{text}</p>}
        {children}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="btn btn-secondary"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
          >
            {loading ? "جاري التنفيذ..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
