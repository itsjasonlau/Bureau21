import { describe, expect, it } from "vitest";
import { HOLDINGS, LAND, YARD } from "@/lib/fleet/config";
import { holdingSpec, perksOf } from "@/lib/fleet/server/holdings";
import { raidsUsedToday } from "@/lib/fleet/server/raid";
import { nextEvent, pilotsInvolved, type Site, type SiteFleet } from "@/lib/fleet/server/site";
import { allHoldings, toFleetView, toIncomingView, untouchedHolding, type FleetRow } from "@/lib/fleet/server/views";

const t = (minutes: number) => new Date(Date.UTC(2027, 2, 1) + minutes * 60_000);

const fleet = (over: Partial<SiteFleet>): SiteFleet => ({
  id: "f", pilotId: "p", purpose: "attack", status: "travelling", departedAt: t(0), arrivesAt: t(60), battleAt: null, passedOver: 0,
  ships: { clerk: 100, bailiff: 0, inspector: 0 }, tons: 100, ...over,
});

describe("nextEvent", () => {
  const site = (fleets: SiteFleet[], over: Partial<Site["holding"]> = {}): Site => ({
    holding: { ...untouchedHolding("tithe-mine"), ...over }, fleets,
  });

  it("puts a siege before pirates at the same hour, and pirates before a later siege", () => {
    const siege = fleet({ status: "sieging", battleAt: t(60) });
    const due = (piratesAt: Date, fleets: SiteFleet[]) => nextEvent(site(fleets, { ownerId: "owner", piratesAt }), t(60));
    expect(due(t(60), [siege])).toEqual({ kind: "battle", at: t(60) });
    expect(due(t(59), [siege])).toEqual({ kind: "pirates", at: t(59) });
    expect(due(t(60), [fleet({ purpose: "garrison" })])).toMatchObject({ kind: "arrival" });
    expect(due(t(60), [])).toEqual({ kind: "pirates", at: t(60) });
    expect(due(t(61), [])).toBeNull();
  });

  it("forgets pirates who were coming for an owner who is gone", () => {
    expect(nextEvent(site([], { ownerId: null, piratesAt: t(1) }), t(60))).toBeNull();
  });

  it("is null while nothing is due", () => {
    expect(nextEvent(site([fleet({}), fleet({ status: "garrison" }), fleet({ status: "sieging", battleAt: t(90) })]), t(59))).toBeNull();
  });

  it("takes the oldest due event, whatever its kind", () => {
    const fleets = [fleet({ id: "late", arrivesAt: t(50) }), fleet({ id: "siege", status: "sieging", battleAt: t(40) })];
    expect(nextEvent(site(fleets), t(100))).toEqual({ kind: "battle", at: t(40) });
    expect(nextEvent(site(fleets.slice(0, 1)), t(100))).toMatchObject({ kind: "arrival", at: t(50) });
  });

  it("lets a fleet that arrives at the battle hour take part", () => {
    const fleets = [fleet({ id: "siege", status: "sieging", battleAt: t(60) }), fleet({ id: "help", purpose: "garrison" })];
    expect(nextEvent(site(fleets), t(60))).toMatchObject({ kind: "arrival", fleet: { id: "help" } });
  });

  it("breaks ties between arrivals by departure, then id", () => {
    const fleets = [fleet({ id: "b" }), fleet({ id: "a" }), fleet({ id: "c", departedAt: t(-5) })];
    expect(nextEvent(site(fleets), t(60))).toMatchObject({ fleet: { id: "c" } });
    expect(nextEvent(site(fleets.slice(0, 2)), t(60))).toMatchObject({ fleet: { id: "a" } });
  });
});

describe("pilotsInvolved", () => {
  it("covers the owner, besiegers, the garrison and due arrivals, once each", () => {
    const holding = { ...untouchedHolding("tithe-mine"), ownerId: "owner" };
    const fleets = [
      fleet({ pilotId: "owner", status: "garrison" }), fleet({ pilotId: "siege", status: "sieging" }),
      fleet({ pilotId: "due" }), fleet({ pilotId: "later", arrivesAt: t(99) }),
    ];
    expect(pilotsInvolved({ holding, fleets }, t(60)).sort()).toEqual(["due", "owner", "siege"]);
  });
});

describe("land perks and raids", () => {
  it("adds dock space per dock, and the best travel time and price once", () => {
    expect(perksOf([], 0)).toEqual({
      dockMax: YARD.DOCK_TONS, creditsPerAlloy: YARD.CREDITS_PER_ALLOY, travelMs: LAND.TRAVEL_MS,
    });
    expect(perksOf(["candle-dock", "forfeit-dock"], 0).dockMax).toBe(YARD.DOCK_TONS + 2 * YARD.DOCK_BONUS_TONS);
    expect(perksOf(["candle-dock"], 8).dockMax).toBe(31_000);
    expect(perksOf(["wick-relay", "lien-refinery"], 0)).toMatchObject({
      creditsPerAlloy: YARD.REFINERY_CREDITS_PER_ALLOY, travelMs: LAND.RELAY_TRAVEL_MS,
    });
  });

  it("refuses an unknown holding", () => {
    expect(() => holdingSpec("__proto__")).toThrow("no such holding");
  });

  it("starts the raid count again at midnight in Hong Kong", () => {
    const yard = { raidsToday: 3, lastRaidAt: new Date("2027-03-01T15:59:00Z") };
    expect(raidsUsedToday(yard, new Date("2027-03-01T15:59:59Z"))).toBe(3);
    expect(raidsUsedToday(yard, new Date("2027-03-01T16:00:00Z"))).toBe(0);
    expect(raidsUsedToday(null, t(0))).toBe(0);
  });
});

describe("views", () => {
  const row: FleetRow = {
    id: "secret-id", pilotId: "p", holdingKey: "tithe-mine", purpose: "attack", status: "travelling",
    departedAt: t(0), arrivesAt: t(60), battleAt: null, returnsAt: null, passedOver: 0, stacks: [{ shipKey: "inspector", quantity: 137 }],
  };

  it("shows every holding, even before any row exists", () => {
    expect(allHoldings([]).map(({ spec }) => spec.key)).toEqual(HOLDINGS.map((spec) => spec.key));
  });

  it("tells a defender who, when and how big, and nothing else", () => {
    const view = toIncomingView({ ...row, pilot: { callsign: "Raider" } }, untouchedHolding("tithe-mine"));
    expect(Object.keys(view).sort()).toEqual(["arrivesAt", "attackerName", "battleAt", "holdingKey", "size", "status"]);
    expect(JSON.stringify(view)).not.toMatch(/secret-id|137|2740|inspector/);
  });

  it("allows a recall only on the way out, or from a garrison with no siege", () => {
    const canRecall = (status: string, besieged: string[] = [], over: Partial<FleetRow> = {}) =>
      toFleetView({ ...row, status, ...over }, { besieged: new Set(besieged), now: t(30) }).canRecall;
    expect(canRecall("travelling")).toBe(true);
    expect(canRecall("garrison")).toBe(true);
    expect(canRecall("garrison", ["tithe-mine"])).toBe(false);
    expect(canRecall("sieging")).toBe(false);
    expect(canRecall("sieging", [], { passedOver: 1, battleAt: t(60) })).toBe(true);
    expect(canRecall("sieging", [], { passedOver: 1, battleAt: t(30) })).toBe(false);
    expect(canRecall("travelling", [], { arrivesAt: t(30) })).toBe(false);
    expect(canRecall("returning")).toBe(false);
  });
});
