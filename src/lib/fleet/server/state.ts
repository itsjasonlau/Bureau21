import { EconomyError, type Db } from "@/lib/economy";
import { LAND, RAIDS_PER_DAY, YARD } from "@/lib/fleet/config";
import type { Commander } from "@/lib/fleet/server/command";
import { ensureYard } from "@/lib/fleet/server/db";
import { perksOf } from "@/lib/fleet/server/holdings";
import { isEmailOk } from "@/lib/fleet/server/launch";
import { LIMITS } from "@/lib/fleet/server/limits";
import { raidsUsedToday } from "@/lib/fleet/server/raid";
import { settleForRead } from "@/lib/fleet/server/settle";
import { toCounts } from "@/lib/fleet/server/store";
import {
  allHoldings, toFleetView, toHoldingView, toIncomingView, toOrderView, toReportView,
} from "@/lib/fleet/server/views";
import { accrueCapacity, landConditions, launchBlock, tonsOf } from "@/lib/fleet/rules";
import type { FleetState } from "@/lib/fleet/types";
import { prisma } from "@/lib/prisma";

const byHolding = { stacks: true, pilot: { select: { callsign: true } } } as const;

async function readRows(tx: Db, { pilotId }: Commander) {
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
  return {
    holdings, ownedKeys, pilot, incoming,
    yard: await tx.shipyard.findUniqueOrThrow({ where: { pilotId } }),
    hangar: toCounts(await tx.hangarStack.findMany({ where: { pilotId } })),
    orders: await tx.shipOrder.findMany({ where: { pilotId, deliveredAt: null }, orderBy: { completesAt: "asc" } }),
    fleets: await tx.fleet.findMany({ where: { pilotId }, include: { stacks: true }, orderBy: { departedAt: "asc" } }),
    battles: await tx.fleetBattle.findMany({
      where: { OR: [{ attackerId: pilotId }, { defenderId: pilotId }] },
      orderBy: { happenedAt: "desc" }, take: LIMITS.REPORTS,
    }),
  };
}

type Rows = Awaited<ReturnType<typeof readRows>>;

export function toFleetState(rows: Rows, pilotId: string, now: Date): FleetState {
  const { yard, pilot, hangar, orders, fleets, incoming } = rows;
  const perks = perksOf(rows.ownedKeys);
  const holdings = allHoldings(rows.holdings);
  const holdingRow = new Map(rows.holdings.map((row) => [row.key, row]));
  const besieged = new Set(incoming.filter((fleet) => fleet.status === "sieging").map((fleet) => fleet.holdingKey));
  const stacksAway = [...orders, ...fleets.flatMap((fleet) => fleet.stacks)];
  const applicant = {
    accountCreatedAt: pilot.user.createdAt, raidsFinished: yard.raidsFinished, emailOk: isEmailOk(pilot.user),
  };
  return {
    now: now.toISOString(), ore: pilot.ore, credits: pilot.credits, alloy: yard.alloy,
    capacity: accrueCapacity(yard.capacity, yard.capacityAt, now).capacity, capacityMax: YARD.CAPACITY_MAX,
    buildCreditsPerAlloy: perks.creditsPerAlloy,
    dockUsed: stacksAway.reduce((sum, stack) => sum + tonsOf(toCounts([stack])), tonsOf(hangar)),
    dockMax: perks.dockMax, hangar, orders: orders.map(toOrderView),
    raidsLeft: Math.max(0, RAIDS_PER_DAY - raidsUsedToday(yard, now)),
    landBlockedReason: launchBlock(applicant, now),
    landConditions: landConditions(applicant, now),
    holdingLimit: LAND.MAX_HOLDINGS,
    holdings: holdings.map((holding) => toHoldingView(holding, { pilotId, travelMs: perks.travelMs, fleets, now })),
    fleets: fleets.map((fleet) => toFleetView(fleet, { besieged, now })),
    incoming: incoming.map((fleet) => toIncomingView(fleet, holdingRow.get(fleet.holdingKey)!)),
    reports: rows.battles.map((battle) => toReportView(battle, pilotId)),
  };
}

/**
 * One snapshot, so ships never show in two places at once. `now` is taken before
 * it, so a slow read never claims to be newer than what it saw.
 */
export async function readFleetState(who: Commander): Promise<FleetState> {
  const now = new Date();
  const rows = await prisma.$transaction((tx) => readRows(tx, who), {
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
