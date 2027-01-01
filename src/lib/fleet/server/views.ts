import type { FleetBattle, Holding, ShipOrder } from "@prisma/client";
import { HOLDINGS, LAND, NO_SHIPS, type HoldingSpec } from "@/lib/fleet/config";
import { PIRATES } from "@/lib/fleet/server/holdings";
import { piratesComing } from "@/lib/fleet/server/pirates";
import { piratesDue } from "@/lib/fleet/server/site";
import { toCounts } from "@/lib/fleet/server/store";
import {
  activeDefenceHour, battleTimeFor, dockTonsAt, dockUpgradeFrom, isPirateAttackShown, mineOreReady, sizeBand, tonsOf,
} from "@/lib/fleet/rules";
import type {
  BattleOutcome, BattleReportView, BuildOrderView, DockUpgradeView, FleetStatus, FleetView, HoldingView, IncomingView, ShipKey,
} from "@/lib/fleet/types";

export type HoldingRow = Holding & { owner: { callsign: string } | null };

export interface FleetRow {
  id: string;
  pilotId: string;
  holdingKey: string;
  purpose: string;
  status: string;
  departedAt: Date;
  arrivesAt: Date;
  battleAt: Date | null;
  returnsAt: Date | null;
  passedOver: number;
  stacks: { shipKey: string; quantity: number }[];
}

export type IncomingRow = FleetRow & { pilot: { callsign: string } };

const iso = (date: Date | null): string | null => date?.toISOString() ?? null;

/** A holding nobody has touched yet has no row. It looks like this. */
export function untouchedHolding(key: string): HoldingRow {
  return {
    key, ownerId: null, owner: null, capturedAt: null, protectedUntil: null, oreClaimedAt: null,
    defenceHour: LAND.DEFAULT_DEFENCE_HOUR, pendingDefenceHour: null, pendingDefenceHourAt: null, piratesAt: null,
  };
}

export function allHoldings(rows: readonly HoldingRow[]): { spec: HoldingSpec; row: HoldingRow }[] {
  return HOLDINGS.map((spec) => ({ spec, row: rows.find((row) => row.key === spec.key) ?? untouchedHolding(spec.key) }));
}

function waitingHour(row: HoldingRow, now: Date): HoldingView["nextDefenceHour"] {
  if (row.pendingDefenceHour === null || !row.pendingDefenceHourAt || row.pendingDefenceHourAt <= now) return null;
  return { hour: row.pendingDefenceHour, from: row.pendingDefenceHourAt.toISOString() };
}

/** What anyone may know about land a pilot holds: a rough garrison size and how many others want it. */
export interface Scouting {
  garrisonTons: number;
  rivalFleets: number;
}

const garrisonBand = (tons: number) => (tons > 0 ? sizeBand(tons) : "none");

interface Viewer {
  pilotId: string;
  travelMs: number;
  fleets: readonly FleetRow[];
  scouting: ReadonlyMap<string, Scouting>;
  now: Date;
}

export function toHoldingView({ spec, row }: { spec: HoldingSpec; row: HoldingRow }, viewer: Viewer): HoldingView {
  const isYours = row.ownerId === viewer.pilotId;
  const garrison = viewer.fleets.find((fleet) => fleet.holdingKey === spec.key && fleet.status === "garrison");
  const scouted = row.ownerId ? (viewer.scouting.get(spec.key) ?? { garrisonTons: 0, rivalFleets: 0 }) : null;
  const oreSince = row.oreClaimedAt ?? row.capturedAt;
  return {
    key: spec.key, name: spec.name, sector: spec.sector, kind: spec.kind,
    owner: row.owner ? { name: row.owner.callsign, isYou: isYours } : null,
    pirateTons: row.ownerId ? null : spec.pirateTons,
    travelSeconds: Math.round(viewer.travelMs / 1000),
    protectedUntil: row.ownerId && row.protectedUntil && row.protectedUntil > viewer.now ? iso(row.protectedUntil) : null,
    defenceHour: activeDefenceHour(row, viewer.now),
    nextDefenceHour: waitingHour(row, viewer.now),
    garrison: isYours ? (garrison ? toCounts(garrison.stacks) : NO_SHIPS) : null,
    garrisonSize: scouted && garrisonBand(scouted.garrisonTons),
    rivalFleets: scouted && scouted.rivalFleets,
    nextPirateAttackAt: isYours ? iso(row.piratesAt) : null,
    oreReady: isYours && spec.kind === "mine" && oreSince ? mineOreReady(oreSince, viewer.now).ore : 0,
  };
}

interface FleetFacts {
  besieged: ReadonlySet<string>;
  now: Date;
  /** The last battle at each place where a fleet had to wait. */
  lastBattles?: ReadonlyMap<string, { attackerId: string | null }>;
}

