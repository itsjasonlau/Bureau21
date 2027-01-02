import { formatNumber } from "@/lib/fleet-view/format";

const FILL = { success: "bg-success", warning: "bg-warning", accent: "bg-accent" } as const;

interface MeterProps {
  label: string;
  value: number;
  max: number;
  tone?: keyof typeof FILL;
}

/** A named bar with its numbers in words: "83 of 125". */
export function Meter({ label, value, max, tone = "accent" }: MeterProps) {
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div>
      <div className="flex justify-between gap-4 text-[14px]">
        <span className="text-ink-muted">{label}</span>
        <span className="font-semibold tabular-nums text-ink">
          {formatNumber(value)} of {formatNumber(max)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-sunken ring-1 ring-inset ring-edge"
      >
        <div
          className={`h-full origin-left rounded-full motion-safe:transition-transform ${FILL[tone]}`}
          style={{ transform: `scaleX(${share})` }}
        />
      </div>
    </div>
  );
}
