import { DOCK_UPGRADES, LAND, NO_SHIPS, PIRATE_ATTACK, SHIPS, YARD } from "@/lib/fleet/config";
import { seededRandom } from "@/lib/fleet/random";
import { SHIP_KEYS, type LandCondition, type ShipCounts, type ShipKey, type SizeBand } from "@/lib/fleet/types";
import { hktDayNumber, hktDayStart, hktHour, isSameHktDay } from "@/lib/hkt";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** One hour change can skip at most a day, so a match always falls inside two days. */
const SLOT_SEARCH_HOURS = 48;

/* Ships */

export function tonsOf(ships: ShipCounts): number {
  return SHIP_KEYS.reduce((sum, key) => sum + ships[key] * SHIPS[key].tons, 0);
}

export function addShips(a: ShipCounts, b: ShipCounts): ShipCounts {
  return SHIP_KEYS.reduce((sum, key) => ({ ...sum, [key]: a[key] + b[key] }), NO_SHIPS);
}

/** Null when `a` does not have the ships. */
export function subtractShips(a: ShipCounts, b: ShipCounts): ShipCounts | null {
  if (SHIP_KEYS.some((key) => a[key] < b[key])) return null;
  return SHIP_KEYS.reduce((left, key) => ({ ...left, [key]: a[key] - b[key] }), NO_SHIPS);
}

export function isEmpty(ships: ShipCounts): boolean {
  return SHIP_KEYS.every((key) => ships[key] <= 0);
}

/* Yard and mines */

export interface YardClock {
  capacity: number;
  /** What is earned toward the next unit, in units of 1 / DAY_MS, so no fraction is ever rounded. */
  capacityPart: number;
  capacityAt: Date;
}

/** A stretch of time in which a pilot held one holding. */
export interface LandTenure {
  startsAt: Date;
  endsAt: Date | null;
}

export const capacityPerDay = (holdings: number): number =>
  YARD.CAPACITY_PER_DAY + holdings * YARD.CAPACITY_PER_HOLDING_PER_DAY;

/** Capacity at `now`, with each period credited at the rate for the land held in it. */
export function accrueCapacity(yard: YardClock, land: readonly LandTenure[], now: Date): YardClock {
  if (now <= yard.capacityAt) return yard;
  const changes = land
    .flatMap(({ startsAt, endsAt }) => (endsAt ? [startsAt, endsAt] : [startsAt]))
    .filter((at) => at > yard.capacityAt && at < now)
    .sort((a, b) => a.getTime() - b.getTime());
  return [...changes, now].reduce<YardClock>((clock, until) => {
    const from = clock.capacityAt;
    const held = land.filter(({ startsAt, endsAt }) => startsAt <= from && (!endsAt || endsAt > from)).length;
    const parts = clock.capacityPart + (until.getTime() - from.getTime()) * capacityPerDay(held);
    const capacity = clock.capacity + Math.floor(parts / DAY_MS);
    if (capacity >= YARD.CAPACITY_MAX) return { capacity: YARD.CAPACITY_MAX, capacityPart: 0, capacityAt: until };
    return { capacity, capacityPart: parts % DAY_MS, capacityAt: until };
  }, { capacity: yard.capacity, capacityPart: yard.capacityPart, capacityAt: yard.capacityAt });
}

/** Ore waiting at a mine, and the marker to store when it is collected. Part units stay in the marker. */
export function mineOreReady(claimedAt: Date, now: Date): { ore: number; claimedAt: Date } {
  const elapsed = now.getTime() - claimedAt.getTime();
  if (elapsed <= 0) return { ore: 0, claimedAt };
  const ore = Math.floor((elapsed * LAND.MINE_ORE_PER_DAY) / DAY_MS);
  if (ore >= LAND.MINE_ORE_MAX) return { ore: LAND.MINE_ORE_MAX, claimedAt: now };
  return { ore, claimedAt: new Date(claimedAt.getTime() + Math.ceil((ore * DAY_MS) / LAND.MINE_ORE_PER_DAY)) };
}

export function orderCost(
  ship: ShipKey,
  batches: number,
  creditsPerAlloy: number,
  isFirstOrder = false,
): { quantity: number; alloy: number; credits: number; buildMs: number } {
  const alloy = SHIPS[ship].batchAlloy * batches;
  const buildMs = alloy * YARD.BUILD_MS_PER_ALLOY;
  const isQuick = isFirstOrder && alloy <= YARD.FIRST_ORDER_MAX_ALLOY;
  return {
    quantity: SHIPS[ship].batch * batches,
    alloy,
    credits: alloy * creditsPerAlloy,
    buildMs: isQuick ? Math.min(buildMs, YARD.FIRST_ORDER_MAX_MS) : buildMs,
  };
}

