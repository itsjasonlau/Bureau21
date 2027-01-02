import type { ReactNode } from "react";
import { cx } from "./cx";

export interface StatRow {
  label: string;
  value: ReactNode;
  tone?: "accent" | "success" | "warning" | "danger";
}

const TONES = { accent: "text-accent", success: "text-success", warning: "text-warning", danger: "text-danger" } as const;

/** Names on the left, numbers on the right, one pair a line. */
export function StatList({ rows, className }: { rows: readonly StatRow[]; className?: string }) {
  return (
    <dl className={cx("divide-y divide-edge text-[14px]", className)}>
      {rows.map(({ label, value, tone }) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-2">
          <dt className="text-ink-muted">{label}</dt>
          <dd className={cx("text-right font-semibold tabular-nums", tone ? TONES[tone] : "text-ink")}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