/** The same rules as the recall command. */
function canRecall(row: FleetRow, { besieged, now }: FleetFacts): boolean {
  if (row.status === "travelling") return row.arrivesAt > now;
  if (row.status === "sieging") return row.passedOver > 0 && row.battleAt !== null && row.battleAt > now;
  return row.status === "garrison" && !besieged.has(row.holdingKey);
}

export const hadToWait = (row: FleetRow): boolean => row.status === "sieging" && row.passedOver > 0;

function waitedFor(row: FleetRow, { lastBattles }: FleetFacts): FleetView["waitedFor"] {
  const last = hadToWait(row) ? lastBattles?.get(row.holdingKey) : undefined;
  if (!last) return null;
  return last.attackerId === null ? "pirates" : "fleet";
}

export function toFleetView(row: FleetRow, facts: FleetFacts): FleetView {
  const ships = toCounts(row.stacks);
  const isOutbound = row.status === "travelling" || row.status === "sieging";
  return {
    id: row.id, status: row.status as FleetStatus, purpose: row.purpose === "attack" ? "attack" : "garrison",
    holdingKey: row.holdingKey, ships, tons: tonsOf(ships), departedAt: row.departedAt.toISOString(),
    arrivesAt: isOutbound ? row.arrivesAt.toISOString() : null,
    battleAt: iso(row.battleAt), returnsAt: iso(row.returnsAt),
    canRecall: canRecall(row, facts), waitedFor: waitedFor(row, facts),
  };
}

/** A broken defence hour must not hide the attack, so the arrival stands in for the battle. */
function expectedBattle(fleet: IncomingRow, holding: HoldingRow): Date {
  try {
    return fleet.battleAt ?? battleTimeFor(holding, fleet.arrivesAt);
  } catch (error) {
    console.error("[fleet] no battle time for holding", { key: holding.key, error });
    return fleet.arrivesAt;
  }
}

/** What a defender may know: who, when and a rough size. Never the fleet id or the ships. */
export function toIncomingView(fleet: IncomingRow, holding: HoldingRow): IncomingView {
  return {
    holdingKey: fleet.holdingKey, attackerName: fleet.pilot.callsign,
    status: fleet.status === "sieging" ? "sieging" : "travelling",
    arrivesAt: fleet.arrivesAt.toISOString(),
    battleAt: expectedBattle(fleet, holding).toISOString(),
    size: sizeBand(tonsOf(toCounts(fleet.stacks))),
  };
}

/** Pirates on their way to the viewer's land, once it is time to warn. */
export function toPirateWarning(holding: HoldingRow, garrisonTons: number, now: Date): IncomingView | null {
  const attackAt = piratesDue(holding);
  if (!attackAt || !isPirateAttackShown(attackAt, now)) return null;
  const at = attackAt.toISOString();
  return {
    holdingKey: holding.key, attackerName: PIRATES, status: "travelling", arrivesAt: at, battleAt: at,
    size: sizeBand(piratesComing(holding.key, garrisonTons)), isPirates: true,
  };
}

/** `dockMax` is today's space, land included. */
export function toDockUpgradeView(level: number, dockMax: number): DockUpgradeView | null {
  const step = dockUpgradeFrom(level);
  return step && { level, alloy: step.alloy, credits: step.credits, dockMax: dockMax + step.dockTons - dockTonsAt(level) };
}

export function toOrderView(order: ShipOrder): BuildOrderView {
  return {
    id: order.id, ship: order.shipKey as ShipKey, quantity: order.quantity,
    completesAt: order.completesAt.toISOString(),
  };
}

export function toReportView(battle: FleetBattle, pilotId: string): BattleReportView {
  const isAttacker = battle.attackerId === pilotId;
  const { winner, attackerBefore, defenderBefore, attackerLost, defenderLost, rounds } =
    battle.outcome as unknown as BattleOutcome;
  return {
    winner, attackerBefore, defenderBefore, attackerLost, defenderLost, rounds,
    id: battle.id, kind: battle.kind === "raid" ? "raid" : "invasion", place: battle.place,
    attackerName: battle.attackerName, defenderName: battle.defenderName,
    you: isAttacker ? "attacker" : "defender",
    happenedAt: battle.happenedAt.toISOString(), landTaken: battle.landTaken,
    alloyRecovered: isAttacker ? battle.attackerAlloy : battle.defenderAlloy,
    creditsGained: isAttacker ? battle.credits : 0, oreGained: isAttacker ? battle.ore : 0,
    alloyGained: isAttacker ? battle.alloy : 0, isPirateAttack: battle.attackerId === null,
    seen: isAttacker ? battle.attackerSeen : battle.defenderSeen,
  };
}
