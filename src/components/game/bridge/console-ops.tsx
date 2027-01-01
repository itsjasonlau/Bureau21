"use client";

import { useEffect, useState } from "react";
import { TimeLeft, useBridgeNow } from "@/components/game/bridge/clock";
import type { Bump, Console, ConsolePilot } from "@/components/game/bridge/use-console";
import { MINING_BALANCE } from "@/lib/balance";
import { fuelReadyAt, liveVitals, motivationReadyAt, type LiveVitals } from "@/lib/bridge/pilot-facts";
import { actionBlock, fuelCostLabel, REPAIR, type ConsoleAction } from "@/lib/console-actions";
import { formatNumber } from "@/lib/fleet-view/format";
import type { TrackedStat } from "@/lib/ui-stat-deltas";
import { FUEL_CAP } from "@/lib/vitals";

const ACTIONS: readonly { id: ConsoleAction; label: string; result: string }[] = [
  { id: "scan", label: "Deep Scan", result: "Credits and XP" },
  { id: "mine", label: "Mine Belt", result: "Credits and XP" },
  { id: "patrol", label: "Patrol Route", result: "More XP, damages hull" },
  { id: "jump", label: "Warp Jump", result: "Most credits and XP" },
  { id: "repair", label: "Repair Hull", result: `Up to ${REPAIR.HULL}% hull back` },
];

const COOLDOWN_SECONDS = 2;
const COOLDOWN_TICK_MS = 100;
const LOW_HULL = 30;

/** Seconds until the next action. Ticks only while there is time left. */
function useCooldown(lastActionAt: string, offsetMs: number): number {
  const [cooldown, setCooldown] = useState({ after: lastActionAt, seconds: 0 });
  useEffect(() => {
    const readyAt = new Date(lastActionAt).getTime() + COOLDOWN_SECONDS * 1000;
    const left = () => Math.min(COOLDOWN_SECONDS, Math.max(0, (readyAt - Date.now() - offsetMs) / 1000));
    const timer = setInterval(() => {
      const now = left();
      setCooldown({ after: lastActionAt, seconds: now });
      if (now === 0) clearInterval(timer);
    }, COOLDOWN_TICK_MS);
    return () => clearInterval(timer);
  }, [lastActionAt, offsetMs]);
  // A new action locks the buttons at once, before the first tick.
  return cooldown.after === lastActionAt ? cooldown.seconds : COOLDOWN_SECONDS;
}

interface StatProps {
  label: string;
  value: string;
  tone?: string;
  stat?: TrackedStat;
  bump: Bump;
}

function Stat({ label, value, tone = "text-ink", stat, bump }: StatProps) {
  const isBumped = stat !== undefined && bump.stats.has(stat);
  return (
    <div className="min-w-0 bg-surface px-3 py-2.5 sm:px-4">
      <dt className="text-[12px] text-ink-muted">{label}</dt>
      <dd className={`mt-0.5 truncate text-base font-semibold tabular-nums ${tone}`}>
        <span key={isBumped ? bump.tick : 0} className={`inline-block origin-left ${isBumped ? "animate-credits-bump" : ""}`}>
          {value}
        </span>
      </dd>
    </div>
  );
}

function Stats({ pilot, vitals, cooldown, bump }: { pilot: ConsolePilot; vitals: LiveVitals; cooldown: number; bump: Bump }) {
  const isLowOnMotivation = vitals.motivation < MINING_BALANCE.MOTIVATION_COST;
  return (
    <dl className="grid grid-cols-2 gap-px bg-edge sm:grid-cols-4">
      <Stat bump={bump} label="Level" value={String(pilot.level)} />
      <Stat bump={bump} label="XP" stat="xp" value={`${formatNumber(pilot.xp)} of ${formatNumber(pilot.level * 100)}`} />
      <Stat bump={bump} label="Credits" stat="credits" value={formatNumber(pilot.credits)} />
      <Stat bump={bump} label="Sector" value={pilot.currentSector} />
      <Stat bump={bump} label="Fuel" stat="fuel" value={`${vitals.fuel} of ${FUEL_CAP}`} tone={vitals.fuel === 0 ? "text-warning" : undefined} />
      <Stat bump={bump} label="Motivation" value={formatNumber(vitals.motivation)} tone={isLowOnMotivation ? "text-warning" : undefined} />
      <Stat bump={bump} label="Hull" stat="hull" value={`${vitals.hull}%`} tone={vitals.hull < LOW_HULL ? "text-danger" : undefined} />
      <Stat
        bump={bump}
        label="Recharge"
        value={cooldown > 0 ? `${cooldown.toFixed(1)}s` : "Ready"}
        tone={cooldown > 0 ? "text-ink-muted" : "text-success"}
      />
    </dl>
  );
}

