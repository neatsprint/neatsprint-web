"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

export type ToastKind = "success" | "error" | "info";

type Toast = { id: number; kind: ToastKind; title: string; body?: string };

type ToastApi = {
  success: (title: string, body?: string) => void;
  error: (title: string, body?: string) => void;
  info: (title: string, body?: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const noop = () => {};

/**
 * Toasts are optional: a component rendered outside the provider (a unit test, a
 * dialog portal) still gets a safe no-op API instead of throwing.
 */
export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  return useMemo(
    () =>
      context ?? {
        success: noop,
        error: noop,
        info: noop,
      },
    [context],
  );
}

const ICONS = {
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
} as const;

const TONES = {
  success: "border-[var(--success-600)] text-[var(--success-600)]",
  error: "border-[var(--danger-600)] text-[var(--danger-600)]",
  info: "border-[var(--info-500)] text-[var(--info-500)]",
} as const;

function ToastRow({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const Icon = ICONS[toast.kind];

  return (
    <div
      role={toast.kind === "error" ? "alert" : "status"}
      className={cn(
        "flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-lg)] border-l-4 bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-e2)]",
        TONES[toast.kind],
      )}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-[var(--text-primary)]">{toast.title}</p>
        {toast.body ? (
          <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">{toast.body}</p>
        ) : null}
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
        className="rounded-[var(--radius-sm)] p-0.5 text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)]"
      >
        <X size={14} />
      </button>
    </div>
  );
}

/** Bottom-right toast stack, 5 s auto-dismiss, `aria-live="polite"`. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, title: string, body?: string) => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-3), { id, kind, title, body }]);
      window.setTimeout(() => dismiss(id), 5_000);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (title, body) => push("success", title, body),
      error: (title, body) => push("error", title, body),
      info: (title, body) => push("info", title, body),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <ToastRow toast={toast} onDismiss={dismiss} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
