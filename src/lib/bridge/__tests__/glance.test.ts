import { describe, expect, it } from "vitest";
import { fleetGlance } from "@/lib/bridge/glance";
import { NO_SHIPS } from "@/lib/fleet/config";
import { at, attack, fleet, fleetState, holding, MINUTE, NOW } from "./fixtures";

describe("fleetGlance", () => {
  it("says plainly when nothing is going on", () => {
    const view = fleetGlance(fleetState(), NOW);
    expect(view).toMatchObject({ readyTons: 0, building: { value: "Nothing" }, away: { value: "None" }, land: { value: "0 of 2 places" } });
  });

  it("shows the order that finishes first and how many follow", () => {
    const orders = [
      { id: "b", ship: "bailiff" as const, quantity: 2, completesAt: at(60) },
      { id: "a", ship: "clerk" as const, quantity: 1, completesAt: at(5) },
    ];
    expect(fleetGlance(fleetState({ orders }), NOW).building).toMatchObject({
      value: "1 Clerk", clock: { to: NOW + 5 * MINUTE }, more: "1 order after it",
    });
  });

  it("counts only moving fleets and shows the next event", () => {
    const fleets = [
      fleet({ id: "g", status: "garrison", purpose: "garrison", arrivesAt: at(-60) }),
      fleet({ id: "far", arrivesAt: at(50) }),
      fleet({ id: "home", status: "returning", returnsAt: at(3) }),
    ];
    const { away } = fleetGlance(fleetState({ fleets, holdings: [holding()] }), NOW);
    expect(away).toMatchObject({ value: "2 fleets", text: "Home from Tithe Mine", clock: { to: NOW + 3 * MINUTE } });
  });

  it("turns the land cell into a warning under attack", () => {
    const view = fleetGlance(fleetState({ holdings: [holding()], incoming: [attack()] }), NOW);
    expect(view.isThreatened).toBe(true);
    expect(view.land).toMatchObject({ value: "1 attack coming", text: "Tithe Mine", more: "You hold 1 of 2 places" });
  });

  it("names land with no guard", () => {
    const holdings = [holding({ garrison: NO_SHIPS })];
    expect(fleetGlance(fleetState({ holdings }), NOW).land.more).toBe("1 place has no guard");
  });
});
