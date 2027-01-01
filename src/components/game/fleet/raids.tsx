"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ShipArt } from "@/components/game/fleet/art";
import { ConfirmDialog, FormError, LossWarning, OutnumberedNote } from "@/components/game/fleet/fleet-dialog";
import { ShipPicker } from "@/components/game/fleet/ship-picker";
import { useFleetAction, type FleetLink } from "@/components/game/fleet/use-fleet";
import { WeaponTriangle } from "@/components/game/fleet/weapon-triangle";
import { ActionButton } from "@/components/ui/action-button";
import { LAND, NO_SHIPS, RAIDS, RAIDS_PER_DAY, type RaidSpec } from "@/lib/fleet/config";
import { tonsOf } from "@/lib/fleet/rules";
import { RAID_TIERS, type BattleReportView, type FleetState, type RaidTier, type ShipCounts, type ShipKey } from "@/lib/fleet/types";
import { forecastRaid, roughly, type LossForecast } from "@/lib/fleet-view/forecast";
import { describeShips, formatNumber, formatTons } from "@/lib/fleet-view/format";
import { clampShips, outnumberedText, pickProblem } from "@/lib/fleet-view/preview";

const SURVIVORS = "The rest fly home, win or lose.";

interface RaidsProps {
  state: FleetState;
  send: FleetLink["send"];
  onBattle: (report: BattleReportView) => void;
}

/** Bigger groups for bigger raids. Scenery: the real mix is not known before the fight. */
const GROUPS: { ship: ShipKey; at: string }[][] = [
  [{ ship: "clerk", at: "right-2 top-3 w-3/5" }],
  [{ ship: "bailiff", at: "right-0 top-0 w-4/5" }, { ship: "clerk", at: "bottom-0 left-0 w-2/5" }],
  [{ ship: "inspector", at: "right-0 top-0 w-full" }, { ship: "clerk", at: "bottom-0 left-1 w-2/5" }],
  [{ ship: "inspector", at: "right-0 -top-2 w-full" }, { ship: "bailiff", at: "-bottom-1 left-1 w-3/5" }, { ship: "clerk", at: "bottom-0 right-0 w-2/5" }],
  [{ ship: "inspector", at: "right-3 -top-3 w-4/5" }, { ship: "inspector", at: "right-0 top-1 w-full" }, { ship: "inspector", at: "-bottom-3 left-0 w-3/4" }],
];

function PirateGroup({ rank }: { rank: number }) {
  return (
    <span aria-hidden="true" className="relative h-14 w-20 shrink-0 sm:w-[104px]">
      {GROUPS[Math.min(rank, GROUPS.length - 1)].map(({ ship, at }) => (
        <ShipArt key={at} ship={ship} pirate sizes="128px" className={`absolute h-auto ${at}`} />
      ))}
    </span>
  );
}

/** "250 credits and 2 ore", with the alloy prize when there is one. */
function prizeOf({ credits, ore, alloy }: RaidSpec): string {
  const prizes = [`${formatNumber(credits)} credits`, `${formatNumber(ore)} ore`];
  return alloy > 0 ? `${prizes.join(", ")} and ${formatNumber(alloy)} alloy` : prizes.join(" and ");
}

function TierChoice({ tier, rank, checked, onPick }: { tier: RaidTier; rank: number; checked: boolean; onPick: () => void }) {
  const raid = RAIDS[tier];
  return (
    <label
      className={`fleet-target flex min-h-[72px] cursor-pointer items-center gap-3 overflow-hidden rounded-control border py-1.5 pl-3 pr-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
        checked ? "fleet-target--on border-accent" : "border-transparent hover:border-edge-strong"
      }`}
    >
      <input type="radio" name="raid-tier" value={tier} checked={checked} onChange={onPick} className="h-4 w-4 shrink-0 appearance-none rounded-full border-2 border-ink-faint outline-none checked:border-[5px] checked:border-accent" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">
          {raid.name} <span className="whitespace-nowrap tabular-nums text-warning">{formatTons(raid.tons)}</span>
        </span>
        <span className="block text-[12px] text-ink-muted">
          Win {prizeOf(raid)}
        </span>
      </span>
      <PirateGroup rank={rank} />
    </label>
  );
}

function RaidsLeft({ left }: { left: number }) {
  return (
    <p className="text-[13px] text-ink-muted">
      <span className="font-semibold tabular-nums text-ink">{left}</span> of {RAIDS_PER_DAY} left today
    </p>
  );
}

function TargetPicker({ tier, onPick }: { tier: RaidTier; onPick: (tier: RaidTier) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-[13px] font-semibold text-ink">Target</legend>
      {RAID_TIERS.map((key, rank) => (
        <TierChoice key={key} tier={key} rank={rank} checked={tier === key} onPick={() => onPick(key)} />
      ))}
    </fieldset>
  );
}

