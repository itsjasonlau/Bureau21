import type { HoldingKind } from "@/lib/fleet/types";

const KIND_PATH: Record<HoldingKind, string> = {
  mine: "M8 3.5 16 4.5 20.5 11 18 18.5 10 20.5 4 15.5 4 8ZM12 8v7.5M9 12.5l3 3 3-3",
  dock: "M4 4.5V19.5H20V4.5M12 5 15.5 13.5H8.5Z",
  relay: "M12 10V20.5M7.5 20.5H16.5M10.2 8a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0M7 12.5a7 7 0 0 1 0-9M17 3.5a7 7 0 0 1 0 9",
  refinery: "M4 20V10.5L9 13.5V10.5L14 13.5V4H19V20Z",
};

export const KIND_LABEL: Record<HoldingKind, string> = {
  mine: "Mine",
  dock: "Dock",
  relay: "Relay",
  refinery: "Refinery",
};

/** Bare path for use inside another SVG, on a 24 by 24 grid. */
export function HoldingKindPath({ kind }: { kind: HoldingKind }) {
  return <path d={KIND_PATH[kind]} fill="none" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />;
}

export function HoldingKindMark({ kind, className = "h-5 w-5" }: { kind: HoldingKind; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} stroke="currentColor">
      <HoldingKindPath kind={kind} />
    </svg>
  );
}

export function SafeMark({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className={className} fill="none" stroke="currentColor" strokeWidth={1.4}>
      <path d="M6 1 10.5 2.8V6C10.5 8.6 8.4 10.3 6 11 3.6 10.3 1.5 8.6 1.5 6V2.8Z" strokeLinejoin="round" />
    </svg>
  );
}

export function AlarmMark({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth={1.6}>
      <path d="M8 1.8 14.8 14H1.2ZM8 6.2V9.8M8 11.6V12.2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
