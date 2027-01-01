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
  /** Who fought there last while this fleet was besieging and had to wait, or null. */
  waitedFor?: "pirates" | "fleet" | null;
}

/** The next step for the pilot's own dock. */
export interface DockUpgradeView {
  /** The level it starts from. Send it back with the order. */
  level: number;
  alloy: number;
  credits: number;
  /** `dockMax` once it is bought. */
  dockMax: number;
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
  /** Steps bought so far, out of `dockLevelMax`. */
  dockLevel?: number;
  dockLevelMax?: number;
  /** Null at the top level. */
  dockUpgrade?: DockUpgradeView | null;
  hangar: ShipCounts;
  orders: BuildOrderView[];
  /** The next order is the pilot's very first. Pass it to `orderCost` for the real build time. */
  isFirstOrder?: boolean;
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

export const STANDING_KEYS = ["landDays", "tonsDestroyed", "defencesWon"] as const;
export type StandingKey = (typeof STANDING_KEYS)[number];

export interface StandingRow {
  /** Equal values share a place. */
  place: number;
  userId: string;
  callsign: string;
  characterSlug: string | null;
  value: number;
  isYou: boolean;
}

export interface StandingBoard {
  top: StandingRow[];
  /** The viewer's own place, in the top or not. Null place until they score. */
  you: { place: number | null; value: number };
}

/** GET /api/game/fleet/standings */
export interface StandingsResponse {
  season: { name: string; startsAt: string };
  updatedAt: string;
  boards: Record<StandingKey, StandingBoard>;
}

/** Every fleet POST answers with this on success, or `{ error }` with a 4xx. */
export interface FleetCommandResponse {
  state: FleetState;
  battle?: BattleReportView;
}
