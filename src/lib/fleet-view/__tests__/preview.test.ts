import { describe, expect, it } from "vitest";
import { HOLDINGS, LAND, NO_SHIPS, SHIPS, YARD } from "@/lib/fleet/config";
import { tonsOf } from "@/lib/fleet/rules";
import type { FleetState, FleetView, HoldingView } from "@/lib/fleet/types";
import { fleetDistance, holdingStatus } from "@/lib/fleet-view/holding-status";
import {
  buildProgress, isBuildingFirstOrder,
  fillFleet,
  clampShips,
  landLimitAdvice,
  outnumberedText,
  maxBatches,
  maxSmelt,
  nextEventAt,
  pickProblem,
  previewBattle,
  previewOrder,
  reinforcementRoom,
} from "@/lib/fleet-view/preview";

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse("2027-01-05T09:20:00Z"); // 17:20 HKT
const iso = (offset: number) => new Date(NOW + offset).toISOString();

const holding = (over: Partial<HoldingView> = {}): HoldingView => ({
  key: HOLDINGS[0].key, name: HOLDINGS[0].name, sector: HOLDINGS[0].sector, kind: HOLDINGS[0].kind,
  owner: { name: "Rival", isYou: false }, pirateTons: null, travelSeconds: 3600, protectedUntil: null,
  defenceHour: 20, nextDefenceHour: null, garrison: null, oreReady: 0, ...over,
});

const fleet = (over: Partial<FleetView> = {}): FleetView => ({
  id: "f", status: "travelling", purpose: "attack", holdingKey: HOLDINGS[0].key, ships: { ...NO_SHIPS, clerk: 100 }, tons: 100,
  departedAt: iso(0), arrivesAt: iso(HOUR), battleAt: null, returnsAt: null, canRecall: true, ...over,
});

const state = (over: Partial<FleetState> = {}): FleetState => ({
  now: iso(0), ore: 50, credits: 10_000, alloy: 10, capacity: 60, capacityMax: 180, buildCreditsPerAlloy: 20, dockUsed: 0,
  dockMax: YARD.DOCK_TONS, hangar: NO_SHIPS, orders: [], raidsLeft: 3, landBlockedReason: null, landConditions: [], holdingLimit: 2,
  holdings: [], fleets: [], incoming: [], reports: [], ...over,
});

