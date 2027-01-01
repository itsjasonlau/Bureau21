import { MINING_BALANCE } from "@/lib/balance";
import { pirateArt, placeArt, shipArt } from "@/lib/bridge/art";
import { canOrderShips, reinforceAction } from "@/lib/bridge/guard-action";
import type { NextAction } from "@/lib/bridge/next-action";
import { firstOrderNote, hasWonRaid, MINING_HREF, ownLand, YARD_HREF } from "@/lib/bridge/path";
import { LAND, RAIDS, RAIDS_PER_DAY, SHIPS, TONS_PER_ALLOY, YARD } from "@/lib/fleet/config";
import { capacityPerDay, tonsOf } from "@/lib/fleet/rules";
import { SHIP_KEYS, type FleetState, type ShipKey } from "@/lib/fleet/types";
import { nextStep } from "@/lib/fleet-view/first-steps";
import { formatDuration, formatNumber, formatTons } from "@/lib/fleet-view/format";
import { maxBatches, maxSmelt } from "@/lib/fleet-view/preview";
import { hktDayStart } from "@/lib/hkt";
import { MOTIVATION_REGEN_MS } from "@/lib/vitals";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Ships to have ready before land is suggested, as a share of the pirates there. */
const LAND_MARGIN = 1.25;

interface Timing {
  nowMs: number;
  canMineAt: number;
}

export const nextHktMidnight = (nowMs: number): number => hktDayStart(new Date(nowMs)).getTime() + DAY_MS;

const inYard = (href: string) => (href.startsWith("#") ? `${YARD_HREF}${href}` : href);

const HOUR_MS = 60 * 60 * 1000;

/** Whole hours or days, for waits too long to care about minutes. */
function formatLongWait(ms: number): string {
  if (ms < HOUR_MS) return formatDuration(ms);
  const days = Math.round(ms / DAY_MS);
  return days >= 2 ? `${days} days` : formatDuration(Math.round(ms / HOUR_MS) * HOUR_MS);
}

/** The heaviest class in the hangar. */
const flagship = (state: FleetState): ShipKey =>
  [...SHIP_KEYS].sort((a, b) => SHIPS[b].tons - SHIPS[a].tons).find((ship) => state.hangar[ship] > 0) ?? "clerk";

function waitForMotivation(title: string, canMineAt: number): NextAction {
  return {
    title,
    detail: `Ore comes from the Mining Rig and each dig takes ${MINING_BALANCE.MOTIVATION_COST} motivation. You get 1 back every ${formatDuration(MOTIVATION_REGEN_MS)}, even while you are away.`,
    action: { label: "See the Shipyard", href: YARD_HREF },
    step: "ore",
    clock: { to: canMineAt, lead: "Enough to mine in", done: "You can mine now" },
    isWaiting: true,
  };
}

/**
 * Ore is waiting, but the yard has done its smelting for now. The state has whole
 * units only, so this gives lengths of time. A countdown would start over at every refresh.
 */
