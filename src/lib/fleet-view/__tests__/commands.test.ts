import { describe, expect, it, vi } from "vitest";
import { NO_SHIPS, RAIDS, SHIPS } from "@/lib/fleet/config";
import type { BattleReportView, FleetState, FleetView, LandCondition } from "@/lib/fleet/types";
import { appliedResponse } from "@/lib/fleet-view/applied";
import { isBeforeFirstRaid, nextStep } from "@/lib/fleet-view/first-steps";
import { isDefinite, KEY_LIFE_MS, RequestKeys } from "@/lib/fleet-view/request-keys";
import { withFailure, withState, type FleetSnapshot } from "@/lib/fleet-view/snapshot";

const NOW = Date.parse("2027-01-05T04:00:00Z");
const iso = (offset: number) => new Date(NOW + offset).toISOString();
const RAID_TO_DO: LandCondition = { key: "raid", met: false, label: "Win one pirate raid" };

const state = (over: Partial<FleetState> = {}): FleetState => ({
  now: iso(0), ore: 50, credits: 10_000, alloy: 10, capacity: 60, capacityMax: 180, buildCreditsPerAlloy: 20, dockUsed: 0,
  dockMax: 10_000, hangar: NO_SHIPS, orders: [], raidsLeft: 3, landBlockedReason: null, landConditions: [RAID_TO_DO],
  holdingLimit: 2, holdings: [], fleets: [], incoming: [], reports: [], ...over,
});

const clerks = (clerk: number) => ({ ...NO_SHIPS, clerk });

function makeKeys() {
  let next = 0;
  return new RequestKeys(() => `key-${(next += 1)}`);
}

describe("RequestKeys", () => {
  it("keeps the key while the outcome is unknown, for two minutes", () => {
    const keys = makeKeys();
    expect(keys.keyFor("smelt", { ore: 5 }, state(), NOW)).toBe("key-1");
    keys.watch("smelt", { ore: 5 }, () => undefined);
    expect(keys.keyFor("smelt", { ore: 5 }, state(), NOW + KEY_LIFE_MS - 1)).toBe("key-1");
    keys.watch("smelt", { ore: 5 }, () => undefined);
    keys.reconcile(state(), NOW + 2 * KEY_LIFE_MS);
    expect(keys.keyFor("smelt", { ore: 5 }, state(), NOW + 2 * KEY_LIFE_MS)).toBe("key-2");
  });

  it("keeps the key past two minutes while no newer state has been checked", () => {
    const keys = makeKeys();
    keys.keyFor("smelt", { ore: 5 }, state(), NOW);
    keys.watch("smelt", { ore: 5 }, () => undefined);
    keys.reconcile(state(), NOW + 1000);
    expect(keys.keyFor("smelt", { ore: 5 }, state(), NOW + 5 * KEY_LIFE_MS)).toBe("key-1");
  });

  it("uses a new key after an answer, and for a different command", () => {
    const keys = makeKeys();
    expect(keys.keyFor("smelt", { ore: 5 }, null, NOW)).toBe("key-1");
    expect(keys.keyFor("smelt", { ore: 6 }, null, NOW)).toBe("key-2");
    keys.settle("smelt", { ore: 5 });
    expect(keys.keyFor("smelt", { ore: 5 }, null, NOW)).toBe("key-3");
  });

  it("knows which answers are clear", () => {
    expect([null, 500, 503, 429].some(isDefinite)).toBe(false);
    expect([200, 400, 403, 409].every(isDefinite)).toBe(true);
  });

  it("drops the key and reports success once a later state shows the command went through", () => {
    const keys = makeKeys();
    const body = { holdingKey: "tithe-mine", ships: clerks(200) };
    const onApplied = vi.fn();
    keys.keyFor("launch", body, state(), NOW);
    keys.watch("launch", body, onApplied);

    keys.reconcile(state(), NOW);
    expect(onApplied).not.toHaveBeenCalled();
    expect(keys.keyFor("launch", body, state(), NOW)).toBe("key-1");

    keys.watch("launch", body, onApplied);
    const fleets = [{ id: "new", holdingKey: "tithe-mine", ships: clerks(200) } as FleetView];
    keys.reconcile(state({ fleets }), NOW);
    expect(onApplied).toHaveBeenCalledTimes(1);
    expect(keys.keyFor("launch", body, state({ fleets }), NOW)).toBe("key-2");
  });

  it("does not mistake older or different work for the lost command", () => {
    const old = { id: "old", holdingKey: "tithe-mine", ships: clerks(200) } as FleetView;
    const other = { id: "other", holdingKey: "tithe-mine", ships: clerks(150) } as FleetView;
    const order = { id: "o", ship: "clerk" as const, quantity: SHIPS.clerk.batch, completesAt: iso(1) };
    const convoy = { id: "c", kind: "raid", place: RAIDS.convoy.name, attackerBefore: clerks(90) } as BattleReportView;
    const cases: [string, object, Partial<FleetState>, Partial<FleetState>][] = [
      ["launch", { holdingKey: "tithe-mine", ships: clerks(200) }, { fleets: [old] }, { fleets: [old, other] }],
      ["build", { ship: "clerk", batches: 2 }, {}, { orders: [order] }],
      ["smelt", { ore: 5 }, {}, { alloy: 14, capacity: 56 }],
      ["raid", { tier: "picket", ships: clerks(90) }, {}, { reports: [convoy] }],
      ["build", { ship: "clerk", batches: 1 }, {}, { alloy: 9, dockUsed: 10, hangar: { ...NO_SHIPS, bailiff: 2 } }],
    ];
    for (const [command, body, before, after] of cases) {
      const keys = makeKeys();
      const onApplied = vi.fn();
      keys.keyFor(command, body, state(before), NOW);
      keys.watch(command, body, onApplied);
      keys.reconcile(state(after), NOW);
      expect(onApplied, command).not.toHaveBeenCalled();
    }
  });

  it("recognises a build, a smelt and a raid, and hands back the raid report", () => {
    const report = { id: "r", kind: "raid", place: RAIDS.picket.name, attackerBefore: clerks(90) } as BattleReportView;
    const order = { id: "o", ship: "clerk" as const, quantity: 2 * SHIPS.clerk.batch, completesAt: iso(1) };
    const cases: [string, object, Partial<FleetState>][] = [
      ["build", { ship: "clerk", batches: 2 }, { orders: [order] }],
      ["build", { ship: "clerk", batches: 1 }, { alloy: 9, dockUsed: 10, hangar: clerks(SHIPS.clerk.batch) }],
      ["smelt", { ore: 5 }, { alloy: 15, capacity: 55 }],
      ["raid", { tier: "picket", ships: clerks(90) }, { reports: [report] }],
    ];
    for (const [command, body, after] of cases) {
      const keys = makeKeys();
      const onApplied = vi.fn();
      keys.keyFor(command, body, state(), NOW);
      keys.watch(command, body, onApplied);
      keys.reconcile(state(after), NOW);
      expect(onApplied, command).toHaveBeenCalledTimes(1);
      if (command === "raid") expect(onApplied.mock.calls[0][0].battle).toBe(report);
    }
  });
});