describe("orders", () => {
  it("shows how far an order is, and nothing for one still waiting its turn", () => {
    // 4 Inspectors cost 8 alloy, 2 minutes each.
    const order = { id: "o", ship: "inspector" as const, quantity: 4, completesAt: iso(4 * 60_000) };
    expect(buildProgress(order, NOW)).toBeCloseTo(0.75);
    expect(buildProgress(order, NOW - HOUR)).toBe(0);
    expect(buildProgress(order, NOW + HOUR)).toBe(1);
  });

  it("promises the quick first order the server gives, and no quick second one", () => {
    const first = previewOrder(state({ alloy: 50, isFirstOrder: true }), "inspector", 20, NOW);
    expect(first.buildMs).toBe(YARD.FIRST_ORDER_MAX_MS);
    expect(first.finishesAt).toBe(NOW + YARD.FIRST_ORDER_MAX_MS);
    expect(previewOrder(state({ alloy: 50, isFirstOrder: false }), "inspector", 20, NOW).buildMs).toBeGreaterThan(YARD.FIRST_ORDER_MAX_MS);
  });

  it("shows the normal time for a first order over 60 alloy", () => {
    const first = state({ alloy: 100, isFirstOrder: true });
    expect(previewOrder(first, "inspector", 30, NOW).buildMs).toBe(YARD.FIRST_ORDER_MAX_MS);
    expect(previewOrder(first, "inspector", 31, NOW).buildMs).toBe(62 * YARD.BUILD_MS_PER_ALLOY);
  });

  it("starts a quick first order at nothing built", () => {
    const order = { id: "o", ship: "inspector" as const, quantity: 20, completesAt: iso(YARD.FIRST_ORDER_MAX_MS) };
    const first = state({ orders: [order], dockUsed: 20 * SHIPS.inspector.tons });
    expect(isBuildingFirstOrder(first)).toBe(true);
    expect(buildProgress(order, NOW, true)).toBe(0);
    expect(isBuildingFirstOrder({ ...first, dockUsed: first.dockUsed + 1 })).toBe(false);
    expect(isBuildingFirstOrder(state())).toBe(false);
  });

  it("queues a new order behind the last one", () => {
    const orders = [{ id: "a", ship: "clerk" as const, quantity: 10, completesAt: iso(HOUR) }];
    const order = previewOrder(state({ orders }), "inspector", 2, NOW);
    expect(order.tons).toBe(2 * SHIPS.inspector.batch * SHIPS.inspector.tons);
    expect(order.finishesAt).toBe(NOW + HOUR + order.buildMs);
  });

  it("names whatever runs out first", () => {
    expect(maxBatches(state({ alloy: 5 }), "inspector")).toEqual({ batches: 2, limitedBy: "alloy" });
    expect(maxBatches(state({ credits: 20 }), "clerk")).toEqual({ batches: 1, limitedBy: "credits" });
    expect(maxBatches(state({ dockUsed: YARD.DOCK_TONS }), "clerk")).toEqual({ batches: 0, limitedBy: "dock space" });
  });

  it("smelts no more than the ore or the capacity", () => {
    expect(maxSmelt(state({ ore: 50, capacity: 20 }))).toBe(20);
    expect(maxSmelt(state({ ore: 5, capacity: 20 }))).toBe(5);
  });
});

describe("previewBattle", () => {
  it("fights pirates on arrival", () => {
    const preview = previewBattle(holding({ owner: null, pirateTons: 300 }), NOW);
    expect(preview).toEqual({ arrivesAt: NOW + HOUR, battleAt: NOW + HOUR, onArrival: true });
  });

  it("waits for a defence hour at least eight hours after arrival", () => {
    expect(new Date(previewBattle(holding(), NOW).battleAt).toISOString()).toBe("2027-01-06T12:00:00.000Z");
  });

  it("uses the new defence hour once it is in force", () => {
    const moved = holding({ nextDefenceHour: { hour: 9, from: iso(2 * HOUR) } });
    expect(new Date(previewBattle(moved, NOW).battleAt).toISOString()).toBe("2027-01-06T01:00:00.000Z");
  });

  it("never lands before protection ends", () => {
    const safe = holding({ protectedUntil: iso(50 * HOUR) });
    expect(previewBattle(safe, NOW).battleAt).toBeGreaterThanOrEqual(NOW + 50 * HOUR);
  });
});

