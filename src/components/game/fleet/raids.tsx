"use client";

import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog, FormError, LossWarning, OutnumberedNote } from "@/components/game/fleet/fleet-dialog";
import { ShipPicker } from "@/components/game/fleet/ship-picker";
import { useFleetAction, type FleetLink } from "@/components/game/fleet/use-fleet";
import { WeaponTriangle } from "@/components/game/fleet/weapon-triangle";
import { ActionButton } from "@/components/ui/action-button";
import { LAND, NO_SHIPS, RAIDS, RAIDS_PER_DAY } from "@/lib/fleet/config";
import { tonsOf } from "@/lib/fleet/rules";
import type { BattleReportView, FleetState, RaidTier, ShipCounts } from "@/lib/fleet/types";
import { describeShips, formatNumber, formatTons } from "@/lib/fleet-view/format";
import { clampShips, outnumberedText, pickProblem } from "@/lib/fleet-view/preview";

const SURVIVORS = "The rest fly home, win or lose.";
const TIERS = Object.keys(RAIDS) as RaidTier[];

interface RaidsProps {
  state: FleetState;
  send: FleetLink["send"];
  onBattle: (report: BattleReportView) => void;
}

function TierChoice({ tier, checked, onPick }: { tier: RaidTier; checked: boolean; onPick: () => void }) {
  const raid = RAIDS[tier];
  return (
    <label
      className={`flex min-h-[56px] cursor-pointer items-center gap-3 rounded-control border px-3 py-2 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
        checked ? "border-accent bg-accent/10" : "border-edge hover:border-edge-strong"
      }`}
    >
      <input type="radio" name="raid-tier" value={tier} checked={checked} onChange={onPick} className="h-4 w-4 shrink-0 appearance-none rounded-full border-2 border-ink-faint outline-none checked:border-[5px] checked:border-accent" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{raid.name}</span>
        <span className="block text-[12px] text-ink-muted">
          Win {formatNumber(raid.credits)} credits and {raid.ore} ore
        </span>
      </span>
      <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-ink">{formatTons(raid.tons)}</span>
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
      {TIERS.map((key) => (
        <TierChoice key={key} tier={key} checked={tier === key} onPick={() => onPick(key)} />
      ))}
    </fieldset>
  );
}

interface RaidConfirmProps {
  tier: RaidTier;
  picked: ShipCounts;
  raidsLeft: number;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

function RaidConfirm({ tier, picked, raidsLeft, ...dialog }: RaidConfirmProps) {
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
    <div className="grid gap-5 md:grid-cols-2 md:gap-8">
      <div className="space-y-5">
        <TargetPicker tier={tier} onPick={setTier} />
        <WeaponTriangle />
      </div>
      <div className="space-y-4">
        <ShipPicker title="Ships for the raid" available={state.hangar} picked={picked} limitTons={LAND.BATTLE_LIMIT_TONS} onChange={setPicked} />
        <OutnumberedNote text={outnumberedText(picked, RAIDS[tier].tons)} />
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
