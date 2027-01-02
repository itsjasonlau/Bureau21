import type { HoldingKind, RaidTier, ShipCounts, ShipKey, WeaponType } from "@/lib/fleet/types";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface ShipSpec {
  name: string;
  role: string;
  weapon: WeaponType;
  tons: number;
  /** Ships per batch; a batch is the smallest order and costs whole alloy. */
  batch: number;
  batchAlloy: number;
}

export const SHIPS: Record<ShipKey, ShipSpec> = {
  clerk: { name: "Clerk", role: "Swarm drone fighter", weapon: "swarm", tons: 1, batch: 10, batchAlloy: 1 },
  bailiff: { name: "Bailiff", role: "Screen corvette", weapon: "screen", tons: 5, batch: 2, batchAlloy: 1 },
  inspector: { name: "Inspector", role: "Lance frigate", weapon: "lance", tons: 20, batch: 1, batchAlloy: 2 },
};

export const WEAPON_BEATS: Record<WeaponType, WeaponType> = { swarm: "lance", lance: "screen", screen: "swarm" };

export const TONS_PER_ALLOY = 10;

export const YARD = {
  CAPACITY_PER_DAY: 60,
  /** Added for each holding while it is held. */
  CAPACITY_PER_HOLDING_PER_DAY: 10,
  /** A week for a pilot who holds two places. */
  CAPACITY_MAX: 560,
  CAPACITY_START: 60,
  CREDITS_PER_ALLOY: 20,
  REFINERY_CREDITS_PER_ALLOY: 15,
  BUILD_MS_PER_ALLOY: 2 * 60 * 1000,
  /** The longest a pilot's very first order takes, so the first raid fits in the first session. */
  FIRST_ORDER_MAX_MS: 3 * 60 * 1000,
  /** A larger first order takes its normal time. */
  FIRST_ORDER_MAX_ALLOY: 60,
  MAX_OPEN_ORDERS: 3,
  DOCK_TONS: 10_000,
  DOCK_BONUS_TONS: 1_000,
  DOCK_STEP_TONS: 2_500,
} as const;

/** What each step costs, first to last. Filling a step takes about 250 alloy of ships, which is most of its price. */
export const DOCK_UPGRADES: readonly { alloy: number; credits: number }[] = [
  { alloy: 20, credits: 4_000 },
  { alloy: 30, credits: 7_000 },
  { alloy: 40, credits: 11_000 },
  { alloy: 55, credits: 15_000 },
  { alloy: 70, credits: 20_000 },
  { alloy: 90, credits: 26_000 },
  { alloy: 110, credits: 33_000 },
  { alloy: 130, credits: 41_000 },
];

export const BATTLE = {
  ENGINE_VERSION: 1,
  COUNTER: 1.8,
  DAMAGE_PER_ROUND: 0.12,
  MAX_ROUNDS: 8,
  BREAK_AT_LOSS: 0.35,
  ROUND_SWING: 0.1,
  BATTLE_SWING: 0.2,
  OWNER_SALVAGE: 0.15,
  WINNER_SALVAGE: 0.1,
} as const;

export const LAND = {
  TRAVEL_MS: HOUR_MS,
  RELAY_TRAVEL_MS: 45 * 60 * 1000,
  BATTLE_LIMIT_TONS: 3_000,
  MIN_ATTACK_TONS: 100,
  MIN_SIEGE_MS: 8 * HOUR_MS,
  PROTECTION_MS: 72 * HOUR_MS,
  /** When the beaten garrison was smaller than MIN_ATTACK_TONS, or there was none. */
  PROTECTION_UNDEFENDED_MS: 24 * HOUR_MS,
  DEFENCE_HOUR_CHANGE_MS: 72 * HOUR_MS,
  DEFAULT_DEFENCE_HOUR: 20,
  MAX_HOLDINGS: 2,
  MIN_ACCOUNT_AGE_MS: 72 * HOUR_MS,
  MINE_ORE_PER_DAY: 10,
  MINE_ORE_MAX: 70,
} as const;

/** Pirates trying to take back land a pilot holds. */
export const PIRATE_ATTACK = {
  EVERY_MS: 7 * DAY_MS,
  MIN_NOTICE_MS: DAY_MS,
  /** How long before the attack the owner is warned. */
  SHOWN_MS: 2 * DAY_MS,
  /** Their tonnage as a share of the garrison they find. */
  GARRISON_SHARE: 0.8,
  /** They never bring less than this share of what usually holds the land. */
  LAND_SHARE: 0.5,
} as const;

export const RAIDS_PER_DAY = 3;

export interface RaidSpec {
  name: string;
  tons: number;
  credits: number;
  ore: number;
  alloy: number;
}

export const RAIDS: Record<RaidTier, RaidSpec> = {
  picket: { name: "Pirate picket", tons: 60, credits: 250, ore: 2, alloy: 0 },
  convoy: { name: "Pirate convoy", tons: 300, credits: 700, ore: 5, alloy: 0 },
  flotilla: { name: "Pirate flotilla", tons: 1_000, credits: 1_500, ore: 10, alloy: 0 },
  squadron: { name: "Pirate squadron", tons: 2_000, credits: 2_500, ore: 15, alloy: 0 },
  armada: { name: "Pirate armada", tons: 2_500, credits: 4_000, ore: 20, alloy: 5 },
};

/** Standings count from here. There is no end date yet. */
export const SEASON = {
  NAME: "Trial season",
  STARTS_AT: new Date("2026-12-31T16:00:00Z"),
  TOP: 20,
  /** Smaller attacks count for nothing, so token fights with a friend do not pay. */
  MIN_ATTACK_TONS: 500,
} as const;

export interface HoldingSpec {
  key: string;
  name: string;
  sector: string;
  kind: HoldingKind;
  pirateTons: number;
}

export const HOLDINGS: readonly HoldingSpec[] = [
  { key: "tithe-mine", name: "Tithe Mine", sector: "Tallow Reach", kind: "mine", pirateTons: 300 },
  { key: "candle-dock", name: "Candle Dock", sector: "Tallow Reach", kind: "dock", pirateTons: 500 },
  { key: "wick-relay", name: "Wick Relay", sector: "Tallow Reach", kind: "relay", pirateTons: 400 },
  { key: "overdue-mine", name: "Overdue Mine", sector: "The Arrears", kind: "mine", pirateTons: 600 },
  { key: "lien-refinery", name: "Lien Refinery", sector: "The Arrears", kind: "refinery", pirateTons: 800 },
  { key: "forfeit-dock", name: "Forfeit Dock", sector: "The Arrears", kind: "dock", pirateTons: 700 },
  { key: "hush-relay", name: "Hush Relay", sector: "Quiet Shelf", kind: "relay", pirateTons: 900 },
  { key: "murmur-mine", name: "Murmur Mine", sector: "Quiet Shelf", kind: "mine", pirateTons: 1_000 },
  { key: "stillwater-refinery", name: "Stillwater Refinery", sector: "Quiet Shelf", kind: "refinery", pirateTons: 1_200 },
  { key: "redline-dock", name: "Redline Dock", sector: "Inkfall", kind: "dock", pirateTons: 1_400 },
  { key: "blotter-mine", name: "Blotter Mine", sector: "Inkfall", kind: "mine", pirateTons: 1_600 },
  { key: "seal-refinery", name: "Seal Refinery", sector: "Inkfall", kind: "refinery", pirateTons: 1_800 },
];

export const NO_SHIPS: ShipCounts = { clerk: 0, bailiff: 0, inspector: 0 };
