import { MINING_BALANCE } from "@/lib/balance";
import type { NextAction } from "@/lib/bridge/next-action";
import { hasWonRaid, MINING_HREF, ownLand, YARD_HREF } from "@/lib/bridge/path";
import { LAND, RAIDS, RAIDS_PER_DAY, SHIPS, TONS_PER_ALLOY, YARD } from "@/lib/fleet/config";
import { isEmpty, tonsOf } from "@/lib/fleet/rules";
import { SHIP_KEYS, type FleetState, type HoldingView, type IncomingView } from "@/lib/fleet/types";
import { nextStep } from "@/lib/fleet-view/first-steps";
import { formatDuration, formatNumber, formatTons } from "@/lib/fleet-view/format";
import { maxBatches, maxSmelt } from "@/lib/fleet-view/preview";
import { hktDayStart } from "@/lib/hkt";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Ships to have ready before land is suggested, as a share of the pirates there. */
const LAND_MARGIN = 1.25;

interface Timing {
  nowMs: number;
  canMineAt: number;
}

export const nextHktMidnight = (nowMs: number): number => hktDayStart(new Date(nowMs)).getTime() + DAY_MS;

export const soonestAttacks = (state: FleetState): IncomingView[] =>
  [...state.incoming].sort((a, b) => Date.parse(a.battleAt) - Date.parse(b.battleAt));

export const placeName = (state: FleetState, key: string): string =>
  state.holdings.find((holding) => holding.key === key)?.name ?? "your land";

/** Own land with no ships on it and none on the way. */
export function unguardedLand(state: FleetState): HoldingView[] {
  const isCovered = (key: string) =>
    state.fleets.some((fleet) => fleet.holdingKey === key && fleet.purpose === "garrison" && fleet.status !== "returning");
  return ownLand(state).filter((holding) => (!holding.garrison || isEmpty(holding.garrison)) && !isCovered(holding.key));
}

/** Whether ships sent now can still join the battle. */
function helpFor(state: FleetState, attack: IncomingView, nowMs: number): string {
  if (tonsOf(state.hangar) === 0) return "You have no ships ready to send.";
  const travelMs = (state.holdings.find((holding) => holding.key === attack.holdingKey)?.travelSeconds ?? 0) * 1000;
  return nowMs + travelMs < Date.parse(attack.battleAt)
    ? `Ships take ${formatDuration(travelMs)} to get there, so send help in time.`
    : "Ships sent now will arrive after this battle.";
}

/** Land about to be lost, or open to anyone. */
export function guardAction(state: FleetState, nowMs: number): NextAction | null {
  const [attack, ...others] = soonestAttacks(state);
  const bare = unguardedLand(state);
  if (attack) {
    const place = placeName(state, attack.holdingKey);
    const isBare = bare.some((holding) => holding.key === attack.holdingKey);
    const isReady = tonsOf(state.hangar) > 0;
    const more = others.length > 0 ? ` ${others.length} more ${others.length === 1 ? "attack is" : "attacks are"} coming.` : "";
    const guard = isBare ? " Nothing is guarding it, and empty land is lost without a fight." : "";
    return {
      title: `${place} is under attack`,
      detail: `${attack.attackerName} has a ${attack.size} fleet ${attack.status === "sieging" ? "there now" : "on the way"}.${guard} ${helpFor(state, attack, nowMs)}${more}`,
      action: isReady ? { label: `Defend ${place}`, href: "/war" } : { label: "Build ships", href: `${YARD_HREF}#order` },
      clock: { to: Date.parse(attack.battleAt), lead: "Battle in", done: "The battle is due now" },
      isUrgent: true,
    };
  }
  const open = bare.find((holding) => !holding.protectedUntil || Date.parse(holding.protectedUntil) <= nowMs) ?? bare[0];
  if (!open || tonsOf(state.hangar) === 0) return null;
  return {
    title: `Send ships to guard ${open.name}`,
    detail: `Nothing is guarding it, and empty land is taken without a fight. You have ${formatTons(tonsOf(state.hangar))} ready.`,
    action: { label: `Guard ${open.name}`, href: "/war#map" },
  };
}

