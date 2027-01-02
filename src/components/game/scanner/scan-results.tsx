"use client";

import { useEffect, useRef } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import type { ScanResponse, ScanResult } from "./filters";
import { PilotRow } from "./pilot-row";

interface Props {
  scan: ScanResponse;
  isScanning: boolean;
  /** Runs the same scan again, at this page. */
  onPage: (page: number) => void;
}

const pilots = (count: number) => `${count.toLocaleString("en-US")} ${count === 1 ? "pilot" : "pilots"}`;

export function ScanResults({ scan, isScanning, onPage }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { results, total, page, totalPages } = scan;

  // Results can land below the form on a phone, so go to them.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    const top = heading.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight / 2) heading.current?.scrollIntoView({ block: "start" });
  }, [scan]);

  return (
    <Panel>
      <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 ref={heading} tabIndex={-1} className="scroll-mt-20 text-[20px] font-semibold text-ink outline-none">
          {total === 0 ? "No pilots match" : `${pilots(total)} found`}
        </h2>
        {total > 0 ? <ActionButton size="sm" loading={isScanning} onClick={() => onPage(1)}>Scan again</ActionButton> : null}
      </div>
      {total === 0 ? (
        <p className="mt-1 text-[16px] text-ink-muted">Turn off a filter or pick more levels, then scan again.</p>
      ) : results.length === 0 ? (
        <p className="mt-1 text-[16px] text-ink-muted">Nobody is left on this page. Scan again to start from the top.</p>
      ) : (
        <ul className="mt-2 divide-y divide-edge">
          {results.map((pilot) => <li key={pilot.id} className="py-3"><PilotRow pilot={pilot} facts={<Facts pilot={pilot} />} /></li>)}
        </ul>
      )}
      {totalPages > 1 ? (
        <nav aria-label="Pages of pilots" className="flex items-center justify-between gap-3 border-t border-edge pt-4">
          <ActionButton size="sm" disabled={page <= 1} loading={isScanning} onClick={() => onPage(page - 1)}>{page <= 1 ? "First page" : "Previous"}</ActionButton>
          <span className="text-[14px] tabular-nums text-ink-muted">Page {page} of {totalPages}</span>
          <ActionButton size="sm" disabled={page >= totalPages} loading={isScanning} onClick={() => onPage(page + 1)}>{page >= totalPages ? "Last page" : "Next"}</ActionButton>
        </nav>
      ) : null}
    </Panel>
  );
}

function Facts({ pilot }: { pilot: ScanResult }) {
  return (
    <>
      {pilot.online ? <span className="font-semibold text-success">Online</span> : null}
      <span className="tabular-nums">{pilot.kills.toLocaleString("en-US")} {pilot.kills === 1 ? "kill" : "kills"}</span>
      {pilot.syndicateName ? <span className="[overflow-wrap:anywhere]">{pilot.syndicateName}</span> : null}
      <span>ID {pilot.odId}</span>
    </>
  );
}
