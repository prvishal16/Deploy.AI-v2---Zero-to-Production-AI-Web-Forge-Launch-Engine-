import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FaTimes } from "react-icons/fa";
import { ToastContext } from "./toastContext.js";

const TONES = {
  success: { bar: "bg-cobalt", label: "Success" },
  error: { bar: "bg-danger", label: "Error" },
  info: { bar: "bg-signal", label: "Notice" },
};

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const nextId = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (message, tone = "info", duration = 4500) => {
      nextId.current += 1;
      const id = nextId.current;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      const timer = setTimeout(() => dismiss(id), duration);
      timers.current.set(id, timer);
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((timer) => clearTimeout(timer));
      pending.clear();
    };
  }, []);

  const value = useMemo(
    () => ({
      success: (message, duration) => push(message, "success", duration),
      error: (message, duration) => push(message, "error", duration ?? 6000),
      info: (message, duration) => push(message, "info", duration),
      dismiss,
    }),
    [push, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,22rem)] flex-col gap-2"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const tone = TONES[toast.tone] || TONES.info;
          return (
            <div
              key={toast.id}
              role={toast.tone === "error" ? "alert" : "status"}
              className="pointer-events-auto flex animate-toast-in items-start gap-3 border-2 border-navy bg-paper p-3 text-sm text-navy shadow-block"
            >
              <span className={`mt-0.5 h-full min-h-5 w-1.5 shrink-0 ${tone.bar}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <span className="sr-only">{tone.label}: </span>
                <p className="break-words leading-snug">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="-m-1 p-1 text-navy/70 transition-colors hover:text-navy"
                aria-label="Dismiss notification"
              >
                <FaTimes size={12} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