const inYard = (href: string) => (href.startsWith("#") ? `${YARD_HREF}${href}` : href);

function waitForMotivation(title: string, canMineAt: number): NextAction {
  return {
    title,
    detail: `Ore comes from the Mining Rig and each dig takes ${MINING_BALANCE.MOTIVATION_COST} motivation. You get 1 back every 15 minutes, even while you are away.`,
    action: { label: "See the Shipyard", href: YARD_HREF },
    step: "ore",
    clock: { to: canMineAt, lead: "Enough to mine in", done: "You can mine now" },
    isWaiting: true,
  };
}

/** Ore is waiting, but the yard has done its smelting for now. */
function waitForYard(state: FleetState, nowMs: number): NextAction {
  const raids = state.raidsLeft === 0 ? { clock: { to: nextHktMidnight(nowMs), lead: "New raids in", done: "New raids are open" } } : {};
  return {
    title: "The yard needs time to recover",
    detail: `It can smelt ${YARD.CAPACITY_PER_DAY} ore a day and saves up to ${state.capacityMax}. You have ${formatNumber(state.ore)} ore ready for it.`,
    action: { label: "See the Shipyard", href: YARD_HREF },
    isWaiting: true,
    ...raids,
  };
}

/** Alloy for a batch, but not the credits. */
const lacksCredits = (state: FleetState): boolean => {
  const limits = SHIP_KEYS.map((ship) => ({ ...maxBatches(state, ship), hasAlloy: state.alloy >= SHIPS[ship].batchAlloy }));
  return limits.every((limit) => limit.batches === 0) && limits.some((limit) => limit.hasAlloy && limit.limitedBy === "credits");
};

const earnCredits = (state: FleetState): NextAction => ({
  title: "Earn credits to build ships",
  detail: `You have ${formatNumber(state.alloy)} alloy. Building costs ${state.buildCreditsPerAlloy} credits for each one, and you have ${formatNumber(state.credits)}. Contracts and console actions pay credits.`,
  action: { label: "See today's contracts", href: "#contracts" },
  step: "order",
});

/** Before the first raid is won: the same advice the fleet pages give. */
function firstRaidAction(state: FleetState, { nowMs, canMineAt }: Timing): NextAction {
  const next = nextStep(state, "yard");
  const href = inYard(next.action.href);
  if (href === MINING_HREF && canMineAt > nowMs) return waitForMotivation("Rest, then mine ore for your first ships", canMineAt);
  if (href === `${YARD_HREF}#order` && lacksCredits(state)) return earnCredits(state);
  if (href === `${YARD_HREF}#smelter` && state.capacity === 0) return { ...waitForYard(state, nowMs), step: "smelt" };
  if (state.raidsLeft === 0 && next.current === 1) {
    return {
      title: next.title, detail: next.detail, action: { ...next.action, href }, step: "raid",
      clock: { to: nextHktMidnight(nowMs), lead: "New raids in", done: "New raids are open" }, isWaiting: true,
    };
  }
  const step = next.current === 1 ? "raid" : href === MINING_HREF ? "ore" : state.alloy === 0 && !next.readyAt ? "smelt" : "order";
  return {
    title: next.title, detail: next.detail, action: { ...next.action, href }, step,
    ...(next.readyAt
      ? { clock: { to: Date.parse(next.readyAt), lead: "First ships ready in", done: "Your first ships are ready" }, isWaiting: true }
      : {}),
  };
}

