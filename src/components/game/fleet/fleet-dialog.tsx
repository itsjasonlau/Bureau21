"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { ActionButton } from "@/components/ui/action-button";

interface FleetDialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Modal on the native dialog: focus is trapped, Escape closes it, focus returns to the opener. */
export function FleetDialog({ title, onClose, children }: FleetDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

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
      className="!m-auto max-h-[88dvh] w-[calc(100vw-1.5rem)] max-w-xl overflow-y-auto overscroll-contain rounded-panel border border-edge-strong bg-surface-raised p-0 text-ink backdrop:bg-black/75"
    >
      <div className="p-4 sm:p-6">
        <h2 id={titleId} className="font-display text-base uppercase leading-snug tracking-[0.06em] text-ink">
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
  children: ReactNode;
}

export function ConfirmDialog({ title, confirmLabel, busy, error, onConfirm, onClose, children }: ConfirmDialogProps) {
  return (
    <FleetDialog title={title} onClose={onClose}>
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

export function LossWarning() {
  return (
    <p className="border-l-2 border-danger pl-3 text-[13px] font-semibold leading-relaxed text-ink">
      Ships lost in battle are gone for good.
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
