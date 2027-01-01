import { describe, expect, it } from "vitest";
import { fleetPathSteps } from "@/lib/bridge/path";
import { NO_SHIPS } from "@/lib/fleet/config";
import type { FleetState } from "@/lib/fleet/types";
import { fleetState, holding, wonRaid } from "./fixtures";

const done = (state: FleetState) => fleetPathSteps(state).filter((step) => step.done).map((step) => step.id);

describe("fleetPathSteps", () => {
  it("moves one step at a time", () => {
    expect(done(fleetState())).toEqual([]);
    expect(done(fleetState({ ore: 5 }))).toEqual(["ore"]);
    expect(done(fleetState({ alloy: 5 }))).toEqual(["ore", "smelt"]);
    expect(done(fleetState({ hangar: { ...NO_SHIPS, clerk: 1 } }))).toEqual(["ore", "smelt", "order"]);
    expect(done(wonRaid())).toEqual(["ore", "smelt", "order", "raid"]);
    expect(done(wonRaid({ holdings: [holding()] }))).toHaveLength(5);
  });

  it("does not go back when ships and ore are spent", () => {
    expect(done(wonRaid({ ore: 0, alloy: 0, hangar: NO_SHIPS }))).toContain("order");
  });

  it("says how fast the first order is, and only when it is the first", () => {
    const hint = (state: FleetState) => fleetPathSteps(state).find((step) => step.id === "order")!.hint;
    expect(hint(fleetState({ isFirstOrder: true }))).toBe("Your first takes 3 minutes at most.");
    expect(hint(fleetState({ isFirstOrder: true, alloy: 61 }))).toBe("Your first, up to 60 alloy, takes 3 minutes at most.");
    expect(hint(fleetState({ isFirstOrder: false }))).toBe("1 alloy builds 10 tons.");
  });
});
