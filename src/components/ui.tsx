"use client";

import { useEffect, useId, type ReactNode } from "react";
import { X } from "lucide-react";
import { KIND_LABEL } from "@/lib/constants";
import type { LiveStatus } from "@/lib/live-data";
import type { PostKind } from "@/lib/types";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const btn = {
  base: "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
  md: "h-10 px-4",
  sm: "h-9 px-3",
  lg: "h-12 px-5 text-[15px]",
  icon: "size-9",
  ink: "bg-ink text-white hover:bg-[#2c312e]",
  accent: "bg-accent text-white hover:bg-accent-hover",
  outline: "border border-line bg-surface text-ink hover:border-line-strong hover:bg-[#fbfbf9]",
  ghost: "text-muted hover:text-ink hover:bg-[#efefea]",
  danger: "border border-line bg-surface text-danger hover:border-danger/40",
};

export const field =
  "w-full rounded-md border border-line bg-surface px-3 py-2.5 text-[15px] text-ink placeholder:text-[#9aa19c] transition-colors hover:border-line-strong focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15";

export const label = "font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-muted";

export function KindTag({ kind }: { kind: PostKind }) {
  return (
    <span
      className={cx(
        "inline-flex h-5 items-center rounded-[4px] px-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em]",
        kind === "need" ? "bg-ink text-white" : "bg-accent-soft text-accent",
      )}
    >
      {KIND_LABEL[kind]}
    </span>
  );
}

export function LiveIndicator({ status }: { status: LiveStatus }) {
  const text = { live: "Live", connecting: "Connecting", offline: "Offline" }[status];
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted" role="status">
      <span
        className={cx(
          "size-1.5 rounded-full",
          status === "live" && "live-dot bg-live",
          status === "connecting" && "bg-line-strong",
          status === "offline" && "bg-danger",
        )}
      />
      {text}
    </span>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-xl border border-line bg-surface shadow-[0_24px_48px_-12px_rgba(24,27,25,0.25)] sm:max-w-lg sm:rounded-xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-3.5">
          <h2 id={titleId} className="text-[15px] font-semibold tracking-tight">
            {title}
          </h2>
          <button onClick={onClose} className={cx(btn.base, btn.icon, btn.ghost)} aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export type Toast = { id: number; tone: "success" | "error" | "info"; title: string; body?: string };

export function Toaster({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:px-6"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-line bg-surface p-3.5 shadow-[0_12px_32px_-12px_rgba(24,27,25,0.3)]"
        >
          <span
            className={cx(
              "mt-1.5 size-2 shrink-0 rounded-full",
              t.tone === "success" && "bg-live",
              t.tone === "error" && "bg-danger",
              t.tone === "info" && "bg-accent",
            )}
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{t.title}</p>
            {t.body && <p className="mt-0.5 text-[13px] text-muted">{t.body}</p>}
          </div>
          <button onClick={() => onDismiss(t.id)} className="text-muted hover:text-ink" aria-label="Dismiss">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