/** Says when an empty tank or low motivation comes back. */
function Shortages({ pilot, vitals }: { pilot: ConsolePilot; vitals: LiveVitals }) {
  const nowMs = useBridgeNow();
  const digCost = MINING_BALANCE.MOTIVATION_COST;
  const isOutOfFuel = vitals.fuel === 0;
  const isLowOnMotivation = vitals.motivation < digCost;
  if (!isOutOfFuel && !isLowOnMotivation) return null;
  return (
    <div className="space-y-1.5 border-t border-warning/40 bg-warning/10 px-4 py-3 text-[13px] leading-relaxed text-ink">
      {isOutOfFuel ? (
        <p>
          <span className="font-semibold text-warning">Out of fuel.</span>{" "}
          <TimeLeft to={fuelReadyAt(vitals.fuel, 1, nowMs)} lead="1 fuel in" done="Fuel is landing" className="font-semibold" />, full tank in{" "}
          <TimeLeft to={fuelReadyAt(vitals.fuel, FUEL_CAP, nowMs)} done="a moment" className="font-semibold" />.
        </p>
      ) : null}
      {isLowOnMotivation ? (
        <p>
          <span className="font-semibold text-warning">{vitals.motivation === 0 ? "Out of motivation." : "Low motivation."}</span> A dig at the
          Mining Rig takes {digCost} and you have {vitals.motivation}.{" "}
          <TimeLeft to={motivationReadyAt(pilot, digCost)} lead="Enough in" done="Enough now" className="font-semibold" />. The actions below do
          not use motivation.
        </p>
      ) : null}
    </div>
  );
}

interface ActionCardProps {
  action: (typeof ACTIONS)[number];
  pilot: ConsolePilot;
  vitals: LiveVitals;
  isLocked: boolean;
  onAct: (action: ConsoleAction) => void;
}

function ActionCard({ action, pilot, vitals, isLocked, onAct }: ActionCardProps) {
  const nowMs = useBridgeNow();
  const block = actionBlock(action.id, { ...vitals, credits: pilot.credits });
  const isOff = isLocked || block !== null;
  return (
    <button
      type="button"
      aria-disabled={isOff || undefined}
      onClick={() => {
        if (!isOff) onAct(action.id);
      }}
      className={`flex min-h-[44px] flex-col rounded-control border px-3.5 py-3 text-left transition-colors last:max-md:col-span-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        block
          ? "cursor-not-allowed border-edge bg-surface-sunken/60"
          : `border-edge-strong bg-surface-raised ${isLocked ? "cursor-wait" : "hover:border-accent hover:bg-accent/10"}`
      }`}
    >
      <span className={`text-sm font-semibold ${block ? "text-ink-muted" : "text-ink"}`}>{action.label}</span>
      <span className="mt-0.5 text-[13px] leading-snug text-ink-muted">{action.result}</span>
      <span className={`mt-auto pt-2 text-[13px] font-semibold leading-snug ${block ? "text-warning" : "text-accent"}`}>
        {action.id === "repair" ? `${REPAIR.COST} credits` : fuelCostLabel(action.id)}
        {block?.kind === "fuel" ? (
          <span className="block">
            <TimeLeft to={fuelReadyAt(vitals.fuel, block.needed, nowMs)} lead="Ready in" done="Ready now" />
          </span>
        ) : block ? (
          <span className="block">{block.message}</span>
        ) : null}
      </span>
    </button>
  );
}

/** Vitals and the five console actions, each with what it really costs. */
export function ConsoleOps({ pilot, game }: { pilot: ConsolePilot; game: Console }) {
  const vitals = liveVitals(pilot, useBridgeNow());
  const cooldown = useCooldown(pilot.lastActionAt, game.offsetMs);
  const equipped = pilot.inventory.filter((item) => item.equipped);
  return (
    <>
      <Stats pilot={pilot} vitals={vitals} cooldown={cooldown} bump={game.bump} />
      <Shortages pilot={pilot} vitals={vitals} />
      <div className="border-t border-edge p-4">
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5">
          {ACTIONS.map((action) => (
            <ActionCard
              key={action.id}
              action={action}
              pilot={pilot}
              vitals={vitals}
              isLocked={cooldown > 0 || game.busy}
              onAct={(id) => void game.act(id)}
            />
          ))}
        </div>
        {equipped.length > 0 ? (
          <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">
            Equipped: {equipped.map((item) => item.name).join(", ")}.
            {equipped.some((item) => item.bonusType === "fuel") ? " Your gear sometimes saves 1 fuel." : ""}
          </p>
        ) : null}
      </div>
    </>
  );
}
