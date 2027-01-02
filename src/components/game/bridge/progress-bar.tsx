/** Thin progress line with its numbers beside it. */
export function ProgressBar({ label, value, max }: { label: string; value: number; max: number }) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-sunken ring-1 ring-edge"
      >
        <div
          className={`h-full origin-left rounded-full transition-transform duration-300 motion-reduce:transition-none ${share === 1 ? "bg-success" : "bg-accent"}`}
          style={{ transform: `scaleX(${share})` }}
        />
      </div>
      <span className="text-[14px] tabular-nums text-ink">
        {value} of {max}
      </span>
    </div>
  );
}
