"use client";

import type { ReactNode } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Paper } from "@/components/ui/paper";
import { Lines, Receipt, type Line, type ReceiptData } from "./receipt";

interface ErrandSheetProps {
  form: string;
  subject: string;
  /** Before the first go: what this errand is, and what it takes. */
  title: string;
  intro: string;
  costs: readonly Line[];
  receipt: ReceiptData | null;
  button: string;
  busyLabel: string;
  isBusy: boolean;
  /** Why it cannot be done now, and when it can. */
  blocked: string | null;
  error: string | null;
  onRun: () => void;
  /** Where to go next. */
  children?: ReactNode;
}

/** One request form: it says the price, takes one press, and comes back stamped. */
export function ErrandSheet({ form, subject, title, intro, costs, receipt, button, busyLabel, isBusy, blocked, error, onRun, children }: ErrandSheetProps) {
  return (
    <Paper form={form} subject={subject}>
      <div role="status">{receipt ? <Receipt {...receipt} /> : null}</div>
      {receipt ? null : (
        <>
          <h2 className="text-[20px] font-semibold leading-snug">{title}</h2>
          <p className="mt-1 max-w-[52ch] text-[14px]">{intro}</p>
          <Lines rows={costs} className="mt-4" />
        </>
      )}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <ActionButton variant="primary" className="sm:min-w-[13rem]" onClick={onRun} disabled={blocked !== null} loading={isBusy} loadingLabel={busyLabel}>
          {button}
        </ActionButton>
        {children}
      </div>
      <SheetNotes blocked={isBusy ? null : blocked} error={error} />
    </Paper>
  );
}

/** Under a button on paper: why it is off, or what went wrong. */
export function SheetNotes({ blocked, error }: { blocked: string | null; error: string | null }) {
  return (
    <>
      {blocked ? <p className="mt-3 text-[14px]">{blocked}</p> : null}
      {error ? <p role="alert" className="mt-3 text-[14px] font-semibold text-[rgb(var(--t-stamp-bad))]">{error}</p> : null}
    </>
  );
}
