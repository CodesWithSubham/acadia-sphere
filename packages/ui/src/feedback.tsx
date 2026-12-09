"use client";

import { cn } from "cn";
import { useEffect, useRef, type ReactNode } from "react";
import { toast as sonnerToast, Toaster } from "sonner";
import { Button, type Tone } from "./primitives";

// Alert
const ALERT_TONES: Record<Exclude<Tone, "neutral" | "brand">, string> = {
  sea: "border-sea/30 bg-sea-soft text-sea-text",
  ok: "border-ok/30 bg-ok-soft text-ok-text",
  warn: "border-warn/40 bg-warn-soft text-warn-text",
  danger: "border-danger/30 bg-danger-soft text-danger-text",
};

export function Alert({ tone = "sea", title, children, className }: { tone?: keyof typeof ALERT_TONES; title?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("rounded-md border px-4 py-3 text-sm", ALERT_TONES[tone], className)}>
      {title ? <p className="font-semibold">{title}</p> : null}
      {children ? <div className={cn(title ? "mt-0.5" : undefined, "text-[13px] leading-relaxed")}>{children}</div> : null}
    </div>
  );
}

// Empty/Error
export function EmptyState({ title, children, action, className }: { title: ReactNode; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-start gap-1.5 px-5 py-10 sm:items-center sm:text-center", className)}>
      <p className="font-display text-base font-semibold text-ink">{title}</p>
      {children ? <p className="max-w-md text-sm text-ink-2">{children}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry, className }: { message: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-col items-start gap-2 px-5 py-8 sm:items-center sm:text-center", className)}>
      <p className="font-display text-base font-semibold text-danger-text">This didn’t load</p>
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
export function Modal({ open, onClose, title, description, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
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
      className={cn("m-auto w-[calc(100%-2rem)] rounded-lg border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/50", wide ? "max-w-3xl" : "max-w-lg")}
    >
      {open ? (
        <div className="flex max-h-[85vh] flex-col">
          <header className="border-b border-line px-5 py-4">
            <h2 className="font-display text-lg font-semibold">{title}</h2>
            {description ? <p className="mt-0.5 text-[13px] text-ink-2">{description}</p> : null}
          </header>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer ? <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer> : null}
        </div>
      ) : null}
    </dialog>
  );
}

export function ConfirmDialog({ open, title, children, confirmLabel, danger, busy, onConfirm, onClose }: { open: boolean; title: ReactNode; children?: ReactNode; confirmLabel: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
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
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-ink-2">{children}</div>
    </Modal>
  );
}

// Toast (powered by sonner)
export { Toaster };

interface ToastApi {
  success(title: string, body?: string): void;
  error(title: string, body?: string): void;
  info(title: string, body?: string): void;
}

const TOAST_API: ToastApi = {
  success: (title, body) => sonnerToast.success(title, body ? { description: body } : undefined),
  error: (title, body) => sonnerToast.error(title, body ? { description: body } : undefined),
  info: (title, body) => sonnerToast.info(title, body ? { description: body } : undefined),
};

export function useToast(): ToastApi {
  return TOAST_API;
}

// Pagination
export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-ink-2">
      <span className="tabular-nums">
        {from}–{to} of {total}
      </span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
}