export const dockTonsAt = (level: number): number => YARD.DOCK_TONS + level * YARD.DOCK_STEP_TONS;

/** The next step from `level`, or null at the top. */
export function dockUpgradeFrom(level: number): { alloy: number; credits: number; dockTons: number } | null {
  const cost = DOCK_UPGRADES[level];
  return cost ? { ...cost, dockTons: dockTonsAt(level + 1) } : null;
}

/* Defence hours */

export interface DefenceHours {
  defenceHour: number;
  pendingDefenceHour: number | null;
  pendingDefenceHourAt: Date | null;
}

export function activeDefenceHour(h: DefenceHours, at: Date): number {
  const hasChanged = h.pendingDefenceHour !== null && h.pendingDefenceHourAt !== null && at >= h.pendingDefenceHourAt;
  return hasChanged ? h.pendingDefenceHour! : h.defenceHour;
}

/** First defence hour at or after `earliest`, using the hour in force at each candidate. */
function slotFrom(h: DefenceHours, earliest: number): Date {
  const first = Math.ceil(earliest / HOUR_MS) * HOUR_MS;
  for (let i = 0; i < SLOT_SEARCH_HOURS; i += 1) {
    const slot = new Date(first + i * HOUR_MS);
    if (hktHour(slot) === activeDefenceHour(h, slot)) return slot;
  }
  throw new Error("Defence hour must be a whole number from 0 to 23");
}

export function battleTimeFor(holding: DefenceHours & { protectedUntil: Date | null }, arrivedAt: Date): Date {
  return slotFrom(holding, Math.max(arrivedAt.getTime() + LAND.MIN_SIEGE_MS, holding.protectedUntil?.getTime() ?? 0));
}

/** The next defence hour strictly after `after`, for besiegers who wait their turn. */
export function nextDefenceSlot(holding: DefenceHours, after: Date): Date {
  return slotFrom(holding, after.getTime() + 1);
}

/* Pirate attacks */

/** A week after `from`, never under protection. Counting notice from `now` skips the attacks missed in a long gap. */
export function nextPirateAttack(holding: DefenceHours & { protectedUntil: Date | null }, from: Date, now: Date): Date {
  return slotFrom(holding, Math.max(
    from.getTime() + PIRATE_ATTACK.EVERY_MS,
    now.getTime() + PIRATE_ATTACK.MIN_NOTICE_MS,
    holding.protectedUntil?.getTime() ?? 0,
  ));
}

/**
 * The attack that was due on land one player takes from another. Trading land
 * cannot put it off, and neither can settling it late: protection, a day at
 * least, is the notice. Only when that time has gone by is there a new day of it.
 */
export function carriedPirateAttack(holding: DefenceHours & { protectedUntil: Date }, dueAt: Date, now: Date): Date {
  const attackAt = slotFrom(holding, Math.max(dueAt.getTime(), holding.protectedUntil.getTime()));
  return attackAt > now ? attackAt : slotFrom(holding, now.getTime() + PIRATE_ATTACK.MIN_NOTICE_MS);
}

export const isPirateAttackShown = (attackAt: Date, now: Date): boolean =>
  attackAt.getTime() - now.getTime() <= PIRATE_ATTACK.SHOWN_MS;

/** The attack after a change of defence hour: the new hour on the same day, so it cannot be put off. */
export function keepPirateDay(holding: DefenceHours, attackAt: Date, now: Date): Date {
  if (isPirateAttackShown(attackAt, now)) return attackAt;
  const moved = slotFrom(holding, hktDayStart(attackAt).getTime());
  return isSameHktDay(moved, attackAt) ? moved : attackAt;
}

/** What pirates bring against land they usually hold with `landTons`. */
export function pirateAttackTons(garrisonTons: number, landTons: number): number {
  if (garrisonTons <= 0) return landTons;
  const wanted = Math.max(garrisonTons * PIRATE_ATTACK.GARRISON_SHARE, landTons * PIRATE_ATTACK.LAND_SHARE);
  return Math.min(LAND.BATTLE_LIMIT_TONS, Math.floor(wanted));
}

