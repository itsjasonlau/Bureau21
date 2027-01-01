"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import {
  REASON_LABELS,
  REPORT_NOTE_MAX,
  REPORT_REASONS,
  type ReportContentType,
  type ReportReason,
} from "@/lib/report-options";

const FIELD_CLASS =
  "w-full rounded-control border border-edge bg-surface-sunken px-3 py-2 text-base text-ink placeholder:text-ink-faint focus:border-accent/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:text-[13px]";

interface Props {
  contentType: ReportContentType;
  contentId: string;
  /** Pilot being reported, for the button's accessible name. */
  name: string;
}

/** Report button that opens an inline form. Place it in a wrapping flex row. */
export function ReportButton({ contentType, contentId, name }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fieldId = useId();
  const formRef = useRef<HTMLFormElement>(null);

  // The chat feed scrolls inside a fixed height, so the form can open out of view.
  useEffect(() => {
    if (open) formRef.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!reason || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/game/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType, contentId, reason, note }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Your report has not been saved. Try again.");
        return;
      }
      setDone(true);
    } catch {
      setError("Connection error. Your report has not been saved.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="basis-full text-[12px] text-success">
        Report received. Our admins will review it. The pilot is not told.
      </p>
    );
  }

  return (
    <>
      <ActionButton size="sm" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Report ${name}`}>
        {open ? "Cancel report" : "Report"}
      </ActionButton>
      {open && (
        <form ref={formRef} onSubmit={submit} className="basis-full space-y-2">
          <label htmlFor={`${fieldId}-reason`} className="block text-[12px] text-ink-muted">
            What is wrong?
          </label>
          <select
            id={`${fieldId}-reason`}
            value={reason}
            onChange={(e) => setReason(e.target.value as ReportReason | "")}
            required
            className={`${FIELD_CLASS} min-h-[44px]`}
          >
            <option value="">Choose a reason</option>
            {REPORT_REASONS.map((value) => (
              <option key={value} value={value}>
                {REASON_LABELS[value]}
              </option>
            ))}
          </select>
          <label htmlFor={`${fieldId}-note`} className="block text-[12px] text-ink-muted">
            Anything else we should know? (optional)
          </label>
          <textarea
            id={`${fieldId}-note`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={REPORT_NOTE_MAX}
            rows={2}
            className={FIELD_CLASS}
          />
          {error && (
            <p role="alert" className="text-[12px] text-danger">
              {error}
            </p>
          )}
          <ActionButton type="submit" variant="danger" size="sm" disabled={!reason} loading={busy}>
            Send report
          </ActionButton>
        </form>
      )}
    </>
  );
}
