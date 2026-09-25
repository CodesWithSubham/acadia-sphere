"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Badge, Button, type Tone } from "./primitives";
import { cn } from "cn";

// Alert
const ALERT_TONES: Record<Exclude<Tone, "neutral" | "brand">, string> = {
  sea: "border-sea/30 bg-sea-soft text-sea-text",
  ok: "border-ok/30 bg-ok-soft text-ok-text",
  warn: "border-warn/40 bg-warn-soft text-warn-text",
  danger: "border-danger/30 bg-danger-soft text-danger-text",
};

export function Alert({
  tone = "sea",
  title,
  children,
  className,
}: {
  tone?: keyof typeof ALERT_TONES;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "rounded-md border px-4 py-3 text-sm",
        ALERT_TONES[tone],
        className,
      )}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      {children ? (
        <div
          className={cn(
            title ? "mt-0.5" : undefined,
            "text-[13px] leading-relaxed",
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

// Empty/Error
export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-1.5 px-5 py-10 sm:items-center sm:text-center",
        className,
      )}
    >
      <p className="font-display text-base font-semibold text-ink">{title}</p>
      {children ? (
        <p className="max-w-md text-sm text-ink-2">{children}</p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-2 px-5 py-8 sm:items-center sm:text-center",
        className,
      )}
    >
      <p className="font-display text-base font-semibold text-danger-text">
        This didn’t load
      </p>
      <p className="max-w-md text-sm text-ink-2">{message}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

// Modal
/** Built on the native <dialog>: focus is trapped, Escape closes, and the page behind is inert. */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // click on the backdrop
      }}
      className={cn(
        "m-auto w-[calc(100%-2rem)] rounded-lg border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/50",
        wide ? "max-w-3xl" : "max-w-lg",
      )}
    >
      {open ? (
        <div className="flex max-h-[85vh] flex-col">
          <header className="border-b border-line px-5 py-4">
            <h2 className="font-display text-lg font-semibold">{title}</h2>
            {description ? (
              <p className="mt-0.5 text-[13px] text-ink-2">{description}</p>
            ) : null}
          </header>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer ? (
            <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">
              {footer}
            </footer>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  danger,
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
            loading={busy}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-ink-2">{children}</div>
    </Modal>
  );
}

// Toast
interface ToastItem {
  id: number;
  tone: "ok" | "danger" | "sea";
  title: string;
  body?: string | undefined;
}
interface ToastApi {
  success(title: string, body?: string): void;
  error(title: string, body?: string): void;
  info(title: string, body?: string): void;
}
const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);
  const push = useCallback(
    (tone: ToastItem["tone"], title: string, body?: string) => {
      const id = ++counter.current;
      setItems((cur) => [...cur.slice(-3), { id, tone, title, body }]);
      setTimeout(
        () => setItems((cur) => cur.filter((t) => t.id !== id)),
        tone === "danger" ? 9000 : 5000,
      );
    },
    [],
  );
  const api = useMemo<ToastApi>(
    () => ({
      success: (t, b) => push("ok", t, b),
      error: (t, b) => push("danger", t, b),
      info: (t, b) => push("sea", t, b),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-60 flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6"
      >
        {items.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto w-full max-w-sm rounded-md border border-line-strong bg-surface p-3 shadow-lg"
          >
            <div className="flex items-start gap-2">
              <Badge
                tone={
                  t.tone === "danger"
                    ? "danger"
                    : t.tone === "ok"
                      ? "ok"
                      : "sea"
                }
              >
                {t.tone === "danger"
                  ? "Error"
                  : t.tone === "ok"
                    ? "Done"
                    : "Note"}
              </Badge>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{t.title}</p>
                {t.body ? (
                  <p className="mt-0.5 text-[13px] text-ink-2">{t.body}</p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Dismiss"
                onClick={() =>
                  setItems((cur) => cur.filter((x) => x.id !== t.id))
                }
                className="rounded p-1 text-ink-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

// Pagination
export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-ink-2"
    >
      <span className="tabular-nums">
        {from}–{to} of {total}
      </span>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
