"use client";

import { useId, useState } from "react";
import { ConfirmDialog, FormError } from "@/components/game/fleet/fleet-dialog";
import { useServerNow } from "@/components/game/fleet/server-clock";
import { useFleetAction, type FleetLink } from "@/components/game/fleet/use-fleet";
import { ActionButton } from "@/components/ui/action-button";
import { toast } from "@/components/ui/toaster";
import { LAND } from "@/lib/fleet/config";
import { tonsOf } from "@/lib/fleet/rules";
import type { FleetState, HoldingView } from "@/lib/fleet/types";
import { describeShips, formatHour, formatMoment, formatTons } from "@/lib/fleet-view/format";

interface OwnLandProps {
  state: FleetState;
  holding: HoldingView;
  send: FleetLink["send"];
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const CHANGE_DAYS = LAND.DEFENCE_HOUR_CHANGE_MS / (24 * 60 * 60 * 1000);

export function Garrison({ state, holding, send }: OwnLandProps) {
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const { busy, error, run, clearError } = useFleetAction(send);
  const nowMs = useServerNow();
  const tons = holding.garrison ? tonsOf(holding.garrison) : 0;
  const stationed = state.fleets.find((f) => f.holdingKey === holding.key && f.status === "garrison" && f.canRecall);

  const bringHome = (fleetId: string) =>
    run("recall", { fleetId }, () => {
      setLeavingId(null);
      toast(`The garrison is leaving ${holding.name}`, "info");
    });

  return (
    <div>
      <h4 className="text-[13px] font-semibold text-ink">Garrison</h4>
      {holding.garrison && tons > 0 ? (
        <p className="mt-1 text-[13px] text-ink-muted">
          {describeShips(holding.garrison)}. {formatTons(tons)} of {formatTons(LAND.BATTLE_LIMIT_TONS)}.
        </p>
      ) : (
        <p className="mt-1 text-[13px] font-semibold text-danger">
          No ships are guarding this place. Pirates or another pilot would take it without a fight.
        </p>
      )}
      {stationed ? (
        <ActionButton size="sm" className="mt-2" onClick={() => { clearError(); setLeavingId(stationed.id); }}>
          Bring whole garrison home
        </ActionButton>
      ) : null}
      {leavingId ? (
        <ConfirmDialog
          title="Bring the whole garrison home?"
          confirmLabel="Bring them home"
          busy={busy}
          error={error}
          focusAfter="holding-title"
          onConfirm={() => void bringHome(leavingId)}
          onClose={() => setLeavingId(null)}
        >
          <p className="text-ink">
            All {formatTons(tons)} leave {holding.name}.
          </p>
          <p>
            <strong className="text-ink">Empty land falls to pirates without a fight.</strong> Until you send more ships, nobody guards it, and
            another pilot could take it the same way.
          </p>
          {holding.nextPirateAttackAt ? (
            <p>Pirates attack next {formatMoment(Date.parse(holding.nextPirateAttackAt), nowMs)}.</p>
          ) : null}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

export function MineOre({ holding, send }: Omit<OwnLandProps, "state">) {
  const { busy, error, run } = useFleetAction(send);
  const ready = holding.oreReady;

  const collect = () => run("claim", { holdingKey: holding.key }, () => toast(`Collected ${ready} ore`, "gain"));

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-ink-muted">
          <span className="block text-base font-semibold tabular-nums text-ink">{ready} ore</span>
          waiting, up to {LAND.MINE_ORE_MAX}
        </p>
        <ActionButton variant="primary" size="sm" disabled={ready === 0} loading={busy} onClick={() => void collect()}>
          Collect
        </ActionButton>
      </div>
      <FormError message={error} />
    </div>
  );
}

export function DefenceHour({ holding, send }: Omit<OwnLandProps, "state">) {
  const id = useId();
  const nowMs = useServerNow();
  const current = holding.nextDefenceHour?.hour ?? holding.defenceHour;
  const [hour, setHour] = useState(current);
  const { busy, error, run } = useFleetAction(send);

  const save = () =>
    run("defence-hour", { holdingKey: holding.key, hour }, () => toast(`Defence hour will move to ${formatHour(hour)}`, "info"));

  return (
    <div>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">
        Defence hour
      </label>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
        Battles here start at {formatHour(holding.defenceHour)} Hong Kong time.
        {holding.nextDefenceHour
          ? ` From ${formatMoment(Date.parse(holding.nextDefenceHour.from), nowMs)} they start at ${formatHour(holding.nextDefenceHour.hour)}.`
          : ` A change takes ${CHANGE_DAYS} days and never moves a battle already set.`}
      </p>
      <div className="mt-2 flex gap-2">
        <select
          id={id}
          value={hour}
          onChange={(event) => setHour(Number(event.target.value))}
          className="h-11 flex-1 rounded-control border border-edge-strong bg-surface-sunken px-3 text-base tabular-nums text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {HOURS.map((value) => (
            <option key={value} value={value}>
              {formatHour(value)}
            </option>
          ))}
        </select>
        <ActionButton size="sm" disabled={hour === current} loading={busy} onClick={() => void save()}>
          Change
        </ActionButton>
      </div>
      <FormError message={error} />
    </div>
  );
}

export function AbandonLand({ state, holding, send }: OwnLandProps) {
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run, clearError } = useFleetAction(send);

  const abandon = () =>
    run("abandon", { holdingKey: holding.key }, () => {
      setConfirming(false);
      toast(`You gave up ${holding.name}`, "info");
    });

  const attacks = state.incoming.filter((attack) => attack.holdingKey === holding.key);
  if (attacks.some((attack) => attack.status === "sieging")) {
    return <p className="text-[13px] text-ink-muted">Under siege. You cannot give up this land until the battle is over.</p>;
  }

  return (
    <div>
      <ActionButton
        size="sm"
        onClick={() => {
          clearError();
          setConfirming(true);
        }}
      >
        Give up this land
      </ActionButton>
      {confirming ? (
        <ConfirmDialog
          title={`Give up ${holding.name}?`}
          confirmLabel="Give it up"
          focusAfter="holding-title"
          busy={busy}
          error={error}
          onConfirm={() => void abandon()}
          onClose={() => setConfirming(false)}
        >
          <p>The garrison flies home and pirates move back in at full strength. To get the land back you would have to win it again.</p>
          {attacks.length > 0 ? <p>An attack is on its way. Giving up now saves the garrison but loses the land.</p> : null}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
