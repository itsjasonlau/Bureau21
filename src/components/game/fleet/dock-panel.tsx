"use client";

import { FormError } from "@/components/game/fleet/fleet-dialog";
import { CostRow } from "@/components/game/fleet/order-desk";
import { useFleetAction, type FleetLink } from "@/components/game/fleet/use-fleet";
import { Gauge } from "@/components/game/fleet/yard-panels";
import { ActionButton } from "@/components/ui/action-button";
import { toast } from "@/components/ui/toaster";
import type { DockUpgradeView, FleetState } from "@/lib/fleet/types";
import { formatNumber, formatTons } from "@/lib/fleet-view/format";

interface DockPanelProps {
  state: FleetState;
  send: FleetLink["send"];
}

function Steps({ level, max }: { level: number; max: number }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="flex flex-1 gap-1">
        {Array.from({ length: max }, (_, i) => (
          <span key={i} className={`h-3 flex-1 -skew-x-[20deg] ${i < level ? "bg-accent" : "bg-surface-sunken ring-1 ring-inset ring-edge-strong"}`} />
        ))}
      </span>
      <span className="text-[12px] tabular-nums text-ink-muted">
        Step {level} of {max}
      </span>
    </div>
  );
}

function UpgradeForm({ upgrade, state, busy, onBuy }: {
  upgrade: DockUpgradeView;
  state: FleetState;
  busy: boolean;
  onBuy: () => void;
}) {
  const isShort = { alloy: upgrade.alloy > state.alloy, credits: upgrade.credits > state.credits };
  const missing = [isShort.alloy ? "alloy" : null, isShort.credits ? "credits" : null].filter(Boolean).join(" or ");
  return (
    <div>
      <dl className="divide-y divide-edge border-y border-edge">
        <CostRow label="Next size" value={formatTons(upgrade.dockMax)} />
        <CostRow label="Alloy" value={`${formatNumber(upgrade.alloy)} (you have ${formatNumber(state.alloy)})`} short={isShort.alloy} />
        <CostRow label="Credits" value={`${formatNumber(upgrade.credits)} (you have ${formatNumber(state.credits)})`} short={isShort.credits} />
      </dl>
      <ActionButton block className="mt-3" disabled={missing !== ""} loading={busy} loadingLabel="Enlarging" onClick={onBuy}>
        Enlarge dock
      </ActionButton>
      {missing ? <p className="mt-2 text-[13px] text-warning">Not enough {missing} for the next step.</p> : null}
    </div>
  );
}

/** How much the dock holds and the next step up. */
export function DockPanel({ state, send }: DockPanelProps) {
  const { dockUpgrade, dockLevel, dockLevelMax } = state;
  // Kept here, not in the form, so a message about a changed dock outlives the step it was about.
  const { busy, error, run } = useFleetAction(send);
  const isOverfull = state.dockUsed > state.dockMax;

  const enlarge = ({ level, dockMax }: DockUpgradeView) =>
    run("dock-upgrade", { level }, () => toast(`Your dock now holds ${formatTons(dockMax)}`, "gain"));

  return (
    <section id="dock" aria-labelledby="dock-title" className="scroll-mt-28 space-y-4 px-1">
      <h2 id="dock-title" className="border-b border-edge pb-2 font-display text-sm uppercase tracking-[0.06em]">
        Dock
      </h2>
      <Gauge label="Dock space" used={state.dockUsed} max={state.dockMax} unit="tons" />
      {isOverfull ? (
        <p className="border-l-2 border-warning pl-3 text-[13px] leading-relaxed text-ink">
          <strong>Your ships are safe.</strong> They take up more than the dock holds, so the yard takes no new orders until they fit again.
        </p>
      ) : (
        <p className="text-[12px] leading-relaxed text-ink-muted">Counts every ship you have: here, being built and away.</p>
      )}
      {dockLevel !== undefined && dockLevelMax ? <Steps level={dockLevel} max={dockLevelMax} /> : null}
      {dockUpgrade ? <UpgradeForm upgrade={dockUpgrade} state={state} busy={busy} onBuy={() => void enlarge(dockUpgrade)} /> : null}
      {dockUpgrade === null ? <p className="text-[13px] text-ink-muted">Your dock is as large as it can be.</p> : null}
      <FormError message={error} />
    </section>
  );
}
