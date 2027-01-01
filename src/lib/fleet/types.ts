/** Shapes shared by the fleet engine, the API and the screens. No server imports. */

export const SHIP_KEYS = ["clerk", "bailiff", "inspector"] as const;
export type ShipKey = (typeof SHIP_KEYS)[number];
export type WeaponType = "swarm" | "screen" | "lance";

/** Ship counts. Every key is present. */
export type ShipCounts = Record<ShipKey, number>;

export type Side = "attacker" | "defender";
export type HoldingKind = "mine" | "dock" | "relay" | "refinery";
export const RAID_TIERS = ["picket", "convoy", "flotilla", "squadron", "armada"] as const;
export type RaidTier = (typeof RAID_TIERS)[number];
export type SizeBand = "small" | "medium" | "large";
export type FleetStatus = "travelling" | "sieging" | "garrison" | "returning";

export interface BattleRound {
  attackerTons: number;
  defenderTons: number;
}

export interface BattleOutcome {
  winner: Side;
  attackerBefore: ShipCounts;
  defenderBefore: ShipCounts;
  attackerLost: ShipCounts;
  defenderLost: ShipCounts;
  rounds: BattleRound[];
}

export interface BattleReportView extends BattleOutcome {
  id: string;
  kind: "raid" | "invasion";
  place: string;
  attackerName: string;
  defenderName: string;
  /** The viewer's side. */
  you: Side;
  happenedAt: string;
  landTaken: boolean;
  alloyRecovered: number;
  creditsGained: number;
  oreGained: number;
  /** Alloy paid as a raid prize, on top of `alloyRecovered`. */
  alloyGained?: number;
  /** Pirates attacked land the viewer held. */
  isPirateAttack?: boolean;
  seen: boolean;
}

export interface FleetView {
  id: string;
  status: FleetStatus;
  purpose: "attack" | "garrison";
  holdingKey: string;
  ships: ShipCounts;
  tons: number;
  departedAt: string;
  arrivesAt: string | null;
  battleAt: string | null;
  returnsAt: string | null;
  canRecall: boolean;
}

/** An attack on the viewer's land. Never carries the ship mix. */
export interface IncomingView {
  holdingKey: string;
  attackerName: string;
  status: "travelling" | "sieging";
  arrivesAt: string;
  battleAt: string;
  size: SizeBand;
  /** Pirates coming for the land. They fly in and fight at `battleAt`; there is no siege. */
  isPirates?: boolean;
}

export interface HoldingView {
  key: string;
  name: string;
  sector: string;
  kind: HoldingKind;
  owner: { name: string; isYou: boolean } | null;
  /** Pirate strength when unowned, otherwise null. */
  pirateTons: number | null;
  travelSeconds: number;
  protectedUntil: string | null;
  defenceHour: number;
  nextDefenceHour: { hour: number; from: string } | null;
  /** Only filled in for the viewer's own land. */
  garrison: ShipCounts | null;
  /** Rough garrison size on land a pilot holds. Null on pirate land. */
  garrisonSize?: SizeBand | "none" | null;
  /** Other pilots' fleets besieging or on their way to attack. Null on pirate land. */
  rivalFleets?: number | null;
  /** When pirates next come for the viewer's own land, otherwise null. */
  nextPirateAttackAt?: string | null;
  oreReady: number;
}

export interface BuildOrderView {
  id: string;
  ship: ShipKey;
  quantity: number;
  completesAt: string;
}

/** Something a pilot must do before taking land. The server checks the same list. */
export interface LandCondition {
  key: "raid" | "email" | "age";
  met: boolean;
  label: string;
}

export interface FleetState {
  now: string;
  ore: number;
  credits: number;
  alloy: number;
  capacity: number;
  capacityMax: number;
  /** Yard capacity gained a day, land included. */
  capacityPerDay?: number;
  buildCreditsPerAlloy: number;
  dockUsed: number;
  dockMax: number;
  hangar: ShipCounts;
  orders: BuildOrderView[];
  raidsLeft: number;
  /** Why the viewer may not take land yet, or null. */
  landBlockedReason: string | null;
  landConditions: LandCondition[];
  holdingLimit: number;
  holdings: HoldingView[];
  fleets: FleetView[];
  incoming: IncomingView[];
  reports: BattleReportView[];
}

/** Every fleet POST answers with this on success, or `{ error }` with a 4xx. */
export interface FleetCommandResponse {
  state: FleetState;
  battle?: BattleReportView;
}