describe("snapshots", () => {
  const ready = withState({ phase: "loading" }, state({ alloy: 1 }), NOW);

  it("ignores a state older than the one on screen", () => {
    expect(withState(ready, state({ now: iso(-1), alloy: 9 }), NOW)).toBe(ready);
    expect(withState(ready, state({ now: iso(1), alloy: 9 }), NOW)).toMatchObject({ state: { alloy: 9 }, offsetMs: 1 });
  });

  it("keeps the last state on a failed refresh, and clears the warning on the next good one", () => {
    const stale = withFailure(ready, 500, "Busy");
    expect(stale).toMatchObject({ phase: "ready", refreshError: "Busy" });
    expect(withState(stale, state({ now: iso(1) }), NOW)).toMatchObject({ refreshError: null });
    const loading: FleetSnapshot = { phase: "loading" };
    expect(withFailure(loading, null, "Offline")).toEqual({ phase: "failed", message: "Offline" });
    expect(withFailure(ready, 503, "Fleets are not open yet.")).toEqual({ phase: "closed" });
  });
});

describe("first steps", () => {
  it("walks a new pilot from ore to the first raid", () => {
    const at = (over: Partial<FleetState>, page: "war" | "yard" = "war") => nextStep(state(over), page);
    expect(at({ ore: 0, alloy: 0 }).action.href).toBe("/primaris/mining-rig");
    expect(at({ alloy: 0 }).action.href).toBe("/station/shipyard");
    expect(at({ alloy: 0 }, "yard").action.href).toBe("#smelter");
    expect(at({ alloy: 6 }, "yard").action.href).toBe("#order");
    expect(at({ alloy: 5 }, "yard").action.href).toBe("#smelter");

    const orders = [
      { id: "b", ship: "clerk" as const, quantity: 1, completesAt: iso(9) },
      { id: "a", ship: "clerk" as const, quantity: 1, completesAt: iso(5) },
    ];
    expect(at({ orders })).toMatchObject({ current: 0, readyAt: iso(5) });
    expect(at({ hangar: clerks(60) })).toMatchObject({ current: 1, action: { href: "#raids" } });
    expect(at({ hangar: clerks(60) }, "yard").action.href).toBe("/war#raids");
    expect(at({ hangar: clerks(60), raidsLeft: 0 }).title).toBe("No raids left today");
  });

  it("asks for the ships still missing after a lost raid", () => {
    const step = nextStep(state({ hangar: clerks(45), alloy: 1, ore: 0 }), "war");
    expect(step.title).toBe("Mine more ore for a few more ships");
    expect(step.detail).toContain("You need 2 alloy");
  });

  it("steps aside once a raid is won", () => {
    expect(isBeforeFirstRaid(state())).toBe(true);
    expect(isBeforeFirstRaid(state({ landConditions: [{ ...RAID_TO_DO, met: true }] }))).toBe(false);
  });
});

describe("a dock upgrade whose answer was lost", () => {
  it("went through once the dock is past the step that was bought", () => {
    const before = state({ dockLevel: 2 });
    expect(appliedResponse("dock-upgrade", { level: 2 }, before, state({ dockLevel: 3 }))).not.toBeNull();
    expect(appliedResponse("dock-upgrade", { level: 2 }, before, before)).toBeNull();
  });
});
