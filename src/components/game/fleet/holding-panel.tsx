"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { PlaceArt } from "@/components/game/fleet/art";
import { Disclosure } from "@/components/game/fleet/disclosure";
import { HoldingKindMark, KIND_LABEL, SafeMark } from "@/components/game/fleet/holding-mark";
import { IncomingList } from "@/components/game/fleet/incoming";
import { LandConditions } from "@/components/game/fleet/land-conditions";
import { LandRules } from "@/components/game/fleet/land-rules";
import { LaunchForm } from "@/components/game/fleet/launch-form";
import { AbandonLand, DefenceHour, Garrison, MineOre } from "@/components/game/fleet/own-land";
import { Countdown, useServerNow } from "@/components/game/fleet/server-clock";
import type { FleetLink } from "@/components/game/fleet/use-fleet";
import { Panel } from "@/components/ui/panel";
import { LAND, YARD } from "@/lib/fleet/config";
import type { FleetState, HoldingKind, HoldingView } from "@/lib/fleet/types";
import { formatDuration, formatHour, formatMoment, formatTons } from "@/lib/fleet-view/format";
import { holdingStatus, type HoldingStatus } from "@/lib/fleet-view/holding-status";
import { landLimitAdvice } from "@/lib/fleet-view/preview";

interface HoldingPanelProps {
  state: FleetState;
  holding: HoldingView | null;
  /** Goes up each time the player asks for a place, also when it is the one already open. */
  visit: number;
  send: FleetLink["send"];
  onSelect: (key: string) => void;
}

const KIND_BENEFIT: Record<HoldingKind, string> = {
  mine: `Gives its owner ${LAND.MINE_ORE_PER_DAY} ore a day.`,
  dock: `Gives its owner ${formatTons(YARD.DOCK_BONUS_TONS)} more dock space.`,
  relay: `Cuts its owner's travel time to ${formatDuration(LAND.RELAY_TRAVEL_MS)}.`,
  refinery: `Its owner builds for ${YARD.REFINERY_CREDITS_PER_ALLOY} credits per alloy, not ${YARD.CREDITS_PER_ALLOY}.`,
};

function Fact({ label, isWide, children }: { label: string; isWide?: boolean; children: ReactNode }) {
  return (
    <div className={`min-w-0 ${isWide ? "col-span-2" : ""}`}>
      <dt className="text-[12px] text-ink-muted">{label}</dt>
      <dd className="break-words text-base font-semibold leading-snug tabular-nums text-ink">{children}</dd>
    </div>
  );
}

const GARRISON_LABEL: Record<NonNullable<HoldingView["garrisonSize"]>, string> = {
  none: "None",
  small: "Small",
  medium: "Medium",
  large: "Large",
};

/** What can be seen of another pilot's land before sending a fleet. */
function ScoutedFacts({ holding }: { holding: HoldingView }) {
  const { garrisonSize, rivalFleets } = holding;
  if (!holding.owner || holding.owner.isYou) return null;
  return (
    <>
      {garrisonSize ? <Fact label="Garrison">{GARRISON_LABEL[garrisonSize]}</Fact> : null}
      {typeof rivalFleets === "number" ? (
        <Fact label="Other attackers">{rivalFleets === 0 ? "None" : `${rivalFleets} ${rivalFleets === 1 ? "fleet" : "fleets"}`}</Fact>
      ) : null}
    </>
  );
}

function HoldingFacts({ holding, status }: { holding: HoldingView; status: HoldingStatus }) {
  const nowMs = useServerNow();
  return (
    <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 border-y border-edge py-4">
      <Fact label="Held by" isWide={holding.owner !== null && !holding.owner.isYou}>{holding.owner?.isYou ? "You" : status.holderLabel}</Fact>
      {holding.pirateTons !== null ? <Fact label="Pirate strength">{formatTons(holding.pirateTons)}</Fact> : null}
      {holding.owner && !holding.owner.isYou ? <Fact label="Defence hour">{formatHour(holding.defenceHour)} HKT</Fact> : null}
      <ScoutedFacts holding={holding} />
      {holding.nextPirateAttackAt ? (
        <Fact label="Pirates attack next" isWide>
          {formatMoment(Date.parse(holding.nextPirateAttackAt), nowMs)}
        </Fact>
      ) : null}
      <Fact label="Travel time">{formatDuration(holding.travelSeconds * 1000)}</Fact>
      {status.isSafe && holding.protectedUntil ? (
        <Fact label="Protected for">
          <span className="inline-flex items-center gap-1.5 text-success">
            <SafeMark className="h-4 w-4" />
            <Countdown to={holding.protectedUntil} done="Ending now" />
          </span>
        </Fact>
      ) : null}
    </dl>
  );
}

/** The place itself, with its name on the dark foot of the picture. */
function PlaceHeader({ holding, headingRef }: { holding: HoldingView; headingRef: RefObject<HTMLHeadingElement> }) {
  return (
    <div className="fleet-space overflow-hidden rounded-t-panel">
      <PlaceArt key={holding.kind} kind={holding.kind} sizes="(min-width: 1280px) 360px, 100vw" className="aspect-video max-h-[300px] w-full" />
      <div className="fleet-art-shade absolute inset-0" />
      <div className="fleet-label absolute inset-x-5 bottom-3 sm:inset-x-6">
        <h2 id="holding-title" ref={headingRef} tabIndex={-1} className="scroll-mt-40 font-display text-xl leading-tight tracking-[0.02em] text-ink outline-none">
          {holding.name}
        </h2>
        <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-ink-muted">
          <HoldingKindMark kind={holding.kind} className="h-4 w-4 shrink-0 text-accent" />
          {KIND_LABEL[holding.kind]} in {holding.sector}
        </p>
      </div>
      <a href="#map" className="absolute right-3 top-3 inline-flex min-h-[44px] items-center rounded-control bg-[#04090d]/80 px-4 text-[13px] font-semibold text-accent underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent xl:hidden">
        Map
      </a>
    </div>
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
export function HoldingPanel({ state, holding, visit, send, onSelect }: HoldingPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nowMs = useServerNow();
  const key = holding?.key;

  useEffect(() => {
    if (!key) return;
    headingRef.current?.focus({ preventScroll: true });
    const isBeside = window.matchMedia("(min-width: 1280px)").matches;
    if (!isBeside) headingRef.current?.scrollIntoView({ block: "start" });
  }, [key, visit]);

  if (!holding) return <LandRules state={state} onSelect={onSelect} />;

  const status = holdingStatus(holding, state, nowMs);
  return (
    <Panel padding="none" variant={status.attacks.length > 0 ? "danger" : holding.owner?.isYou ? "accent" : "default"}>
      <PlaceHeader holding={holding} headingRef={headingRef} />
      <div className="p-5 sm:p-6">
        <p className="text-[15px] font-semibold leading-snug text-ink">{KIND_BENEFIT[holding.kind]}</p>
        <p className="mt-1 text-[13px] text-ink-muted">Every place also adds {YARD.CAPACITY_PER_HOLDING_PER_DAY} a day to yard capacity.</p>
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
      </div>
    </Panel>
  );
}
