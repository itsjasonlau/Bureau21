import { DOCK_UPGRADES, LAND, NO_SHIPS, RAIDS_PER_DAY, YARD } from "@/lib/fleet/config";
import { accrueCapacity, capacityPerDay, dockTonsAt, landConditions, type LandTenure } from "@/lib/fleet/rules";
import { ensureYard, isMissingTable } from "@/lib/fleet/server/db";
import { landSince } from "@/lib/fleet/server/ownership";
import { raidsUsedToday } from "@/lib/fleet/server/raid";
import { readFleetState } from "@/lib/fleet/server/state";
import { toDockUpgradeView } from "@/lib/fleet/server/views";
import type { FleetState } from "@/lib/fleet/types";
import { prisma } from "@/lib/prisma";
import { isMissingSchema } from "@/lib/prisma-errors";

export interface BridgeFleet {
  /** Null when the read failed, and the page asks the fleet API itself. */
  state: FleetState | null;
  /** False until the pilot owns alloy, ships or land. Only then does the page follow the fleet API. */
  hasFleet: boolean;
}

interface Commander {
  userId: string;
  pilotId: string;
}

/** One query, whatever the size of the fleet. */
function readPresence(pilotId: string) {
  return prisma.pilotState.findUniqueOrThrow({
    where: { id: pilotId },
    select: {
      ore: true,
      credits: true,
      shipyard: true,
      user: { select: { createdAt: true } },
      _count: {
        select: {
          hangar: { where: { quantity: { gt: 0 } } },
          shipOrders: true,
          fleets: true,
          holdings: true,
          land: true,
        },
      },
    },
  });
}

type Presence = Awaited<ReturnType<typeof readPresence>>;

function ownsAnything({ shipyard, _count: count }: Presence): boolean {
  if (shipyard && (shipyard.alloy > 0 || shipyard.raidsFinished > 0)) return true;
  return count.hangar + count.fleets + count.holdings > 0;
}

interface Past {
  hasOpenOrder: boolean;
  land: LandTenure[];
}

/** Orders and land from before. Costs a brand new pilot nothing. */
async function readPast(pilotId: string, { shipyard, _count: count }: Presence): Promise<Past> {
  const [openOrders, land] = await Promise.all([
    count.shipOrders > 0 ? prisma.shipOrder.count({ where: { pilotId, deliveredAt: null } }) : 0,
    count.land > 0 && shipyard ? landSince(prisma, pilotId, shipyard.capacityAt) : [],
  ]);
  return { hasOpenOrder: openOrders > 0, land };
}

/** What a pilot with no fleet has: ore, perhaps, and an empty yard. */
function emptyFleetState(pilot: Presence, land: readonly LandTenure[], now: Date): FleetState {
  const { shipyard } = pilot;
  const dockLevel = shipyard?.dockLevel ?? 0;
  const dockMax = dockTonsAt(dockLevel);
  return {
    now: now.toISOString(),
    ore: pilot.ore,
    credits: pilot.credits,
    alloy: 0,
    capacity: shipyard ? accrueCapacity(shipyard, land, now).capacity : YARD.CAPACITY_START,
    capacityMax: YARD.CAPACITY_MAX,
    capacityPerDay: capacityPerDay(0),
    buildCreditsPerAlloy: YARD.CREDITS_PER_ALLOY,
    dockUsed: 0,
    dockMax,
    dockLevel,
    dockLevelMax: DOCK_UPGRADES.length,
    dockUpgrade: toDockUpgradeView(dockLevel, dockMax),
    hangar: NO_SHIPS,
    orders: [],
    isFirstOrder: pilot._count.shipOrders === 0,
    raidsLeft: Math.max(0, RAIDS_PER_DAY - raidsUsedToday(shipyard, now)),
    landBlockedReason: null,
    landConditions: landConditions({ accountCreatedAt: pilot.user.createdAt, raidsFinished: shipyard?.raidsFinished ?? 0, emailOk: true }, now),
    holdingLimit: LAND.MAX_HOLDINGS,
    holdings: [],
    fleets: [],
    incoming: [],
    reports: [],
  };
}

/** The pilot's fleet for the first paint. Null when the fleet module is not installed. */
export async function loadBridgeFleet(who: Commander, now: Date): Promise<BridgeFleet | null> {
  try {
    const presence = await readPresence(who.pilotId);
    if (ownsAnything(presence)) return { state: await readFleetState(who), hasFleet: true };
    const past = await readPast(who.pilotId, presence);
    if (past.hasOpenOrder) return { state: await readFleetState(who), hasFleet: true };
    // The yard saves capacity from the day it opens, and visiting the lobby has always opened it.
    if (!presence.shipyard) await ensureYard(who.pilotId);
    return { state: emptyFleetState(presence, past.land, now), hasFleet: false };
  } catch (error) {
    if (isMissingSchema(error) || isMissingTable(error)) return null;
    console.error("[bridge] fleet not loaded", { pilotId: who.pilotId, error });
    return { state: null, hasFleet: true };
  }
}
