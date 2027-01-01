"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Disclosure } from "@/components/game/fleet/disclosure";
import { ConfirmDialog, FormError, LossWarning, OutnumberedNote } from "@/components/game/fleet/fleet-dialog";
import { useServerNow } from "@/components/game/fleet/server-clock";
import { ShipPicker } from "@/components/game/fleet/ship-picker";
import { useFleetAction, type FleetLink } from "@/components/game/fleet/use-fleet";
import { WeaponTriangle } from "@/components/game/fleet/weapon-triangle";
import { ActionButton, actionButtonClass } from "@/components/ui/action-button";
import { toast } from "@/components/ui/toaster";
import { LAND, NO_SHIPS } from "@/lib/fleet/config";
import { tonsOf } from "@/lib/fleet/rules";
import type { FleetState, HoldingView, ShipCounts } from "@/lib/fleet/types";
import { describeShips, formatCountdown, formatDuration, formatMoment, formatTons } from "@/lib/fleet-view/format";
import { clampShips, outnumberedText, pickProblem, previewBattle, reinforcementRoom } from "@/lib/fleet-view/preview";

interface LaunchFormProps {
  state: FleetState;
  holding: HoldingView;
  send: FleetLink["send"];
}

function AttackTiming({ holding }: { holding: HoldingView }) {
  const nowMs = useServerNow();
  const preview = previewBattle(holding, nowMs);
  const travel = formatDuration(holding.travelSeconds * 1000);
  if (preview.onArrival) {
    return <p>Your fleet arrives in {travel} and fights the pirates at once.</p>;
  }
  return (
    <>
      <p>
        Your fleet arrives in {travel} and lays siege. The battle is{" "}
        <strong className="text-ink">{formatMoment(preview.battleAt, nowMs)}</strong>, in{" "}
        {formatCountdown(preview.battleAt - nowMs)}.
      </p>
      <p>You can call it back until it arrives. Then it stays until the battle. If pirates or another fleet fight first, yours waits, and you can call it home.</p>
    </>
  );
}

function ReinforceTiming({ state, holding }: { state: FleetState; holding: HoldingView }) {
  const nowMs = useServerNow();
  const arrivesAt = nowMs + holding.travelSeconds * 1000;
  const battles = state.incoming.filter((a) => a.holdingKey === holding.key).map((a) => Date.parse(a.battleAt));
  const isLate = battles.some((battleAt) => battleAt < arrivesAt);
  return (
    <>
      <p>Your ships arrive in {formatDuration(holding.travelSeconds * 1000)} and join the garrison.</p>
      {isLate ? <p className="font-semibold text-danger">They would arrive after the next battle has been fought.</p> : null}
    </>
  );
}

function EmptyHangar() {
  return (
    <div className="ui-tile p-4">
      <p className="text-sm text-ink">You have no ships ready to send.</p>
      <Link href="/station/shipyard" className={actionButtonClass({ variant: "primary", block: true, className: "mt-3" })}>
        Build ships
      </Link>
    </div>
  );
}

function FullGarrison() {
  return (
    <p className="text-[13px] leading-relaxed text-ink-muted">
      The garrison is full. One place holds {formatTons(LAND.BATTLE_LIMIT_TONS)} at most, counting ships on their way there.
    </p>
  );
}

const AFTER_BATTLE = {
  attack: "If you win, the rest stay there as the garrison. If you lose, they fly home.",
  reinforce: "If this place falls, the land is gone and the rest fly home.",
};

interface LaunchConfirmProps {
  holding: HoldingView;
  picked: ShipCounts;
  timing: ReactNode;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

function LaunchConfirm({ holding, picked, timing, ...dialog }: LaunchConfirmProps) {
  const isAttack = !holding.owner?.isYou;
  return (
    <ConfirmDialog
      title={isAttack ? `Attack ${holding.name}?` : `Reinforce ${holding.name}?`}
      confirmLabel={isAttack ? "Launch attack" : "Send ships"}
      focusAfter="holding-title"
      {...dialog}
    >
      <p className="text-ink">
        {describeShips(picked)}. {formatTons(tonsOf(picked))} in all.
      </p>
      {timing}
      <OutnumberedNote text={outnumberedText(picked, holding.pirateTons)} />
      <LossWarning after={isAttack ? AFTER_BATTLE.attack : AFTER_BATTLE.reinforce} />
    </ConfirmDialog>
  );
}

function useLaunch({ state, holding, send }: LaunchFormProps, isAttack: boolean) {
  const [chosen, setPicked] = useState<ShipCounts>(NO_SHIPS);
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run, clearError } = useFleetAction(send);
  const picked = clampShips(chosen, state.hangar);

  function openConfirm() {
    clearError();
    setConfirming(true);
  }

  const launch = () =>
    run("launch", { holdingKey: holding.key, ships: picked }, () => {
      setConfirming(false);
      setPicked(NO_SHIPS);
      toast(isAttack ? `Fleet launched for ${holding.name}` : `Reinforcements sent to ${holding.name}`, "info");
    });

  return { picked, setPicked, confirming, openConfirm, closeConfirm: () => setConfirming(false), busy, error, launch };
}

export function LaunchForm(props: LaunchFormProps) {
  const { state, holding } = props;
  const isAttack = !holding.owner?.isYou;
  const { picked, setPicked, confirming, openConfirm, closeConfirm, busy, error, launch } = useLaunch(props, isAttack);
  const limit = isAttack ? LAND.BATTLE_LIMIT_TONS : reinforcementRoom(state, holding);

  if (limit === 0) return <FullGarrison />;
  if (tonsOf(state.hangar) === 0) return <EmptyHangar />;

  const problem = pickProblem(picked, limit, isAttack ? LAND.MIN_ATTACK_TONS : 0);
  const timing = isAttack ? <AttackTiming holding={holding} /> : <ReinforceTiming state={state} holding={holding} />;

  return (
    <div className="space-y-4">
      <ShipPicker title={isAttack ? "Ships for the attack" : "Ships to reinforce with"} available={state.hangar} picked={picked} limitTons={limit} onChange={setPicked} />
      <div className="space-y-1.5 text-[13px] leading-relaxed text-ink-muted">{timing}</div>
      <OutnumberedNote text={outnumberedText(picked, holding.pirateTons)} />
      <LossWarning after={isAttack ? AFTER_BATTLE.attack : AFTER_BATTLE.reinforce} />
      <ActionButton
        block
        variant={isAttack ? "danger" : "primary"}
        disabled={problem !== null}
        onClick={openConfirm}
      >
        {isAttack ? "Plan attack" : "Send reinforcements"}
      </ActionButton>
      {problem ? <p className="text-[12px] text-ink-muted">{problem}</p> : null}
      {confirming ? null : <FormError message={error} />}
      <Disclosure label="Which ship beats which">
        <WeaponTriangle />
      </Disclosure>
      {confirming ? (
        <LaunchConfirm
          holding={holding}
          picked={picked}
          timing={timing}
          busy={busy}
          error={error}
          onConfirm={() => void launch()}
          onClose={closeConfirm}
        />
      ) : null}
    </div>
  );
}
