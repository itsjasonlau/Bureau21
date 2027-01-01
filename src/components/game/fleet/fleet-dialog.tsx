"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { ActionButton } from "@/components/ui/action-button";

interface FleetDialogProps {
  title: string;
  onClose: () => void;
  /** Id of the element that takes focus when the opener is gone or disabled. */
  focusAfter?: string;
  /** Roomier, for a battle. */
  isWide?: boolean;
  /** Focus opens on the title, for a long read whose first control is far down. */
  startAtTitle?: boolean;
  children: ReactNode;
}

/** Waits for the page to settle, then makes sure keyboard focus is not lost. */
function rescueFocus(id: string) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const isLost = document.activeElement === null || document.activeElement === document.body;
      if (isLost && !document.querySelector("dialog[open]")) document.getElementById(id)?.focus();
    }),
  );
}

/** Modal on the native dialog: focus is trapped, Escape closes it, focus returns to the opener. */
export function FleetDialog({ title, onClose, focusAfter, isWide = false, startAtTitle = false, children }: FleetDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      if (startAtTitle) titleRef.current?.focus();
    }
    return () => {
      dialog?.close();
      if (focusAfter) rescueFocus(focusAfter);
    };
  }, [focusAfter, startAtTitle]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`!m-auto max-h-[92dvh] w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-panel border border-edge-strong bg-surface-raised p-0 text-ink backdrop:bg-black/75 ${isWide ? "max-w-3xl" : "max-w-xl"}`}
    >
      <div className="p-4 sm:p-6">
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className="outline-none font-display text-base uppercase leading-snug tracking-[0.06em] text-ink">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

interface ConfirmDialogProps {
  title: string;
  confirmLabel: string;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
  focusAfter?: string;
  children: ReactNode;
}

export function ConfirmDialog({ title, confirmLabel, busy, error, onConfirm, onClose, focusAfter, children }: ConfirmDialogProps) {
  return (
    <FleetDialog title={title} onClose={onClose} focusAfter={focusAfter}>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink-muted">{children}</div>
      <FormError message={error} />
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <ActionButton onClick={onClose} disabled={busy}>
          Go back
        </ActionButton>
        <ActionButton variant="danger" onClick={onConfirm} loading={busy} loadingLabel="Sending">
          {confirmLabel}
        </ActionButton>
      </div>
    </FleetDialog>
  );
}

/** What a battle can cost. `after` says what happens to the ships that are left. */
export function LossWarning({ after }: { after: string }) {
  return (
    <p className="border-l-2 border-danger pl-3 text-[13px] leading-relaxed text-ink-muted">
      <strong className="text-ink">A battle can cost you up to about a third of your ships, and lost ships are gone for good.</strong> {after}
    </p>
  );
}

/** The picked ships weigh less than what they face. */
export function OutnumberedNote({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="status" className="text-[13px] leading-relaxed text-warning">
      <strong>You are outnumbered:</strong> {text}.
    </p>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-3 text-[13px] leading-relaxed text-danger">
      {message}
    </p>
  );
}
