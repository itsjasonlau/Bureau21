"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Disclosure } from "@/components/game/fleet/disclosure";
import { HoldingKindMark, KIND_LABEL, SafeMark } from "@/components/game/fleet/holding-mark";
import { IncomingList } from "@/components/game/fleet/incoming";
import { LandConditions } from "@/components/game/fleet/land-conditions";
import { LaunchForm } from "@/components/game/fleet/launch-form";
import { AbandonLand, DefenceHour, Garrison, MineOre } from "@/components/game/fleet/own-land";
import { Countdown, useServerNow } from "@/components/game/fleet/server-clock";
import type { FleetLink } from "@/components/game/fleet/use-fleet";
import { Panel } from "@/components/ui/panel";
import { LAND, YARD } from "@/lib/fleet/config";
import type { FleetState, HoldingKind, HoldingView, LandCondition } from "@/lib/fleet/types";
import { formatDuration, formatHour, formatTons } from "@/lib/fleet-view/format";
import { holdingStatus, type HoldingStatus } from "@/lib/fleet-view/holding-status";
import { landLimitAdvice } from "@/lib/fleet-view/preview";

interface HoldingPanelProps {
  state: FleetState;
  holding: HoldingView | null;
  /** Goes up each time the player asks for a place, also when it is the one already open. */
  visit: number;
  send: FleetLink["send"];
}

const KIND_BENEFIT: Record<HoldingKind, string> = {
  mine: `Gives its owner ${LAND.MINE_ORE_PER_DAY} ore a day.`,
  dock: `Gives its owner ${formatTons(YARD.DOCK_BONUS_TONS)} more dock space.`,
  relay: `Cuts its owner's travel time to ${formatDuration(LAND.RELAY_TRAVEL_MS)}.`,
  refinery: `Its owner builds for ${YARD.REFINERY_CREDITS_PER_ALLOY} credits per alloy, not ${YARD.CREDITS_PER_ALLOY}.`,
};

const DAY_HOURS = (ms: number) => ms / (60 * 60 * 1000);

function LandRules({ conditions }: { conditions: LandCondition[] }) {
  const isBlocked = conditions.some((condition) => !condition.met);
  return (
    <Panel padding="lg" className={isBlocked ? "" : "hidden lg:block"}>
      <h2 className="font-display text-sm uppercase tracking-[0.06em]">Pick a place on the map</h2>
      <ol className="mt-4 space-y-3 text-[13px] leading-relaxed text-ink-muted">
        {isBlocked ? (
          <li>
            <strong className="block text-ink">Before you take land</strong>
            <LandConditions conditions={conditions} />
          </li>
        ) : null}
        <li>
          <strong className="block text-ink">Pirate land</strong>
          You fight the moment your fleet arrives. Win and the land is yours.
        </li>
        <li>
          <strong className="block text-ink">Another pilot&apos;s land</strong>
          Your fleet lays siege for at least {DAY_HOURS(LAND.MIN_SIEGE_MS)} hours. The battle is at the place&apos;s defence hour, so its
          owner has time to answer.
        </li>
        <li>
          <strong className="block text-ink">After a battle</strong>
          Land that changes hands is protected for {DAY_HOURS(LAND.PROTECTION_MS)} hours, or{" "}
          {DAY_HOURS(LAND.PROTECTION_UNDEFENDED_MS)} if it was barely defended.
        </li>
      </ol>
    </Panel>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-[13px] text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right text-[13px] font-semibold text-ink">{children}</dd>
    </div>
  );
}

function HoldingFacts({ holding, status }: { holding: HoldingView; status: HoldingStatus }) {
  return (
    <dl className="mt-3 divide-y divide-edge border-y border-edge">
      <Fact label="Held by">{holding.owner?.isYou ? "You" : status.holderLabel}</Fact>
      {holding.pirateTons !== null ? <Fact label="Pirate strength">{formatTons(holding.pirateTons)}</Fact> : null}
      {holding.owner && !holding.owner.isYou ? <Fact label="Defence hour">{formatHour(holding.defenceHour)} HKT</Fact> : null}
      {status.isSafe && holding.protectedUntil ? (
        <Fact label="Protected for">
          <span className="inline-flex items-center gap-1.5 text-success">
            <SafeMark />
            <Countdown to={holding.protectedUntil} done="Ending now" />
          </span>
        </Fact>
      ) : null}
      <Fact label="Travel time">{formatDuration(holding.travelSeconds * 1000)}</Fact>
    </dl>
  );
}