/**
 * Did these pirates come with land taken from another player? Otherwise they
 * come a week after the capture at the soonest. Compared by day, because a new
 * defence hour can move them within theirs.
 */
export const arePiratesCarried = (capturedAt: Date, attackAt: Date): boolean =>
  hktDayNumber(attackAt) < hktDayNumber(new Date(capturedAt.getTime() + PIRATE_ATTACK.EVERY_MS));

/** When a siege and pirates are due in the same hour the larger force fights. A tie goes to the pilot. */
export const piratesGoFirst = (pirateTons: number, besiegerTons: number): boolean => pirateTons > besiegerTons;

/* Fleets */

type Besieger = { id: string; tons: number; arrivesAt: Date };

function goesFirst(a: Besieger, b: Besieger): boolean {
  if (a.tons !== b.tons) return a.tons > b.tons;
  const gap = a.arrivesAt.getTime() - b.arrivesAt.getTime();
  return gap === 0 ? a.id < b.id : gap < 0;
}

export function pickBesieger<T extends Besieger>(fleets: readonly T[]): T {
  if (fleets.length === 0) throw new Error("No besieging fleet to pick from");
  return fleets.reduce((best, fleet) => (goesFirst(fleet, best) ? fleet : best));
}

const LEAD_SHARE_MIN = 0.5;
const LEAD_SHARE_SPREAD = 0.2;

/** A mix led by one random ship type. Clerks fill the last few tons. */
export function pirateFleet(tons: number, seed: string): ShipCounts {
  const random = seededRandom(`pirates:${seed}`);
  const lead = SHIP_KEYS[Math.floor(random() * SHIP_KEYS.length)];
  const leadShare = LEAD_SHARE_MIN + LEAD_SHARE_SPREAD * random();
  const split = random();
  const others = SHIP_KEYS.filter((key) => key !== lead);
  const shareOf = (key: ShipKey) => (key === lead ? leadShare : (1 - leadShare) * (key === others[0] ? split : 1 - split));
  const shipsWithin = (key: ShipKey, room: number) =>
    Math.min(Math.floor(room / SHIPS[key].tons), Math.round((shareOf(key) * tons) / SHIPS[key].tons));

  const inspector = shipsWithin("inspector", tons);
  const afterInspectors = tons - inspector * SHIPS.inspector.tons;
  const bailiff = shipsWithin("bailiff", afterInspectors);
  return { clerk: Math.floor(afterInspectors - bailiff * SHIPS.bailiff.tons), bailiff, inspector };
}

export function sizeBand(tons: number): SizeBand {
  if (tons * 3 <= LAND.BATTLE_LIMIT_TONS) return "small";
  return tons * 3 <= LAND.BATTLE_LIMIT_TONS * 2 ? "medium" : "large";
}

/* Who may take land */

interface LandApplicant {
  accountCreatedAt: Date;
  raidsFinished: number;
  emailOk: boolean;
}

function hoursUntilOldEnough({ accountCreatedAt }: LandApplicant, now: Date): number {
  const waitMs = accountCreatedAt.getTime() + LAND.MIN_ACCOUNT_AGE_MS - now.getTime();
  return Math.max(0, Math.ceil(waitMs / HOUR_MS));
}

const ACCOUNT_DAYS = LAND.MIN_ACCOUNT_AGE_MS / DAY_MS;
const hoursToGo = (hours: number) => `About ${hours} ${hours === 1 ? "hour" : "hours"} to go.`;

/** Everything a pilot needs before taking land, done or not. */
export function landConditions(pilot: LandApplicant, now: Date): LandCondition[] {
  const hours = hoursUntilOldEnough(pilot, now);
  return [
    { key: "raid", met: pilot.raidsFinished >= 1, label: "Win one pirate raid" },
    { key: "email", met: pilot.emailOk, label: "Verify your email address" },
    { key: "age", met: hours === 0, label: `Account at least ${ACCOUNT_DAYS} days old${hours > 0 ? `. ${hoursToGo(hours)}` : ""}` },
  ];
}

/** Why a pilot cannot take land yet, or null. */
export function launchBlock(pilot: LandApplicant, now: Date): string | null {
  const unmet = landConditions(pilot, now).find((condition) => !condition.met);
  if (!unmet) return null;
  if (unmet.key !== "age") return `${unmet.label} before you take land.`;
  return `Your account must be ${ACCOUNT_DAYS} days old before you take land. ${hoursToGo(hoursUntilOldEnough(pilot, now))}`;
}
