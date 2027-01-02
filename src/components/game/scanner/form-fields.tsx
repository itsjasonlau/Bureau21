"use client";

import { useState, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";

/** Boxes on cream paper: ink on paper in every theme. */
const PAPER_BOX =
  "min-h-[44px] rounded-control border border-[rgb(var(--t-paper-faint))] bg-transparent px-3 text-[16px] text-[rgb(var(--t-paper-ink))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--t-paper-ink))] disabled:border-dashed disabled:text-[rgb(var(--t-paper-faint))]";

interface CheckProps {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function Check({ label, hint, checked, disabled, onChange }: CheckProps) {
  return (
    <label className={cx("flex min-h-[44px] items-start gap-3 py-2.5", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 flex-none accent-[rgb(var(--t-paper-ink))]"
      />
      <span>
        <span className="block text-[16px] font-semibold leading-6">{label}</span>
        {hint ? <span className="block text-[14px] text-[rgb(var(--t-paper-faint))]">{hint}</span> : null}
      </span>
    </label>
  );
}

interface NumberBoxProps {
  label: string;
  value: number;
  min: number;
  max?: number;
  onChange: (value: number) => void;
}

/** A number box that can be emptied while typing; an empty one counts as `min`. */
export function NumberBox({ label, value, min, max, onChange }: NumberBoxProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      min={min}
      max={max}
      value={draft ?? String(value)}
      onChange={(e) => {
        setDraft(e.target.value);
        onChange(Number.parseInt(e.target.value, 10) || min);
      }}
      onBlur={() => setDraft(null)}
      className={cx(PAPER_BOX, "w-24 tabular-nums")}
    />
  );
}

interface ChoiceProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}

export function Choice({ label, value, onChange, children }: ChoiceProps) {
  return (
    <label className="block">
      <span className="mb-1 block text-[14px] font-semibold">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={cx(PAPER_BOX, "w-full [&>option]:bg-[rgb(var(--t-paper))]")}>
        {children}
      </select>
    </label>
  );
}
