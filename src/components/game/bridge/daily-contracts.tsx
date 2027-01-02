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
  "inline-flex min-h-[44px] items-center text-[14px] font-semibold text-accent underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

/** Where the work is done, or how long until there is motivation for it. */
function ContractPlaceLink({ contract, pilot }: { contract: DailyContractView; pilot: PilotRow }) {
  const nowMs = useBridgeNow();
  const place = CONTRACT_PLACES[contract.key];
  if (!place) return null;
  const needed = place.needs(pilot.level).motivation ?? 0;
  const isShort = liveVitals(pilot, nowMs).motivation < needed;
  return (
    <div className="md:text-right">
      <Link href={place.href} className={LINK_CLASS}>
        {place.href === "#console" ? "Use the pilot console" : `Go to the ${place.label}`}
      </Link>
      {isShort ? (
        <p className="pb-2 text-[14px] leading-snug text-warning">
          Needs {needed} motivation.{" "}
          <TimeLeft to={motivationReadyAt(pilot, needed)} lead="Enough in" done="You have enough now" className="font-semibold" />
        </p>
      ) : null}
    </div>
  );
}

interface SharedProps {
  pilot: PilotRow;
  busy: boolean;
  /** The contract the panel at the top of the page already offers to pay out. */
  claimedAbove?: string;
  onClaim: (contract: DailyContractView) => void;
}

function ContractStatus({ contract, pilot, busy, claimedAbove, onClaim }: SharedProps & { contract: DailyContractView }) {
  if (contract.status === "claimed") return <p className="text-[14px] font-semibold text-success">Paid</p>;
  if (contract.status !== "ready") return <ContractPlaceLink contract={contract} pilot={pilot} />;
  if (contract.id === claimedAbove) return <p className="text-[14px] font-semibold text-success">Done. Claim your pay above.</p>;
  return (
    <ActionButton size="sm" disabled={busy} onClick={() => onClaim(contract)}>
      Claim {contract.rewardCredits} credits<span className="sr-only"> for {contract.name}</span>
    </ActionButton>
  );
}

function Contract({ contract, ...shared }: SharedProps & { contract: DailyContractView }) {
  return (
    <li className="grid gap-x-8 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_150px_200px] md:items-center">
      <div>
        <h3 className="text-[16px] font-semibold text-ink">
          {contract.name}
          {contract.isFromYesterday ? " (yesterday)" : ""}
        </h3>
        <p className="mt-0.5 text-[14px] leading-snug text-ink-muted">
          {contract.description} Pays {contract.rewardCredits}&nbsp;credits and {contract.rewardXp}&nbsp;XP.
        </p>
      </div>
      <ProgressBar label={`${contract.name} progress`} value={contract.currentCount} max={contract.targetCount} />
      <div className="flex min-h-[44px] items-center md:justify-end">
        <ContractStatus contract={contract} {...shared} />
      </div>
    </li>
  );
}

interface DailyContractsProps extends SharedProps {
  contracts: readonly DailyContractView[];
  onRetry: () => void;
}

export function DailyContracts({ contracts, onRetry, ...shared }: DailyContractsProps) {
  const endsAt = nextHktMidnight(useBridgeNow());
  return (
    <section id="contracts" aria-labelledby="contracts-title" className="ui-panel scroll-mt-28 overflow-hidden">
      <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 px-4 py-2.5">
        <h2 id="contracts-title" className="text-[18px] font-semibold text-ink">
          Today&apos;s contracts
        </h2>
        <p className="text-[14px] text-ink-muted">
          <TimeLeft to={endsAt} lead="New ones in" done="New ones are ready" />
        </p>
      </div>
      {contracts.length === 0 ? (
        <div className="border-t border-edge px-4 py-4">
          <p className="mb-3 text-[14px] text-ink">Your contracts could not be loaded.</p>
          <ActionButton size="sm" disabled={shared.busy} onClick={onRetry}>
            Try again
          </ActionButton>
        </div>
      ) : (
        <ul className="divide-y divide-edge border-t border-edge">
          {contracts.map((contract) => (
            <Contract key={contract.id} contract={contract} {...shared} />
          ))}
        </ul>
      )}
    </section>
  );
}
