import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Stamp } from "@/components/ui/paper";
import styles from "./errand.module.css";

export interface Line { label: string; value: ReactNode }

/** Names on the left, numbers on the right, ruled like a form. For use on Paper. */
export function Lines({ rows, className }: { rows: readonly Line[]; className?: string }) {
  return (
    <dl className={cx("divide-y divide-[rgb(var(--t-paper-edge))] border-y border-[rgb(var(--t-paper-edge))]", className)}>
      {rows.map(({ label, value }) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="text-[14px] text-[rgb(var(--t-paper-faint))]">{label}</dt>
          <dd className="text-right text-[18px] font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface ReceiptData {
  /** Changes with every result, so two equal results still read as two. */
  id: number;
  title: string;
  note?: string;
  stamp: string;
  isGood: boolean;
  lines: readonly Line[];
}

/** What came of it, stamped. For use on Paper. */
export function Receipt({ id, title, note, stamp, isGood, lines }: ReceiptData) {
  return (
    <div key={id} className={styles.news}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[20px] font-semibold leading-snug [overflow-wrap:anywhere]">{title}</h2>
          {note ? <p className="mt-1 max-w-[52ch] text-[14px]">{note}</p> : null}
        </div>
        <span className="shrink-0 pt-1"><Stamp isGood={isGood}>{stamp}</Stamp></span>
      </div>
      {lines.length > 0 ? <Lines rows={lines} className="mt-4" /> : null}
    </div>
  );
}

/** A fresh id for one more result. */
export const resultId = () => crypto.getRandomValues(new Uint32Array(1))[0];
