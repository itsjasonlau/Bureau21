import type { DailyContractView } from "@/lib/daily-contracts";
import { NO_SHIPS } from "@/lib/fleet/config";
import type { FleetState, FleetView, HoldingView } from "@/lib/fleet/types";
import type { Means } from "@/lib/bridge/pilot-facts";
import type { NextActionInput } from "@/lib/bridge/next-action";

export const NOW = Date.parse("2027-01-05T04:00:00Z"); // 12:00 HKT
export const MINUTE = 60_000;
export const at = (minutes: number) => new Date(NOW + minutes * MINUTE).toISOString();

export const fleetState = (over: Partial<FleetState> = {}): FleetState => ({
  now: at(0), ore: 0, credits: 1000, alloy: 0, capacity: 100, capacityMax: 300, capacityPerDay: 60,
  buildCreditsPerAlloy: 1, dockLevel: 0, dockLevelMax: 8, dockUpgrade: null, isFirstOrder: false,
  dockUsed: 0, dockMax: 100_000, hangar: NO_SHIPS, orders: [], raidsLeft: 3, landBlockedReason: null,
  landConditions: [{ key: "raid", label: "Win a raid", met: false } as FleetState["landConditions"][number]],
  holdingLimit: 2, holdings: [], fleets: [], incoming: [], reports: [], ...over,
});

export const wonRaid = (over: Partial<FleetState> = {}) => fleetState({ landConditions: [], ...over });

export const holding = (over: Partial<HoldingView> = {}): HoldingView => ({
  key: "tithe-mine", name: "Tithe Mine", sector: "Tallow Reach", kind: "mine", owner: { name: "Ada", isYou: true },
  pirateTons: null, travelSeconds: 600, protectedUntil: null, defenceHour: 20, nextDefenceHour: null,
  garrison: { ...NO_SHIPS, clerk: 10 }, oreReady: 0, ...over,
});

export const fleet = (over: Partial<FleetView> = {}): FleetView => ({
  id: "f1", status: "travelling", purpose: "attack", holdingKey: "tithe-mine", ships: NO_SHIPS, tons: 100,
  departedAt: at(-5), arrivesAt: at(10), battleAt: null, returnsAt: null, canRecall: true, ...over,
});

export const attack = (over: Partial<FleetState["incoming"][number]> = {}): FleetState["incoming"][number] => ({
  holdingKey: "tithe-mine", attackerName: "Tobias", status: "travelling", arrivesAt: at(30), battleAt: at(90), size: "medium", ...over,
});

/** Pirates show up already on their way, and fight the moment they arrive. */
export const pirates = (over: Partial<FleetState["incoming"][number]> = {}): FleetState["incoming"][number] =>
  attack({ attackerName: "Pirates", arrivesAt: at(90), battleAt: at(90), size: "small", isPirates: true, ...over });

export const contract = (over: Partial<DailyContractView> = {}): DailyContractView => ({
  id: "c1", key: "scan", name: "Deep Listening", description: "Run 5 scans.", currentCount: 1, targetCount: 5,
  rewardXp: 30, rewardCredits: 60, status: "in_progress", ...over,
});

export const MEANS: Means = { fuel: 10, hull: 100, motivation: 100, lifeForce: 50, ore: 5, credits: 5000, gymEnergy: 25 };

export const input = (over: Partial<NextActionInput> = {}): NextActionInput => ({
  steps: [], contracts: [], level: 5, means: MEANS, canMineAt: NOW - MINUTE,
  unspentPoints: 0, fleet: null, nowMs: NOW, ...over,
});
