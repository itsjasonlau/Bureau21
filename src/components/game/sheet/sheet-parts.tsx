"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Paper, Stamp } from "@/components/ui/paper";
import { cleanAmount, whole, type QuickAmount } from "./amount";
import styles from "./sheet.module.css";

interface AmountFieldProps {
  label: string;
  /** Right of the label, such as how much there is to use. */
  hint?: string;
  value: string;
  onChange: (next: string) => void;
  quick: readonly QuickAmount[];
}

export function AmountField({ label, hint, value, onChange, quick }: AmountFieldProps) {
  const id = useId();
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <label htmlFor={id} className={styles.label}>{label}</label>
        {hint ? <span id={`${id}-hint`} className={cx(styles.faint, "text-[14px]")}>{hint}</span> : null}
      </div>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange(cleanAmount(event.target.value))}
        className={cx(styles.field, styles.amount, "mt-2")}
      />
      {quick.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {quick.map((option) => (
            <button key={option.label} type="button" aria-pressed={value === String(option.value)} onClick={() => onChange(String(option.value))} className={styles.quick}>
              {option.label}: {whole(option.value)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export interface Choice<T extends string | number> {
  value: T;
  label: string;
  /** Under the label. */
  note?: string;
  /** Right side, such as the price. */
  detail?: string;
  isDisabled?: boolean;
}

interface ChoiceListProps<T extends string | number> {
  legend: string;
  name: string;
  value: T | null;
  options: readonly Choice<T>[];
  onChange: (next: T) => void;
  className?: string;
}

/** One pick out of a few, as large tiles. Arrow keys move between them. */
export function ChoiceList<T extends string | number>({ legend, name, value, options, onChange, className }: ChoiceListProps<T>) {
  return (
    <fieldset className="min-w-0">
      <legend className={styles.label}>{legend}</legend>
      <div className={cx("mt-2 grid gap-2", className ?? "grid-cols-2")}>
        {options.map((option) => (
          <label key={option.value} className={styles.choice}>
            <input type="radio" name={name} value={option.value} checked={value === option.value} disabled={option.isDisabled} onChange={() => onChange(option.value)} className="sr-only" />
            <span aria-hidden="true" className={styles.dot} />
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold leading-tight">{option.label}</span>
              {option.note ? <span className={cx(styles.faint, "mt-0.5 block text-[14px] leading-snug")}>{option.note}</span> : null}
            </span>
            {option.detail ? <span className="shrink-0 text-right text-[16px] font-semibold tabular-nums">{option.detail}</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export interface Fact { label: string; value: ReactNode }

/** Names on the left, numbers on the right, ruled like a form. */
export function Facts({ rows }: { rows: readonly Fact[] }) {
  return (
    <dl className={styles.facts}>
      {rows.map((row) => <div key={row.label}><dt className={styles.faint}>{row.label}</dt><dd>{row.value}</dd></div>)}
    </dl>
  );
}

/** Why the button under it cannot be pressed, or what went wrong. */
export function SheetNote({ error, reason }: { error?: string | null; reason?: string | null }) {
  if (error) return <p role="alert" className={cx(styles.bad, "text-[14px] font-semibold")}>{error}</p>;
  return reason ? <p className={cx(styles.faint, "text-[14px]")}>{reason}</p> : null;
}

interface ResultSheetProps {
  form: string;
  subject: string;
  title: string;
  stamp: string;
  rows?: readonly Fact[];
  note?: string;
  /** The next step: buttons or links. */
  children: ReactNode;
}

/** What the Bureau hands back. Takes the focus, so keyboard and screen reader users land on the news. */
export function ResultSheet({ form, subject, title, stamp, rows, note, children }: ResultSheetProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <Paper form={form} subject={subject}>
      <div role="status" className="flex items-start justify-between gap-4 pb-4">
        <div className="min-w-0">
          <h2 ref={heading} tabIndex={-1} className={styles.sheetTitle}>{title}</h2>
          {note ? <p className="mt-1 text-[14px]">{note}</p> : null}
        </div>
        <Stamp isGood>{stamp}</Stamp>
      </div>
      {rows && rows.length > 0 ? <Facts rows={rows} /> : null}
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </Paper>
  );
}
