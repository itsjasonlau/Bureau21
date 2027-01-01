import { LAND, NO_SHIPS, SHIPS, YARD } from "@/lib/fleet/config";
import { seededRandom } from "@/lib/fleet/random";
import { SHIP_KEYS, type LandCondition, type ShipCounts, type ShipKey } from "@/lib/fleet/types";
import { hktHour } from "@/lib/hkt";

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

/** Whole units earned since `since`. The marker moves only past units granted, or to now when full. */
function accrue(have: number, since: Date, now: Date, perDay: number, max: number): { amount: number; since: Date } {
  const elapsed = now.getTime() - since.getTime();
  if (elapsed <= 0) return { amount: have, since };
  const units = Math.floor((elapsed * perDay) / DAY_MS);
  if (have + units >= max) return { amount: max, since: now };
  return { amount: have + units, since: new Date(since.getTime() + Math.ceil((units * DAY_MS) / perDay)) };
}

export function accrueCapacity(capacity: number, capacityAt: Date, now: Date): { capacity: number; capacityAt: Date } {
  const { amount, since } = accrue(capacity, capacityAt, now, YARD.CAPACITY_PER_DAY, YARD.CAPACITY_MAX);
  return { capacity: amount, capacityAt: since };
}

/** Ore waiting at a mine, and the marker to store when it is collected. */
export function mineOreReady(claimedAt: Date, now: Date): { ore: number; claimedAt: Date } {
  const { amount, since } = accrue(0, claimedAt, now, LAND.MINE_ORE_PER_DAY, LAND.MINE_ORE_MAX);
  return { ore: amount, claimedAt: since };
}

export function orderCost(
  ship: ShipKey,
  batches: number,
  creditsPerAlloy: number,
): { quantity: number; alloy: number; credits: number; buildMs: number } {
  const alloy = SHIPS[ship].batchAlloy * batches;
  return {
    quantity: SHIPS[ship].batch * batches,
    alloy,
    credits: alloy * creditsPerAlloy,
    buildMs: alloy * YARD.BUILD_MS_PER_ALLOY,
  };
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

export function sizeBand(tons: number): "small" | "medium" | "large" {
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
    { key: "age", met: hours === 0, label: `Account ${ACCOUNT_DAYS} days old${hours > 0 ? `. ${hoursToGo(hours)}` : ""}` },
  ];
}

/** Why a pilot cannot take land yet, or null. */
export function launchBlock(pilot: LandApplicant, now: Date): string | null {
  const unmet = landConditions(pilot, now).find((condition) => !condition.met);
  if (!unmet) return null;
  if (unmet.key !== "age") return `${unmet.label} before you take land.`;
  return `Your account must be ${ACCOUNT_DAYS} days old before you take land. ${hoursToGo(hoursUntilOldEnough(pilot, now))}`;
}