describe("fleet picks", () => {
  it("fills up to the limit and never past it", () => {
    const picked = fillFleet({ clerk: 500, bailiff: 100, inspector: 200 }, LAND.BATTLE_LIMIT_TONS);
    expect(tonsOf(picked)).toBe(LAND.BATTLE_LIMIT_TONS);
    expect(fillFleet({ clerk: 3, bailiff: 0, inspector: 1 }, 10)).toEqual({ clerk: 3, bailiff: 0, inspector: 0 });
  });

  it("explains a pick that cannot go", () => {
    expect(pickProblem(NO_SHIPS, 3000)).toBe("Choose the ships to send.");
    expect(pickProblem({ ...NO_SHIPS, clerk: 99 }, 3000, 100)).toBe("Send at least 100 tons.");
    expect(pickProblem({ ...NO_SHIPS, clerk: 101 }, 100)).toBe("1 ton over the limit. Take some ships out.");
    expect(pickProblem({ ...NO_SHIPS, clerk: 100 }, 100, 100)).toBeNull();
  });

  it("counts the garrison and ships on the way against the limit", () => {
    const own = holding({ owner: { name: "Me", isYou: true }, garrison: { ...NO_SHIPS, clerk: 600 } });
    const fleets = [fleet({ purpose: "garrison", tons: 400 }), fleet({ purpose: "garrison", status: "garrison", tons: 600 })];
    expect(reinforcementRoom(state({ fleets }), own)).toBe(LAND.BATTLE_LIMIT_TONS - 1000);
  });

  it("gives advice that fits what fills the land limit", () => {
    const mine = holding({ owner: { name: "Me", isYou: true } });
    const others = [fleet({ status: "returning" }), fleet({ purpose: "garrison" })];
    expect(landLimitAdvice(state({ holdings: [mine, holding()], fleets: others }))).toBeNull();
    expect(landLimitAdvice(state({ holdings: [mine, mine], fleets: others }))).toContain("Give one up");

    const flying = landLimitAdvice(state({ holdings: [mine, holding()], fleets: [fleet()] }));
    expect(flying).toContain("You hold 1 and have 1 attack under way. Wait for the battle, or call a fleet back.");
    const sieging = landLimitAdvice(state({ holdings: [mine], fleets: [fleet({ status: "sieging", canRecall: false })] }));
    expect(sieging).toMatch(/under way\. Wait for the battle\.$/);
  });

  it("never keeps a pick the hangar cannot fill", () => {
    const hangar = { clerk: 10, bailiff: 0, inspector: 5 };
    expect(clampShips({ clerk: 50, bailiff: 3, inspector: 2 }, hangar)).toEqual({ clerk: 10, bailiff: 0, inspector: 2 });
  });

  it("warns only when the target is known to be heavier", () => {
    const ships = { ...NO_SHIPS, clerk: 120 };
    expect(outnumberedText(ships, 300)).toBe("120 tons against 300 tons");
    for (const tons of [120, 60, null]) expect(outnumberedText(ships, tons)).toBeNull();
    expect(outnumberedText(NO_SHIPS, 300)).toBeNull();
  });
});

describe("nextEventAt", () => {
  it("picks the soonest future moment and skips the past", () => {
    const fleets = [fleet({ arrivesAt: iso(-HOUR), battleAt: iso(3 * HOUR) })];
    const orders = [{ id: "a", ship: "clerk" as const, quantity: 10, completesAt: iso(2 * HOUR) }];
    expect(nextEventAt(state({ fleets, orders }), NOW)).toBe(NOW + 2 * HOUR);
    expect(nextEventAt(state(), NOW)).toBeNull();
  });
});

describe("map status", () => {
  it("tells owners apart and orders attacks by battle time", () => {
    const attack = { holdingKey: HOLDINGS[0].key, status: "sieging" as const, arrivesAt: iso(0), size: "small" as const };
    const incoming = [{ ...attack, attackerName: "B", battleAt: iso(9 * HOUR) }, { ...attack, attackerName: "A", battleAt: iso(HOUR) }];
    const mine = holdingStatus(holding({ owner: { name: "Me", isYou: true }, protectedUntil: iso(-1) }), state({ incoming }), NOW);
    expect(mine.holder).toBe("you");
    expect(mine.isSafe).toBe(false);
    expect(mine.attacks.map((a) => a.attackerName)).toEqual(["A", "B"]);
    expect(holdingStatus(holding({ owner: null, pirateTons: 300 }), state(), NOW)).toMatchObject({ holder: "pirates", detail: "300 tons" });
  });

  it("places fleets between the station and the holding", () => {
    expect(fleetDistance(fleet({ arrivesAt: iso(HOUR / 4) }), 3600, NOW)).toBe(0.75);
    expect(fleetDistance(fleet({ status: "returning", returnsAt: iso(HOUR / 4) }), 3600, NOW)).toBe(0.25);
    expect(fleetDistance(fleet({ status: "sieging" }), 3600, NOW)).toBeNull();
  });
});
