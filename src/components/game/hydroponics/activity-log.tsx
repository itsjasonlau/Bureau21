import { formatGameDateTime } from "@/components/format";
import type { EventLogEntry } from "@/lib/hydroponics/types";
import { plainLog } from "./farm-text";

const SHOWN = 20;

export function ActivityLog({ log }: { log: readonly EventLogEntry[] }) {
  const recent = log.slice(-SHOWN).reverse();
  return (
    <>
      <h2 className="text-[18px] font-semibold text-ink">What happened on your farm</h2>
      {recent.length === 0
        ? <p className="mt-2 text-[16px] text-ink-muted">Nothing yet. Plant something to start.</p>
        : <ul className="mt-2 divide-y divide-edge"><ActivityLogEntries entries={recent} /></ul>}
    </>
  );
}

export function ActivityLogEntries({ entries }: { entries: readonly EventLogEntry[] }) {
  return entries.map((entry, i) => (
    <li key={`${entry.timestamp}-${i}`} className="flex flex-wrap items-baseline justify-between gap-x-6 py-3 last:pb-0">
      <p className="text-[16px] text-ink">{plainLog(entry.message)}</p>
      <p className="text-[14px] tabular-nums text-ink-muted">{formatGameDateTime(entry.timestamp)}</p>
    </li>
  ));
}
