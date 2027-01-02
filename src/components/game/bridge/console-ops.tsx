"use client";

import { useEffect, useState } from "react";
import { TimeLeft, useBridgeNow } from "@/components/game/bridge/clock";
import type { Bump, Console, ConsolePilot } from "@/components/game/bridge/use-console";
import { fuelReadyAt, liveVitals, type LiveVitals } from "@/lib/bridge/pilot-facts";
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
    <div className="min-w-0 max-md:last:col-span-2">
      <dt className="text-[14px] text-ink-muted">{label}</dt>
      <dd className={`text-[16px] font-semibold tabular-nums ${tone}`}>
        <span key={isBumped ? bump.tick : 0} className={`inline-block origin-left ${isBumped ? "animate-credits-bump" : ""}`}>
          {value}
        </span>
      </dd>
    </div>
  );
}

/** What the actions spend and earn. */
function Stats({ pilot, vitals, bump }: { pilot: ConsolePilot; vitals: LiveVitals; bump: Bump }) {
  return (
    <dl className="grid grid-cols-2 gap-x-2.5 gap-y-3 md:grid-cols-5">
      <Stat bump={bump} label="Fuel" stat="fuel" value={`${vitals.fuel} of ${FUEL_CAP}`} tone={vitals.fuel === 0 ? "text-warning" : undefined} />
      <Stat bump={bump} label="Hull" stat="hull" value={`${vitals.hull}%`} tone={vitals.hull < LOW_HULL ? "text-danger" : undefined} />
      <Stat bump={bump} label="Credits" stat="credits" value={formatNumber(pilot.credits)} />
      <Stat bump={bump} label="XP" stat="xp" value={`${formatNumber(pilot.xp)} of ${formatNumber(pilot.level * 100)}`} />
      <Stat bump={bump} label="Sector" value={pilot.currentSector} />
    </dl>
  );
}

function OutOfFuel() {
  const nowMs = useBridgeNow();
  return (
    <p className="mt-4 text-[14px] leading-relaxed text-ink">
      <span className="font-semibold text-warning">Out of fuel.</span>{" "}
      <TimeLeft to={fuelReadyAt(0, 1, nowMs)} lead="1 fuel in" done="Fuel is landing" className="font-semibold" />, full tank in{" "}
      <TimeLeft to={fuelReadyAt(0, FUEL_CAP, nowMs)} done="a moment" className="font-semibold" />.
    </p>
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
      className={`flex min-h-[44px] flex-col rounded-control border px-3.5 py-3 text-left transition last:max-md:col-span-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        block
          ? "cursor-not-allowed border-edge bg-surface-sunken/60"
          : `border-edge-strong bg-surface-raised ${isLocked ? "cursor-wait opacity-60" : "hover:border-accent hover:bg-accent/10"}`
      }`}
    >
      <span className={`text-[15px] font-semibold ${block ? "text-ink-muted" : "text-ink"}`}>{action.label}</span>
      <span className="mt-0.5 text-[14px] leading-snug text-ink-muted">{action.result}</span>
      <span className={`mt-auto pt-2 text-[14px] font-semibold leading-snug ${block?.kind === "fuel" || block?.kind === "credits" ? "text-warning" : block ? "text-ink-muted" : "text-accent"}`}>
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
  const savesFuel = pilot.inventory.some((item) => item.equipped && item.bonusType === "fuel");
  return (
    <div className="p-4">
      <Stats pilot={pilot} vitals={vitals} bump={game.bump} />
      {vitals.fuel === 0 ? <OutOfFuel /> : null}
      <div className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-5">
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
      {savesFuel ? <p className="mt-3 text-[14px] text-ink-muted">Your engine sometimes saves 1 fuel.</p> : null}
    </div>
  );
}
