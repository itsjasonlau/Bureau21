import { EconomyError, type Db } from "@/lib/economy";
import { DOCK_UPGRADES, LAND, RAIDS_PER_DAY, YARD } from "@/lib/fleet/config";
import type { Commander } from "@/lib/fleet/server/command";
import { ensureYard } from "@/lib/fleet/server/db";
import { perksOf } from "@/lib/fleet/server/holdings";
import { isEmailOk } from "@/lib/fleet/server/launch";
import { LIMITS } from "@/lib/fleet/server/limits";
import { raidsUsedToday } from "@/lib/fleet/server/raid";
import { settleForRead } from "@/lib/fleet/server/settle";
import { toCounts } from "@/lib/fleet/server/store";
import {
  allHoldings, toDockUpgradeView, toFleetView, toHoldingView, toIncomingView, toOrderView, toPirateWarning, toReportView,
  hadToWait, type FleetRow, type Scouting,
} from "@/lib/fleet/server/views";
import { hasNeverOrdered } from "@/lib/fleet/server/yard";
import { landForReading } from "@/lib/fleet/server/yard-land";
import { accrueCapacity, capacityPerDay, landConditions, launchBlock, tonsOf } from "@/lib/fleet/rules";
import type { FleetState } from "@/lib/fleet/types";
import { prisma } from "@/lib/prisma";

const byHolding = { stacks: true, pilot: { select: { callsign: true } } } as const;

/** Rough facts about every holding a pilot owns. Ship mixes and other attackers' names stay out of it. */
async function scout(tx: Db, pilotId: string): Promise<Map<string, Scouting>> {
  const garrisons = await tx.fleet.findMany({ where: { status: "garrison" }, include: { stacks: true } });
  const rivals = await tx.fleet.groupBy({
    by: ["holdingKey"], _count: { _all: true },
    where: { purpose: "attack", status: { in: ["travelling", "sieging"] }, pilotId: { not: pilotId } },
  });
  const tons = new Map(garrisons.map((fleet) => [fleet.holdingKey, tonsOf(toCounts(fleet.stacks))]));
  const attacks = new Map(rivals.map((rival) => [rival.holdingKey, rival._count._all]));
  return new Map([...tons.keys(), ...attacks.keys()].map((key) => [
    key, { garrisonTons: tons.get(key) ?? 0, rivalFleets: attacks.get(key) ?? 0 },
  ]));
}

/** The last battle at each place where one of these fleets had to wait for its own. */
async function battlesWaitedFor(tx: Db, fleets: readonly FleetRow[]) {
  const waiting = fleets.filter(hadToWait);
  if (waiting.length === 0) return new Map<string, { attackerId: string | null }>();
  const battles = await tx.fleetBattle.findMany({
    where: {
      kind: "invasion", holdingKey: { in: waiting.map((fleet) => fleet.holdingKey) },
      happenedAt: { gte: new Date(Math.min(...waiting.map((fleet) => fleet.arrivesAt.getTime()))) },
    },
    orderBy: { happenedAt: "asc" }, select: { holdingKey: true, attackerId: true },
  });
  return new Map(battles.map(({ holdingKey, attackerId }) => [holdingKey!, { attackerId }]));
}

async function readRows(tx: Db, { pilotId }: Commander, now: Date) {
  const holdings = await tx.holding.findMany({ include: { owner: { select: { callsign: true } } } });
  const ownedKeys = holdings.filter((holding) => holding.ownerId === pilotId).map((holding) => holding.key);
  const pilot = await tx.pilotState.findUniqueOrThrow({
    where: { id: pilotId },
    select: { ore: true, credits: true, user: { select: { createdAt: true, emailVerified: true } } },
  });
  const incoming = await tx.fleet.findMany({
    // The last owner's reinforcements may still be flying here. They turn back, so they are no attack.
    where: {
      holdingKey: { in: ownedKeys }, pilotId: { not: pilotId }, purpose: "attack", status: { in: ["travelling", "sieging"] },
    },
    include: byHolding, orderBy: { arrivesAt: "asc" },
  });
  const yard = await tx.shipyard.findUniqueOrThrow({ where: { pilotId } });
  const fleets = await tx.fleet.findMany({ where: { pilotId }, include: { stacks: true }, orderBy: { departedAt: "asc" } });
  return {
    holdings, ownedKeys, pilot, incoming, yard, fleets,
    lastBattles: await battlesWaitedFor(tx, fleets),
    land: await landForReading(tx, pilotId, yard.capacityAt, now),
    scouting: await scout(tx, pilotId),
    hangar: toCounts(await tx.hangarStack.findMany({ where: { pilotId } })),
    isFirstOrder: await hasNeverOrdered(tx, pilotId),
    orders: await tx.shipOrder.findMany({ where: { pilotId, deliveredAt: null }, orderBy: { completesAt: "asc" } }),
    battles: await tx.fleetBattle.findMany({
      where: { OR: [{ attackerId: pilotId }, { defenderId: pilotId }] },
      orderBy: { happenedAt: "desc" }, take: LIMITS.REPORTS,
    }),
  };
}

