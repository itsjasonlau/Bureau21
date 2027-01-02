"use client";

import { useState, type InputHTMLAttributes } from "react";
import { cx } from "@/components/ui/cx";

interface AmountFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max" | "type"> {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

/** A whole number between two limits. It can be emptied while typing. */
export function AmountField({ value, min, max, onChange, className, ...rest }: AmountFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);

  function type(text: string) {
    const digits = text.replace(/\D/g, "");
    const wanted = digits === "" ? min : Number(digits);
    setDraft(wanted > max ? null : digits);
    onChange(Math.max(min, Math.min(max, wanted)));
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={draft ?? String(value)}
      onChange={(event) => type(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={() => setDraft(null)}
      className={cx("h-12 rounded-control border px-3 text-[18px] font-semibold tabular-nums", className)}
      {...rest}
    />
  );
}