function waitForYard(state: FleetState, nowMs: number): NextAction {
  const perDay = state.capacityPerDay ?? capacityPerDay(ownLand(state).length);
  const room = Math.min(state.ore, state.capacityMax);
  const all = room > 1 ? ` ${room < state.ore ? `The first ${formatNumber(room)}` : `All ${formatNumber(room)}`} of your ore will fit in about ${formatLongWait((room * DAY_MS) / perDay)}.` : "";
  const raids = state.raidsLeft === 0 ? { clock: { to: nextHktMidnight(nowMs), lead: "New raids in", done: "New raids are open" } } : {};
  return {
    title: "The yard needs time to recover",
    detail: `It has smelted all it can for now, and has room for 1 more ore every ${formatDuration(DAY_MS / perDay)}.${all}`,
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

const TITLES_AFTER_A_LOSS: Partial<Record<NonNullable<NextAction["step"]>, string>> = {
  ore: "Mine ore for new ships", order: "Build new ships",
};

/** The fleet pages greet every empty hangar as a first fleet. A pilot who lost theirs has ordered before. */
function firstBuildCopy(state: FleetState, step: NonNullable<NextAction["step"]>, copy: { title: string; detail: string }) {
  if (state.isFirstOrder && step === "order") return { ...copy, detail: `${copy.detail} ${firstOrderNote(state)}` };
  const title = state.isFirstOrder === false && tonsOf(state.hangar) === 0 ? TITLES_AFTER_A_LOSS[step] : undefined;
  return title ? { ...copy, title } : copy;
}

/** Before the first raid is won: the same advice the fleet pages give. */
function firstRaidAction(state: FleetState, { nowMs, canMineAt }: Timing): NextAction {
  const next = nextStep(state, "yard");
  const href = inYard(next.action.href);
  if (href === MINING_HREF && canMineAt > nowMs) return waitForMotivation(`Rest, then mine ore for your ${state.isFirstOrder === false ? "new" : "first"} ships`, canMineAt);
  if (href === `${YARD_HREF}#order` && lacksCredits(state)) return earnCredits(state);
  if (href === `${YARD_HREF}#smelter` && state.capacity === 0) return { ...waitForYard(state, nowMs), step: "smelt" };
  if (state.raidsLeft === 0 && next.current === 1) {
    return {
      title: next.title, detail: next.detail, action: { ...next.action, href }, step: "raid",
      clock: { to: nextHktMidnight(nowMs), lead: "New raids in", done: "New raids are open" }, isWaiting: true,
    };
  }
  if (next.readyAt) {
    return {
      title: next.title, detail: next.detail, action: { ...next.action, href }, step: "order", art: shipArt(state.orders[0].ship),
      clock: { to: Date.parse(next.readyAt), lead: "Ships ready in", done: "Your ships are ready" }, isWaiting: true,
    };
  }
  const step = next.current === 1 ? "raid" : href === MINING_HREF ? "ore" : href === `${YARD_HREF}#smelter` ? "smelt" : "order";
  return {
    ...firstBuildCopy(state, step, next), action: { ...next.action, href }, step,
    ...(step === "raid" ? { art: pirateArt("clerk") } : step === "order" ? { art: shipArt("clerk") } : {}),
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
    action: { label: "Pick a target", href: "/war#map" }, step: "land", art: placeArt(target.kind),
  };
}

const RAIDS_BY_SIZE = Object.values(RAIDS).sort((a, b) => b.tons - a.tons);

function raidAction(state: FleetState): NextAction | null {
  const ready = tonsOf(state.hangar);
  const raid = RAIDS_BY_SIZE.find(({ tons }) => tons <= ready);
  if (state.raidsLeft === 0 || !raid) return null;
  const prizes = [`${formatNumber(raid.credits)} credits`, `${raid.ore} ore`, ...(raid.alloy > 0 ? [`${raid.alloy} alloy`] : [])];
  return {
    title: "Raid the pirates",
    detail: `You have ${formatTons(ready)} ready. The largest raid you can match is the ${raid.name.toLowerCase()}, with ${formatTons(raid.tons)}. A win pays ${prizes.slice(0, -1).join(", ")} and ${prizes.at(-1)}. ${state.raidsLeft} of ${RAIDS_PER_DAY} raids left today.`,
    action: { label: "Plan a raid", href: "/war#raids" },
    art: pirateArt("bailiff"),
  };
}

const SMALLEST_BATCH_TONS = Math.min(...SHIP_KEYS.map((ship) => SHIPS[ship].batch * SHIPS[ship].tons));
const isDockFull = (state: FleetState): boolean => state.dockMax - state.dockUsed < SMALLEST_BATCH_TONS;

function dockAction(state: FleetState): NextAction | null {
  const step = state.dockUpgrade;
  if (!step || !isDockFull(state) || state.alloy < step.alloy || state.credits < step.credits) return null;
  return {
    title: "Enlarge your dock",
    detail: `It is full, so you cannot order more ships. You can make it ${formatTons(step.dockMax)} for ${formatNumber(step.alloy)} alloy and ${formatNumber(step.credits)} credits.`,
    action: { label: "Go to the Shipyard", href: `${YARD_HREF}#dock` },
    art: placeArt("dock"),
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
  if (canOrderShips(state)) {
    return {
      title: "Order more ships",
      detail: `You have ${formatNumber(state.alloy)} alloy. Each one builds ${TONS_PER_ALLOY} tons of ships.`,
      action: { label: "Order ships", href: `${YARD_HREF}#order` },
      art: shipArt(flagship(state)),
    };
  }
  if (state.orders.length < YARD.MAX_OPEN_ORDERS && !isDockFull(state) && lacksCredits(state)) return earnCredits(state);
  if (mine) {
    return {
      title: `Collect ore from ${mine.name}`,
      detail: `${formatNumber(mine.oreReady)} ore is waiting there.`,
      action: { label: "Go to your land", href: "/war#map" },
      art: placeArt(mine.kind),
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
      art: shipArt(order.ship),
    };
  }
  if (canMineAt > nowMs) return waitForMotivation("Rest, then mine more ore", canMineAt);
  return waitForYard(state, nowMs);
}

/** The best fleet move, or what to wait for. */
export function fleetAction(state: FleetState, timing: Timing): NextAction {
  if (!hasWonRaid(state)) return firstRaidAction(state, timing);
  return reinforceAction(state, timing.nowMs) ?? landAction(state) ?? dockAction(state) ?? raidAction(state) ?? supplyAction(state, timing) ?? waitAction(state, timing);
}