type Rows = Awaited<ReturnType<typeof readRows>>;

export function toFleetState(rows: Rows, pilotId: string, now: Date): FleetState {
  const { yard, pilot, hangar, orders, fleets, incoming, scouting } = rows;
  const perks = perksOf(rows.ownedKeys, yard.dockLevel);
  const holdings = allHoldings(rows.holdings);
  const holdingRow = new Map(rows.holdings.map((row) => [row.key, row]));
  const besieged = new Set(incoming.filter((fleet) => fleet.status === "sieging").map((fleet) => fleet.holdingKey));
  const stacksAway = [...orders, ...fleets.flatMap((fleet) => fleet.stacks)];
  const pirates = rows.ownedKeys.flatMap(
    (key) => toPirateWarning(holdingRow.get(key)!, scouting.get(key)?.garrisonTons ?? 0, now) ?? [],
  );
  const applicant = {
    accountCreatedAt: pilot.user.createdAt, raidsFinished: yard.raidsFinished, emailOk: isEmailOk(pilot.user),
  };
  return {
    now: now.toISOString(), ore: pilot.ore, credits: pilot.credits, alloy: yard.alloy,
    capacity: accrueCapacity(yard, rows.land, now).capacity, capacityMax: YARD.CAPACITY_MAX,
    capacityPerDay: capacityPerDay(rows.ownedKeys.length),
    buildCreditsPerAlloy: perks.creditsPerAlloy,
    dockUsed: stacksAway.reduce((sum, stack) => sum + tonsOf(toCounts([stack])), tonsOf(hangar)),
    dockMax: perks.dockMax, dockLevel: yard.dockLevel, dockLevelMax: DOCK_UPGRADES.length,
    dockUpgrade: toDockUpgradeView(yard.dockLevel, perks.dockMax), hangar, orders: orders.map(toOrderView),
    isFirstOrder: rows.isFirstOrder,
    raidsLeft: Math.max(0, RAIDS_PER_DAY - raidsUsedToday(yard, now)),
    landBlockedReason: launchBlock(applicant, now),
    landConditions: landConditions(applicant, now),
    holdingLimit: LAND.MAX_HOLDINGS,
    holdings: holdings.map((holding) => toHoldingView(holding, { pilotId, travelMs: perks.travelMs, fleets, scouting, now })),
    fleets: fleets.map((fleet) => toFleetView(fleet, { besieged, now, lastBattles: rows.lastBattles })),
    incoming: [...incoming.map((fleet) => toIncomingView(fleet, holdingRow.get(fleet.holdingKey)!)), ...pirates],
    reports: rows.battles.map((battle) => toReportView(battle, pilotId)),
  };
}

/**
 * One snapshot, so ships never show in two places at once. `now` is taken before
 * it, so a slow read never claims to be newer than what it saw.
 */
export async function readFleetState(who: Commander): Promise<FleetState> {
  const now = new Date();
  const rows = await prisma.$transaction((tx) => readRows(tx, who, now), {
    isolationLevel: "RepeatableRead", maxWait: 5_000, timeout: 10_000,
  });
  return toFleetState(rows, who.pilotId, now);
}

export async function openFleetState(who: Commander): Promise<FleetState> {
  await ensureYard(who.pilotId);
  await settleForRead(who.pilotId);
  return readFleetState(who);
}

export async function markReportSeen({ pilotId }: Commander, input: { battleId: string }): Promise<void> {
  const id = input.battleId;
  const attacked = await prisma.fleetBattle.updateMany({ where: { id, attackerId: pilotId }, data: { attackerSeen: true } });
  const defended = await prisma.fleetBattle.updateMany({ where: { id, defenderId: pilotId }, data: { defenderSeen: true } });
  if (attacked.count + defended.count === 0) throw new EconomyError("There is no such report.", 404);
  await ensureYard(pilotId);
  await settleForRead(pilotId);
}
