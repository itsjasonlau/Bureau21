import { MINING_BALANCE } from "@/lib/balance";
import type { FleetArt } from "@/lib/bridge/art";
import { CONTRACT_PLACES } from "@/lib/bridge/contract-places";
import { fleetAction } from "@/lib/bridge/fleet-action";
import { guardAction } from "@/lib/bridge/guard-action";
import type { PathStep } from "@/lib/bridge/path";
import { fuelReadyAt, type Means } from "@/lib/bridge/pilot-facts";
import type { DailyContractView } from "@/lib/daily-contracts";
import type { FirstSessionStep } from "@/lib/first-session";
import type { FleetState } from "@/lib/fleet/types";
import { formatDuration } from "@/lib/fleet-view/format";
import { MOTIVATION_REGEN_MS } from "@/lib/vitals";

export interface NextAction {
  title: string;
  detail: string;
  action: { label: string; href: string };
  /** A contract whose pay the button collects at once. */
  claimId?: string;
  /** The step of the path this belongs to, if any. */
  step?: PathStep["id"];
  isUrgent?: boolean;
  /** A moment worth counting down to. */
  clock?: { to: number; lead: string; done: string };
  /** True when there is nothing to do but wait for `clock`. */
  isWaiting?: boolean;
  /** Shown instead of the station, for moves about a place or a ship. */
  art?: FleetArt;
}

export interface NextActionInput {
  steps: readonly FirstSessionStep[];
  contracts: readonly DailyContractView[];
  means: Means;
  level: number;
  /** When motivation is enough for one dig. */
  canMineAt: number;
  unspentPoints: number;
  /** Null when the fleet module is unavailable. */
  fleet: FleetState | null;
  nowMs: number;
}

const STEP_COPY: Record<Exclude<FirstSessionStep["id"], "contract">, Omit<NextAction, "step">> = {
  outpost: {
    title: "Claim your outpost supplies",
    detail: "Free credits and XP. You can claim again every 24 hours.",
    action: { label: "Go to the Outpost", href: "/primaris/outpost" },
  },
  gym: {
    title: "Train at the gym",
    detail: "One session raises your strength, speed or endurance. Gym energy refills at midnight Hong Kong time.",
    action: { label: "Go to the Gym", href: "/gym" },
  },
  stats: {
    title: "Spend your stat points",
    detail: "You earned points by levelling up. They do nothing until you put them into a stat.",
    action: { label: "Open your character sheet", href: "/house" },
  },
  battle: {
    title: "Run the combat simulator",
    detail: "Test your gear before a real fight.",
    action: { label: "Open the simulator", href: "/battle/simulator" },
  },
};

/** The checklist steps a pilot can do right now. Contracts are handled on their own. */
function checklistAction({ steps, unspentPoints }: NextActionInput): NextAction | null {
  for (const step of steps) {
    if (step.done || step.id === "contract") continue;
    if (step.id === "stats" && unspentPoints === 0) continue;
    return { ...STEP_COPY[step.id], step: step.id };
  }
  return null;
}

/** Fuel still missing for one go at the contract, or null when something slower to get is missing. */
function fuelShort({ key }: DailyContractView, { means, level }: NextActionInput): number | null {
  const place = CONTRACT_PLACES[key];
  if (!place || place.canSuggest === false) return null;
  const { fuel = 0, ...others } = place.needs(level);
  const isShort = (Object.keys(others) as (keyof typeof others)[]).some((need) => means[need] < (others[need] ?? 0));
  return isShort ? null : Math.max(0, fuel - means.fuel);
}

const pay = (contract: DailyContractView) => `It pays ${contract.rewardCredits} credits and ${contract.rewardXp} XP.`;

function claimAction({ contracts }: NextActionInput): NextAction | null {
  const ready = contracts.find((contract) => contract.status === "ready");
  if (!ready) return null;
  return {
    title: `Claim your pay for ${ready.name}`,
    detail: `The contract is done. ${pay(ready)}`,
    action: { label: `Claim ${ready.rewardCredits} credits`, href: "#contracts" },
    claimId: ready.id,
    step: "contract",
  };
}

function contractAction(input: NextActionInput): NextAction | null {
  const share = ({ currentCount, targetCount }: DailyContractView) => currentCount / targetCount;
  const [best] = input.contracts
    .filter((contract) => contract.status === "in_progress")
    .flatMap((contract) => {
      const missing = fuelShort(contract, input);
      return missing === null ? [] : [{ contract, missing }];
    })
    .sort((a, b) => a.missing - b.missing || share(b.contract) - share(a.contract));
  if (!best) return null;
  const { contract, missing } = best;
  const { fuel } = input.means;
  const place = CONTRACT_PLACES[contract.key];
  return {
    title: `Work on a contract: ${contract.name}`,
    detail: `${contract.description} You have done ${contract.currentCount} of ${contract.targetCount}. ${pay(contract)}`,
    action: { label: `Go to the ${place.label}`, href: place.href },
    step: "contract",
    ...(missing > 0
      ? { clock: { to: fuelReadyAt(fuel, fuel + missing, input.nowMs), lead: "Enough fuel in", done: "You have enough fuel" }, isWaiting: true }
      : {}),
  };
}

function restAction({ canMineAt, nowMs, means }: NextActionInput): NextAction {
  const cost = MINING_BALANCE.MOTIVATION_COST;
  if (canMineAt > nowMs) {
    return {
      title: "Rest until your motivation returns",
      detail: `You have ${means.motivation} motivation and a dig takes ${cost}. You get 1 back every ${formatDuration(MOTIVATION_REGEN_MS)}, even while you are away.`,
      action: { label: "See who is in Town Hall", href: "/chat" },
      clock: { to: canMineAt, lead: "Enough to mine in", done: "You can mine now" },
      isWaiting: true,
    };
  }
  return {
    title: "Mine more ore",
    detail: "Ore is smelted into alloy, and alloy builds ships.",
    action: { label: "Go to the Mining Rig", href: "/primaris/mining-rig" },
  };
}

/**
 * The one thing to do next. Danger comes first, then money already earned, then
 * the first open step a pilot can act on, and waiting only when nothing else is left.
 */
export function chooseNextAction(input: NextActionInput): NextAction {
  const { fleet, nowMs, canMineAt } = input;
  const fleetMove = fleet ? fleetAction(fleet, { nowMs, canMineAt }) : null;
  return (
    (fleet && guardAction(fleet, nowMs)) ??
    claimAction(input) ??
    checklistAction(input) ??
    (fleetMove?.isWaiting ? null : fleetMove) ??
    contractAction(input) ??
    fleetMove ??
    restAction(input)
  );
}
