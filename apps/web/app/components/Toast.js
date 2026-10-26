"use client";

import { useEffect, useRef } from "react";
import { useToast } from "./ToastProvider";

// واجهة الصفحات القديمة: <Toast message type onClose />. تمرّر الرسالة إلى
// ToastProvider العام فتظهر مكدّسة مع غيرها، وتستدعي onClose عند إغلاقها.
export default function Toast({ message, type = "error", onClose }) {
  const toaster = useToast();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!message || !toaster) {
      return undefined;
    }

    const id = toaster.show({
      message,
      type,
      onDismiss: () => onCloseRef.current?.(),
    });

    // رسالة جديدة أو مسحها من الصفحة يُغلق التنبيه السابق بصمت.
    return () => toaster.dismiss(id, { silent: true });
  }, [message, type, toaster]);

  return null;
}