function AttackSection({ state, holding, status, send }: {
  state: FleetState;
  holding: HoldingView;
  status: HoldingStatus;
  send: FleetLink["send"];
}) {
  if (status.yourAttacks.length > 0) {
    return <p className="text-[13px] leading-relaxed text-ink-muted">Your fleet is already on this one. Follow it under Fleets out.</p>;
  }
  if (state.landBlockedReason) {
    return (
      <div className="ui-tile border-warning/50 p-4">
        <p className="text-[13px] font-semibold text-warning">You cannot take land yet</p>
        <LandConditions conditions={state.landConditions} />
      </div>
    );
  }
  const limitAdvice = landLimitAdvice(state);
  if (limitAdvice) return <p className="text-[13px] leading-relaxed text-ink-muted">{limitAdvice}</p>;
  return <LaunchForm state={state} holding={holding} send={send} />;
}

interface OwnSectionProps {
  state: FleetState;
  holding: HoldingView;
  send: FleetLink["send"];
}

/** Land under attack: reinforcing comes first and everything that can wait is folded away. */
function DefendSection({ state, holding, send }: OwnSectionProps) {
  const isBesieged = state.incoming.some((attack) => attack.holdingKey === holding.key && attack.status === "sieging");
  return (
    <div className="space-y-5">
      <p className="text-[13px] leading-relaxed text-ink">
        <strong>If you lose the battle, this land is gone.</strong>{" "}
        {isBesieged ? "The garrison cannot leave during a siege." : "The garrison can still leave until the attackers arrive."}
      </p>
      <LaunchForm state={state} holding={holding} send={send} />
      <Garrison state={state} holding={holding} send={send} />
      <Disclosure label={holding.kind === "mine" ? "Ore, defence hour and giving up" : "Defence hour and giving up"}>
        <div className="space-y-5 pt-2">
          {holding.kind === "mine" ? <MineOre holding={holding} send={send} /> : null}
          <DefenceHour holding={holding} send={send} />
          <AbandonLand state={state} holding={holding} send={send} />
        </div>
      </Disclosure>
    </div>
  );
}

function OwnSection({ state, holding, send }: OwnSectionProps) {
  return (
    <div className="space-y-5">
      {holding.kind === "mine" ? <MineOre holding={holding} send={send} /> : null}
      <Garrison state={state} holding={holding} send={send} />
      <LaunchForm state={state} holding={holding} send={send} />
      <DefenceHour holding={holding} send={send} />
      <AbandonLand state={state} holding={holding} send={send} />
    </div>
  );
}

/** Facts and orders for the selected holding. Takes focus each time the player asks for a place. */
export function HoldingPanel({ state, holding, visit, send }: HoldingPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nowMs = useServerNow();
  const key = holding?.key;

  useEffect(() => {
    if (!key) return;
    headingRef.current?.focus({ preventScroll: true });
    const isBeside = window.matchMedia("(min-width: 1024px)").matches;
    if (!isBeside) headingRef.current?.scrollIntoView({ block: "start" });
  }, [key, visit]);

  if (!holding) return <LandRules conditions={state.landConditions} />;

  const status = holdingStatus(holding, state, nowMs);
  return (
    <Panel padding="lg" variant={status.attacks.length > 0 ? "danger" : holding.owner?.isYou ? "accent" : "default"}>
      <div className="flex items-start gap-3">
        <HoldingKindMark kind={holding.kind} className="mt-0.5 h-7 w-7 shrink-0 text-accent" />
        <div className="min-w-0">
          <h2 id="holding-title" ref={headingRef} tabIndex={-1} className="scroll-mt-28 font-display text-base uppercase leading-snug tracking-[0.04em] outline-none">
            {holding.name}
          </h2>
          <p className="text-[12px] text-ink-muted">
            {KIND_LABEL[holding.kind]} in {holding.sector}
          </p>
        </div>
        <a href="#map" className="-my-2 ml-auto inline-flex min-h-[44px] shrink-0 items-center text-[13px] font-semibold text-accent underline underline-offset-4 lg:hidden">
          Map
        </a>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">{KIND_BENEFIT[holding.kind]}</p>
      <HoldingFacts holding={holding} status={status} />
      {status.attacks.length > 0 ? <IncomingList attacks={status.attacks} holdings={state.holdings} className="mt-4" /> : null}
      <div className="mt-5">
        {holding.owner?.isYou && status.attacks.length > 0 ? (
          <DefendSection state={state} holding={holding} send={send} />
        ) : holding.owner?.isYou ? (
          <OwnSection state={state} holding={holding} send={send} />
        ) : (
          <AttackSection state={state} holding={holding} status={status} send={send} />
        )}
      </div>
    </Panel>
  );
}
