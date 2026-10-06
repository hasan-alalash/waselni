"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import Icon from "./Icon";

const ToastContext = createContext(null);

const MAX_VISIBLE = 3;
const DURATION_MS = 4500;
// زر "تراجع" يحتاج وقتاً أطول ليُلاحَظ ويُضغط.
const DURATION_WITH_ACTION_MS = 7000;

let nextId = 1;

// تنبيهات عامة مكدّسة أعلى الشاشة. أي صفحة تستدعي useToast().show(...)،
// ومكوّن <Toast> القديم يمرّر رسالته إلى هنا أيضاً.
export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const callbacks = useRef(new Map());

  // silent: الصفحة نفسها أغلقت الرسالة أو استبدلتها، فلا يُستدعى onDismiss
  // (وإلا مسحت الصفحة رسالتها الجديدة ظناً أن القديمة أُغلقت).
  const dismiss = useCallback((id, { silent = false } = {}) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    const onDismiss = callbacks.current.get(id);
    callbacks.current.delete(id);
    setToasts((current) => current.filter((item) => item.id !== id));
    if (!silent) onDismiss?.();
  }, []);

  const show = useCallback(
    ({ message, type = "success", action, onDismiss }) => {
      const id = nextId++;
      if (onDismiss) callbacks.current.set(id, onDismiss);
      setToasts((current) =>
        [...current, { id, message, type, action }].slice(-MAX_VISIBLE),
      );
      timers.current.set(
        id,
        setTimeout(
          () => dismiss(id),
          action ? DURATION_WITH_ACTION_MS : DURATION_MS,
        ),
      );
      return id;
    },
    [dismiss],
  );

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => {
          const success = toast.type === "success";
          return (
            <div
              key={toast.id}
              role={success ? "status" : "alert"}
              className={`toast ${success ? "alert-success" : "alert-error"}`}
            >
              <span className="flex items-start gap-2">
                <Icon
                  name={success ? "check" : "alert"}
                  size={18}
                  className="mt-0.5"
                />
                <span>{toast.message}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1">
                {toast.action && (
                  <button
                    type="button"
                    className="toast-action"
                    onClick={() => {
                      toast.action.onClick();
                      dismiss(toast.id);
                    }}
                  >
                    {toast.action.label}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="إغلاق الإشعار"
                  className="-m-1 p-1 opacity-70 hover:opacity-100"
                >
                  <Icon name="x" size={16} />
                </button>
              </span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
