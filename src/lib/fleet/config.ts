import type { HoldingKind, RaidTier, ShipCounts, ShipKey, WeaponType } from "@/lib/fleet/types";

const HOUR_MS = 60 * 60 * 1000;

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
  CAPACITY_MAX: 180,
  CAPACITY_START: 60,
  CREDITS_PER_ALLOY: 20,
  REFINERY_CREDITS_PER_ALLOY: 15,
  BUILD_MS_PER_ALLOY: 2 * 60 * 1000,
  MAX_OPEN_ORDERS: 3,
  DOCK_TONS: 10_000,
  DOCK_BONUS_TONS: 1_000,
} as const;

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
  MINE_ORE_MAX: 30,
} as const;

export const RAIDS_PER_DAY = 3;

export const RAIDS: Record<RaidTier, { name: string; tons: number; credits: number; ore: number }> = {
  picket: { name: "Pirate picket", tons: 60, credits: 250, ore: 2 },
  convoy: { name: "Pirate convoy", tons: 300, credits: 700, ore: 5 },
  flotilla: { name: "Pirate flotilla", tons: 1_000, credits: 1_500, ore: 10 },
};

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
