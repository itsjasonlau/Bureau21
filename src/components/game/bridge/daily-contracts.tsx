"use client";

import Link from "next/link";
import { TimeLeft, useBridgeNow } from "@/components/game/bridge/clock";
import { ProgressBar } from "@/components/game/bridge/progress-bar";
import { ActionButton } from "@/components/ui/action-button";
import { CONTRACT_PLACES } from "@/lib/bridge/contract-places";
import { nextHktMidnight } from "@/lib/bridge/fleet-action";
import { liveVitals, motivationReadyAt, type PilotRow } from "@/lib/bridge/pilot-facts";
import type { DailyContractView } from "@/lib/daily-contracts";

const LINK_CLASS =
  "inline-flex min-h-[44px] items-center text-[13px] font-semibold text-accent underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

/** Where the work is done, or how long until there is motivation for it. */
function ContractPlaceLink({ contract, pilot }: { contract: DailyContractView; pilot: PilotRow }) {
  const nowMs = useBridgeNow();
  const place = CONTRACT_PLACES[contract.key];
  if (!place) return null;
  const needed = place.needs(pilot.level).motivation ?? 0;
  const isShort = liveVitals(pilot, nowMs).motivation < needed;
  return (
    <div>
      {isShort ? (
        <p className="text-[13px] leading-snug text-warning">
          Needs {needed} motivation.{" "}
          <TimeLeft to={motivationReadyAt(pilot, needed)} lead="Enough in" done="You have enough now" className="font-semibold" />
        </p>
      ) : null}
      <Link href={place.href} className={LINK_CLASS}>
        {place.href === "#console" ? "Do it on the console" : `Go to the ${place.label}`}
      </Link>
    </div>
  );
}

interface ContractProps {
  contract: DailyContractView;
  pilot: PilotRow;
  busy: boolean;
  onClaim: (contract: DailyContractView) => void;
}

function Contract({ contract, pilot, busy, onClaim }: ContractProps) {
  return (
    <li className="flex flex-col px-4 pb-2 pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-ink">{contract.name}{contract.isFromYesterday ? " (yesterday)" : ""}</h3>
        <p className="shrink-0 text-[13px] tabular-nums text-ink">{contract.rewardCredits} credits</p>
      </div>
      <p className="mb-3 mt-1 text-[13px] leading-snug text-ink-muted">
        {contract.description} Also pays {contract.rewardXp}&nbsp;XP.
      </p>
      <div className="mt-auto">
        <ProgressBar label={`${contract.name} progress`} value={contract.currentCount} max={contract.targetCount} />
        <div className="mt-2 flex min-h-[44px] items-center">
          {contract.status === "ready" ? (
            <ActionButton size="sm" block disabled={busy} onClick={() => onClaim(contract)}>
              Claim<span className="sr-only"> {contract.name}:</span> {contract.rewardCredits} credits
            </ActionButton>
          ) : contract.status === "claimed" ? (
            <p className="text-[13px] font-semibold text-success">Paid</p>
          ) : (
            <ContractPlaceLink contract={contract} pilot={pilot} />
          )}
        </div>
      </div>
    </li>
  );
}

interface DailyContractsProps {
  contracts: readonly DailyContractView[];
  pilot: PilotRow;
  busy: boolean;
  onClaim: (contract: DailyContractView) => void;
  onRetry: () => void;
}

export function DailyContracts({ contracts, pilot, busy, onClaim, onRetry }: DailyContractsProps) {
  const endsAt = nextHktMidnight(useBridgeNow());
  return (
    <section id="contracts" aria-labelledby="contracts-title" className="ui-panel scroll-mt-28 overflow-hidden">
      <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 px-4 py-2.5">
        <h2 id="contracts-title" className="font-display text-sm uppercase tracking-[0.06em] text-ink">
          Today&apos;s contracts
        </h2>
        <p className="text-[13px] text-ink-muted">
          <TimeLeft to={endsAt} lead="New ones in" done="New ones are ready" />
        </p>
      </div>
      {contracts.length === 0 ? (
        <div className="border-t border-edge px-4 py-4">
          <p className="mb-3 text-sm text-ink">Your contracts could not be loaded.</p>
          <ActionButton size="sm" disabled={busy} onClick={onRetry}>
            Try again
          </ActionButton>
        </div>
      ) : (
        <ul className={`grid divide-y divide-edge border-t border-edge md:divide-x md:divide-y-0 ${contracts.length === 4 ? "md:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-3"}`}>
          {contracts.map((contract) => (
            <Contract key={contract.id} contract={contract} pilot={pilot} busy={busy} onClaim={onClaim} />
          ))}
        </ul>
      )}
    </section>
  );
}