function landAction(state: FleetState): NextAction | null {
  const underWay = state.fleets.filter((fleet) => fleet.purpose === "attack" && fleet.status !== "returning");
  const held = ownLand(state).length;
  if (held + underWay.length >= state.holdingLimit) return null;
  const title = held === 0 ? "Take your first land" : "Take more land";
  const [target] = state.holdings
    .filter((holding) => holding.pirateTons !== null && !underWay.some((fleet) => fleet.holdingKey === holding.key))
    .sort((a, b) => a.pirateTons! - b.pirateTons!);
  const ready = tonsOf(state.hangar);
  if (!target || ready < Math.max(LAND.MIN_ATTACK_TONS, target.pirateTons! * LAND_MARGIN)) return null;
  const unmet = state.landConditions.filter((condition) => !condition.met);
  if (unmet.length > 0) {
    if (unmet.some((condition) => condition.key !== "email")) return null;
    return {
      title: "Verify your email to take land",
      detail: "Fleet Command can send you the link. It is under Before you take land.",
      action: { label: "Go to Fleet Command", href: "/war#map" }, step: "land",
    };
  }
  return {
    title,
    detail: `${target.name} is the weakest pirate land, with ${formatTons(target.pirateTons!)}. You have ${formatTons(ready)} ready.`,
    action: { label: "Pick a target", href: "/war#map" }, step: "land",
  };
}

function raidAction(state: FleetState): NextAction | null {
  const ready = tonsOf(state.hangar);
  if (state.raidsLeft === 0 || ready < RAIDS.picket.tons) return null;
  return {
    title: "Raid the pirates",
    detail: `${state.raidsLeft} of ${RAIDS_PER_DAY} raids left today. A win pays ${formatNumber(RAIDS.picket.credits)} to ${formatNumber(RAIDS.flotilla.credits)} credits and some ore. You have ${formatTons(ready)} ready.`,
    action: { label: "Plan a raid", href: "/war#raids" },
  };
}

function supplyAction(state: FleetState, { nowMs, canMineAt }: Timing): NextAction | null {
  const mine = ownLand(state).find((holding) => holding.oreReady > 0);
  const smeltable = maxSmelt(state);
  if (smeltable > 0) {
    return {
      title: "Smelt your ore into alloy",
      detail: `You have ${formatNumber(state.ore)} ore, and the yard can smelt ${formatNumber(smeltable)} now.`,
      action: { label: "Go to the smelter", href: `${YARD_HREF}#smelter` },
    };
  }
  if (state.orders.length < YARD.MAX_OPEN_ORDERS && SHIP_KEYS.some((ship) => maxBatches(state, ship).batches > 0)) {
    return {
      title: "Order more ships",
      detail: `You have ${formatNumber(state.alloy)} alloy. Each one builds ${TONS_PER_ALLOY} tons of ships.`,
      action: { label: "Order ships", href: `${YARD_HREF}#order` },
    };
  }
  if (state.orders.length < YARD.MAX_OPEN_ORDERS && lacksCredits(state)) return earnCredits(state);
  if (mine) {
    return {
      title: `Collect ore from ${mine.name}`,
      detail: `${formatNumber(mine.oreReady)} ore is waiting there.`,
      action: { label: "Go to your land", href: "/war#map" },
    };
  }
  if (state.ore > 0 || canMineAt > nowMs) return null;
  return {
    title: "Mine more ore",
    detail: "Ore is smelted into alloy, and alloy builds ships.",
    action: { label: "Go to the Mining Rig", href: MINING_HREF },
  };
}

/** The soonest thing in motion, when there is nothing to do but wait for it. */
function waitAction(state: FleetState, { nowMs, canMineAt }: Timing): NextAction {
  const [order] = [...state.orders].sort((a, b) => Date.parse(a.completesAt) - Date.parse(b.completesAt));
  if (order) {
    return {
      title: "Your ships are being built",
      detail: "They go to your hangar by themselves, even while you are away.",
      action: { label: "See the build queue", href: `${YARD_HREF}#queue` },
      clock: { to: Date.parse(order.completesAt), lead: "Next ships in", done: "The next ships are ready" }, isWaiting: true,
    };
  }
  if (canMineAt > nowMs) return waitForMotivation("Rest, then mine more ore", canMineAt);
  return waitForYard(state, nowMs);
}

/** The best fleet move, or what to wait for. */
export function fleetAction(state: FleetState, timing: Timing): NextAction {
  if (!hasWonRaid(state)) return firstRaidAction(state, timing);
  return landAction(state) ?? raidAction(state) ?? supplyAction(state, timing) ?? waitAction(state, timing);
}
