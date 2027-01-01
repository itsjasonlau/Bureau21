import { randomUUID } from "crypto";
import { expect, vi } from "vitest";
import { LAND, NO_SHIPS } from "@/lib/fleet/config";
import type { Commander } from "@/lib/fleet/server/command";
import { toCounts, toStacks } from "@/lib/fleet/server/store";
import { addShips, tonsOf } from "@/lib/fleet/rules";
import { SHIP_KEYS, type ShipCounts } from "@/lib/fleet/types";
import { prisma } from "@/lib/prisma";

export const HOUR = 3_600_000;
export const key = (): string => randomUUID();
export const ships = (counts: Partial<ShipCounts>): ShipCounts => ({ ...NO_SHIPS, ...counts });

/** Noon in Hong Kong: 8 hours before the default defence hour. */
export const NOON = new Date("2027-03-01T04:00:00Z");

/** Only Date is faked, so database timeouts stay real. */
export function setNow(at: Date): void {
  vi.useFakeTimers({ toFake: ["Date"], now: at });
}

export const later = (ms: number): void => setNow(new Date(Date.now() + ms));

export async function resetDb(): Promise<void> {
  await prisma.user.deleteMany();
  await prisma.holding.deleteMany();
  await prisma.fleetBattle.deleteMany();
  await prisma.fleetLedger.deleteMany();
}

interface PilotSeed { name?: string; ore?: number; credits?: number; alloy?: number; capacity?: number; ships?: Partial<ShipCounts> }

/** A pilot who may take land. Opening ships and alloy get ledger rows too. */
export async function makePilot(seed: PilotSeed = {}): Promise<Commander> {
  const { name = `Pilot ${key().slice(0, 6)}`, ore = 1_000, credits = 100_000, alloy = 0, capacity = 60 } = seed;
  const hangar = toStacks(ships(seed.ships ?? {}));
  const user = await prisma.user.create({
    data: {
      name, createdAt: new Date(NOON.getTime() - 30 * 24 * HOUR), emailVerified: NOON,
      pilotState: {
        create: {
          callsign: name, ore, credits,
          shipyard: { create: { alloy, capacity, capacityAt: new Date(), raidsFinished: 1 } },
          hangar: { create: hangar },
        },
      },
    },
    include: { pilotState: true },
  });
  const pilotId = user.pilotState!.id;
  const opening = [{ shipKey: "alloy", quantity: alloy }, ...hangar];
  await prisma.fleetLedger.createMany({
    data: opening.map(({ shipKey, quantity }) => ({
      pilotId, kind: "opening", itemKey: shipKey, delta: quantity, refId: "opening", uniqueKey: `opening:${pilotId}:${shipKey}`,
    })),
  });
  return { userId: user.id, pilotId };
}

export const defaultTravel = { departedAt: new Date(NOON.getTime() - 48 * HOUR), arrivesAt: new Date(NOON.getTime() - 47 * HOUR) };

/** Give a pilot a holding, with an optional garrison. */
export async function giveHolding(owner: Commander, holdingKey: string, garrison?: Partial<ShipCounts>): Promise<void> {
  const capturedAt = new Date(NOON.getTime() - 200 * HOUR);
  const data = { ownerId: owner.pilotId, capturedAt, oreClaimedAt: capturedAt, protectedUntil: null };
  await prisma.holding.upsert({ where: { key: holdingKey }, create: { key: holdingKey, ...data }, update: data });
  await prisma.landTenure.create({ data: { holdingKey, pilotId: owner.pilotId, startsAt: capturedAt } });
  if (!garrison) return;
  await placeFleet(owner, holdingKey, garrison, { purpose: "garrison", status: "garrison" });
}

/** Put a fleet straight into space, with ledger rows for its ships. */
export async function placeFleet(
  who: Commander,
  holdingKey: string,
  counts: Partial<ShipCounts>,
  fleet: { purpose: string; status: string; departedAt?: Date; arrivesAt?: Date; battleAt?: Date },
): Promise<string> {
  const stacks = toStacks(ships(counts));
  const row = await prisma.fleet.create({
    data: { pilotId: who.pilotId, holdingKey, ...defaultTravel, ...fleet, stacks: { create: stacks } },
  });
  await prisma.fleetLedger.createMany({
    data: stacks.map(({ shipKey, quantity }) => ({
      pilotId: who.pilotId, kind: "opening", itemKey: shipKey, delta: quantity, refId: row.id, uniqueKey: `opening:${row.id}:${shipKey}`,
    })),
  });
  return row.id;
}

/** Ships in the hangar plus every fleet. */
export async function shipsOf({ pilotId }: Commander): Promise<ShipCounts> {
  const fleets = await prisma.fleet.findMany({ where: { pilotId }, include: { stacks: true } });
  const hangar = toCounts(await prisma.hangarStack.findMany({ where: { pilotId } }));
  return fleets.reduce((sum, fleet) => addShips(sum, toCounts(fleet.stacks)), hangar);
}

/** Every pilot's ledger adds up to what they own right now. */
export async function expectLedgerBalances(): Promise<void> {
  const yards = await prisma.shipyard.findMany();
  for (const yard of yards) {
    const sums = await prisma.fleetLedger.groupBy({
      by: ["itemKey"], where: { pilotId: yard.pilotId }, _sum: { delta: true },
    });
    const total = (item: string) => sums.find((sum) => sum.itemKey === item)?._sum.delta ?? 0;
    expect(total("alloy")).toBe(yard.alloy);
    expect(Object.fromEntries(SHIP_KEYS.map((ship) => [ship, total(ship)]))).toEqual(
      await shipsOf({ userId: "", pilotId: yard.pilotId }),
    );
  }
}

/** Limits that must hold whatever happened. */
export async function expectLandRules(): Promise<void> {
  const holdings = await prisma.holding.findMany({ where: { ownerId: { not: null } } });
  const attacks = await prisma.fleet.findMany({ where: { purpose: "attack", status: { in: ["travelling", "sieging"] } } });
  const claims = [...holdings.map((holding) => holding.ownerId!), ...attacks.map((fleet) => fleet.pilotId)];
  for (const pilotId of new Set(claims)) {
    expect(claims.filter((id) => id === pilotId).length).toBeLessThanOrEqual(LAND.MAX_HOLDINGS);
  }
  const open = await prisma.landTenure.findMany({ where: { endsAt: null } });
  const pairs = (rows: { holdingKey: string; pilotId: string | null }[]) => rows.map((row) => `${row.holdingKey} ${row.pilotId}`).sort();
  expect(pairs(open)).toEqual(pairs(holdings.map((holding) => ({ holdingKey: holding.key, pilotId: holding.ownerId }))));
  const garrisons = await prisma.fleet.findMany({ where: { status: "garrison" }, include: { stacks: true } });
  expect(new Set(garrisons.map((fleet) => fleet.holdingKey)).size).toBe(garrisons.length);
  for (const garrison of garrisons) {
    expect(holdings.find((holding) => holding.key === garrison.holdingKey)?.ownerId).toBe(garrison.pilotId);
    expect(tonsOf(toCounts(garrison.stacks))).toBeLessThanOrEqual(LAND.BATTLE_LIMIT_TONS);
  }
}

export async function outcomes(work: readonly Promise<unknown>[]): Promise<{ ok: number; errors: unknown[] }> {
  const results = await Promise.allSettled(work);
  const errors = results.flatMap((result) => (result.status === "rejected" ? [result.reason] : []));
  return { ok: results.length - errors.length, errors };
}

export const times = <T>(count: number, make: (index: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));
