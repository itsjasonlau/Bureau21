"use client";

import { AlarmMark } from "@/components/game/fleet/holding-mark";
import { Countdown, CountdownBlock, useServerNow } from "@/components/game/fleet/server-clock";
import { ActionButton } from "@/components/ui/action-button";
import type { HoldingView, IncomingView } from "@/lib/fleet/types";
import { formatMoment } from "@/lib/fleet-view/format";

const SIZE_LABEL: Record<IncomingView["size"], string> = {
  small: "A small fleet",
  medium: "A medium fleet",
  large: "A large fleet",
};

interface IncomingListProps {
  attacks: IncomingView[];
  holdings: HoldingView[];
  className?: string;
  /** Adds a button that opens the holding. */
  onDefend?: (holdingKey: string) => void;
}

function AttackRow({ attack, place, onDefend }: { attack: IncomingView; place: string; onDefend?: (key: string) => void }) {
  const nowMs = useServerNow();
  return (
    <li className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold text-ink">
          {attack.isPirates ? "Pirates are coming for" : `${attack.attackerName} ${attack.status === "sieging" ? "is besieging" : "is flying to"}`} {place}
        </p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">
          {SIZE_LABEL[attack.size]}.{" "}
          {attack.status === "travelling" && !attack.isPirates ? (
            <>
              <Countdown to={attack.arrivesAt} lead="Arrives in" done="Arriving now" className="tabular-nums text-ink" />.{" "}
            </>
          ) : null}
          {attack.isPirates ? "They attack" : "Battle"} {formatMoment(Date.parse(attack.battleAt), nowMs)}.
        </p>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-4">
        <p className="text-[12px] text-ink-muted">
          <CountdownBlock to={attack.battleAt} caption="until battle" doneCaption="battle due" className="text-xl text-danger" />
        </p>
        {onDefend ? (
          <ActionButton variant="danger" size="sm" onClick={() => onDefend(attack.holdingKey)}>
            Defend
          </ActionButton>
        ) : null}
      </div>
    </li>
  );
}

export function IncomingList({ attacks, holdings, className, onDefend }: IncomingListProps) {
  const ordered = [...attacks].sort((a, b) => Date.parse(a.battleAt) - Date.parse(b.battleAt));
  const nameOf = (key: string) => holdings.find((holding) => holding.key === key)?.name ?? "your land";
  return (
    <ul className={`divide-y divide-danger/25 ${className ?? ""}`}>
      {ordered.map((attack) => (
        <AttackRow
          key={`${attack.holdingKey}-${attack.attackerName}-${attack.arrivesAt}`}
          attack={attack}
          place={nameOf(attack.holdingKey)}
          onDefend={onDefend}
        />
      ))}
    </ul>
  );
}

/** Attacks on the player's land, above everything else on the page. */
export function IncomingAlert({ attacks, holdings, onDefend }: Omit<IncomingListProps, "className">) {
  if (attacks.length === 0) return null;
  return (
    <section aria-labelledby="incoming-title" className="ui-panel ui-panel--danger p-4 sm:p-5">
      <h2 id="incoming-title" className="mb-3 flex items-center gap-2 font-display text-sm uppercase tracking-[0.06em] text-danger">
        <AlarmMark className="h-5 w-5 shrink-0" />
        {attacks.every((attack) => attack.isPirates) ? "Pirates are coming for your land" : "Your land is under attack"}
      </h2>
      <IncomingList attacks={attacks} holdings={holdings} onDefend={onDefend} />
    </section>
  );
}