/** What the picked fleet usually pays for this target. */
function ExpectedLosses({ forecast }: { forecast: LossForecast | null }) {
  if (!forecast) return null;
  const [tons, low, high, alloy] = [forecast.tons, forecast.low, forecast.high, forecast.alloy].map(roughly);
  return (
    <p className="text-[13px] leading-relaxed text-ink-muted">
      <strong className="text-ink">Expect to lose about {formatTons(tons)},</strong> most often {formatNumber(low)} to {formatNumber(high)}.
      Building that again takes about {formatNumber(alloy)} alloy more than the wrecks give back.
    </p>
  );
}

interface RaidConfirmProps {
  forecast: LossForecast | null;
  tier: RaidTier;
  picked: ShipCounts;
  raidsLeft: number;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

function RaidConfirm({ tier, picked, raidsLeft, forecast, ...dialog }: RaidConfirmProps) {
  const raid = RAIDS[tier];
  return (
    <ConfirmDialog title={`Raid the ${raid.name.toLowerCase()}?`} confirmLabel="Start raid" {...dialog}>
      <p className="text-ink">
        {describeShips(picked)}. {formatTons(tonsOf(picked))} against {formatTons(raid.tons)} of pirates.
      </p>
      <p>
        The battle happens at once and cannot be called back. It uses{" "}
        {raidsLeft === 1 ? "your last raid today" : `one of your ${raidsLeft} raids left today`}.
      </p>
      <OutnumberedNote text={outnumberedText(picked, raid.tons)} />
      <ExpectedLosses forecast={forecast} />
      <LossWarning after={SURVIVORS} />
    </ConfirmDialog>
  );
}

function RaidForm({ state, send, onBattle }: RaidsProps) {
  const [tier, setTier] = useState<RaidTier>("picket");
  const [chosen, setPicked] = useState<ShipCounts>(NO_SHIPS);
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run, clearError } = useFleetAction(send);
  const picked = clampShips(chosen, state.hangar);
  const problem = pickProblem(picked, LAND.BATTLE_LIMIT_TONS);
  const { clerk, bailiff, inspector } = picked;
  const forecast = useMemo(
    () => (problem ? null : forecastRaid({ clerk, bailiff, inspector }, RAIDS[tier].tons)),
    [problem, clerk, bailiff, inspector, tier],
  );

  const openConfirm = () => {
    clearError();
    setConfirming(true);
  };
  const fight = () =>
    run("raid", { tier, ships: picked }, (response) => {
      setConfirming(false);
      setPicked(NO_SHIPS);
      if (response.battle) onBattle(response.battle);
    });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 md:gap-8">
      <div className="space-y-5">
        <TargetPicker tier={tier} onPick={setTier} />
        <WeaponTriangle />
      </div>
      <div className="space-y-4">
        <ShipPicker title="Ships for the raid" available={state.hangar} picked={picked} limitTons={LAND.BATTLE_LIMIT_TONS} onChange={setPicked} />
        <OutnumberedNote text={outnumberedText(picked, RAIDS[tier].tons)} />
        <ExpectedLosses forecast={forecast} />
        <LossWarning after={SURVIVORS} />
        <ActionButton block variant="danger" disabled={problem !== null} onClick={openConfirm}>
          Plan raid
        </ActionButton>
        {problem ? <p className="text-[12px] text-ink-muted">{problem}</p> : null}
        {confirming ? null : <FormError message={error} />}
      </div>
      {confirming ? (
        <RaidConfirm
          tier={tier}
          picked={picked}
          forecast={forecast}
          raidsLeft={state.raidsLeft}
          busy={busy}
          error={error}
          onConfirm={() => void fight()}
          onClose={() => setConfirming(false)}
        />
      ) : null}
    </div>
  );
}

function RaidBody(props: RaidsProps) {
  if (props.state.raidsLeft <= 0) {
    return <p className="text-[13px] text-ink-muted">You have used today&apos;s raids. New ones come at midnight Hong Kong time.</p>;
  }
  if (tonsOf(props.state.hangar) === 0) {
    return (
      <p className="text-[13px] leading-relaxed text-ink-muted">
        Raids need ships in the hangar.{" "}
        <Link href="/station/shipyard" className="inline-flex min-h-[44px] items-center font-semibold text-accent underline underline-offset-4">
          Build ships
        </Link>
      </p>
    );
  }
  return <RaidForm {...props} />;
}

export function Raids(props: RaidsProps) {
  return (
    <section id="raids" aria-labelledby="raids-title" className="ui-panel scroll-mt-28 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="raids-title" className="font-display text-sm uppercase tracking-[0.06em]">
          Pirate raids
        </h2>
        <RaidsLeft left={props.state.raidsLeft} />
      </div>
      <RaidBody {...props} />
    </section>
  );
}
