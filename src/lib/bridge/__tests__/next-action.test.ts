import { describe, expect, it } from "vitest";
import { chooseNextAction } from "@/lib/bridge/next-action";
import { firstSessionSteps } from "@/lib/first-session";
import { NO_SHIPS } from "@/lib/fleet/config";
import { at, attack, contract, fleet, fleetState, holding, input, MEANS, MINUTE, NOW, wonRaid } from "./fixtures";

const newPilot = firstSessionSteps({
  level: 1, unspentPoints: 0, lastOutpostClaim: null, lastGymAt: null, lastSimTrainAt: null,
  gymLogCount: 0, completedMissionCount: 0, battleLogCount: 0,
});
const TIRED = { ...MEANS, fuel: 0, motivation: 0 };
const ships = { ...NO_SHIPS, clerk: 500 };

describe("chooseNextAction for a new pilot", () => {
  it("starts with the first open checklist step", () => {
    expect(chooseNextAction(input({ steps: newPilot, fleet: fleetState() }))).toMatchObject({ step: "outpost" });
  });

  it("keeps steps that are already done and skips stat points the pilot has not earned", () => {
    const steps = newPilot.map((step) => ({ ...step, done: step.id === "outpost" || step.id === "gym" }));
    expect(chooseNextAction(input({ steps })).step).toBe("battle");
    expect(chooseNextAction(input({ steps, unspentPoints: 3 })).step).toBe("stats");
  });

  it("puts contract pay ahead of the checklist", () => {
    const next = chooseNextAction(input({ steps: newPilot, contracts: [contract({ status: "ready" })] }));
    expect(next.action.href).toBe("#contracts");
  });
});

describe("chooseNextAction on the fleet path", () => {
  it("goes from ore to smelting to a raid", () => {
    expect(chooseNextAction(input({ fleet: fleetState() }))).toMatchObject({ step: "ore", action: { href: "/primaris/mining-rig" } });
    const smelt = chooseNextAction(input({ fleet: fleetState({ ore: 50 }) }));
    expect(smelt).toMatchObject({ step: "smelt" });
    expect(smelt.action.href).toMatch(/^\/station\/shipyard/);
    expect(chooseNextAction(input({ fleet: fleetState({ hangar: ships }) }))).toMatchObject({ step: "raid" });
  });

  it("names the weakest pirate land once a raid is won", () => {
    const holdings = [
      holding({ key: "big", name: "Big Rock", owner: null, pirateTons: 400, garrison: null }),
      holding({ key: "small", name: "Small Rock", owner: null, pirateTons: 200, garrison: null }),
    ];
    const next = chooseNextAction(input({ fleet: wonRaid({ hangar: ships, holdings }) }));
    expect(next).toMatchObject({ step: "land", action: { href: "/war#map" } });
    expect(next.detail).toContain("Small Rock");
  });

  it("waits with a clock only when nothing else can be done", () => {
    const building = wonRaid({ orders: [{ id: "o", ship: "clerk", quantity: 5, completesAt: at(20) }], raidsLeft: 0 });
    const tired = { means: TIRED, canMineAt: NOW + 60 * MINUTE };
    const waiting = chooseNextAction(input({ fleet: building, ...tired }));
    expect(waiting).toMatchObject({ isWaiting: true, clock: { to: NOW + 20 * MINUTE } });
    const working = chooseNextAction(input({ fleet: building, contracts: [contract({ key: "gym" })], ...tired }));
    expect(working).toMatchObject({ step: "contract", action: { href: "/gym" } });
  });
});

describe("fleet advice the server would refuse", () => {
  const unverified = [{ key: "email", label: "Verify", met: false } as never];

  it("asks for a verified email only once the ships could take land", () => {
    const holdings = [holding({ key: "a", name: "A", owner: null, pirateTons: 200, garrison: null })];
    const weak = wonRaid({ landConditions: unverified, holdings, ore: 20 });
    expect(chooseNextAction(input({ fleet: weak })).title).toBe("Smelt your ore into alloy");
    expect(chooseNextAction(input({ fleet: { ...weak, hangar: ships } })).title).toContain("Verify your email");
  });

  it("does not say smelt or build without capacity or credits", () => {
    const full = chooseNextAction(input({ fleet: fleetState({ ore: 30, capacity: 0 }) }));
    expect(full).toMatchObject({ isWaiting: true, step: "smelt" });
    expect(full.clock).toBeUndefined();
    const broke = chooseNextAction(input({ fleet: fleetState({ alloy: 20, credits: 0 }) }));
    expect(broke.title).toBe("Earn credits to build ships");
  });
});

describe("chooseNextAction under attack", () => {
  const attacked = wonRaid({ holdings: [holding()], incoming: [attack({ battleAt: at(200) }), attack()] });

  it("outranks everything and counts down to the soonest battle", () => {
    const next = chooseNextAction(input({ steps: newPilot, contracts: [contract({ status: "ready" })], fleet: attacked }));
    expect(next).toMatchObject({ isUrgent: true, title: "Tithe Mine is under attack", clock: { to: NOW + 90 * MINUTE } });
    expect(next.detail).toContain("1 more attack is coming");
  });

  it("warns when the land is empty, unless ships are on the way", () => {
    const bare = { ...attacked, holdings: [holding({ garrison: null })] };
    expect(chooseNextAction(input({ fleet: bare })).detail).toContain("Nothing is guarding it");
    const covered = { ...bare, fleets: [fleet({ purpose: "garrison" })] };
    expect(chooseNextAction(input({ fleet: covered })).detail).not.toContain("Nothing is guarding it");
  });
});

describe("help for land under attack", () => {
  const near = wonRaid({ hangar: ships, holdings: [holding({ travelSeconds: 3600 })] });
  const told = (minutes: number, state = near) =>
    chooseNextAction(input({ fleet: { ...state, incoming: [attack({ battleAt: at(minutes) })] } }));

  it("says whether ships sent now arrive in time", () => {
    expect(told(90).detail).toContain("Ships take 1 hour to get there");
    expect(told(30).detail).toContain("arrive after this battle");
  });

  it("sends a pilot with no ships to the yard", () => {
    expect(told(90, { ...near, hangar: NO_SHIPS })).toMatchObject({ isUrgent: true, action: { href: "/station/shipyard#order" } });
  });
});

describe("chooseNextAction without the fleet", () => {
  it("rests when motivation is out and mines when it is back", () => {
    expect(chooseNextAction(input({ means: TIRED, canMineAt: NOW + MINUTE }))).toMatchObject({ isWaiting: true });
    expect(chooseNextAction(input())).toMatchObject({ action: { href: "/primaris/mining-rig" } });
  });

  it("counts down to the fuel a contract needs, and prefers one that needs none", () => {
    const jump = contract({ key: "jump", currentCount: 4 });
    const dry = { means: { ...MEANS, fuel: 1, motivation: 0 }, canMineAt: NOW + 200 * MINUTE };
    expect(chooseNextAction(input({ contracts: [jump], ...dry }))).toMatchObject({ isWaiting: true, step: "contract", clock: { to: NOW + MINUTE } });
    const gym = contract({ key: "gym", currentCount: 0 });
    expect(chooseNextAction(input({ contracts: [jump, gym], ...dry })).action.href).toBe("/gym");
  });

  it("does not send a pilot to a contract they cannot work", () => {
    const tired = input({ contracts: [contract({ key: "dig" })], means: TIRED, canMineAt: NOW + MINUTE });
    expect(chooseNextAction(tired).step).not.toBe("contract");
    const battered = input({ contracts: [contract({ key: "patrol" })], means: { ...MEANS, hull: 1 } });
    expect(chooseNextAction(battered).step).not.toBe("contract");
  });

  it.each([
    ["explore", { fuel: 4 }, true],
    ["refine", { ore: 0 }, false],
    ["salvage", { credits: 199 }, false],
    ["gym", { gymEnergy: 4 }, false],
    ["pit", { credits: 64 }, false],
    ["pit", { lifeForce: 0 }, false],
    ["study", { motivation: 4 }, false],
    ["pvp", {}, false],
  ])("knows %s is refused with %o", (key, missing, isFuelWait) => {
    const next = chooseNextAction(input({ contracts: [contract({ key })], means: { ...MEANS, ...missing } }));
    expect(next.step === "contract").toBe(isFuelWait);
    expect(Boolean(next.isWaiting)).toBe(isFuelWait);
  });
});
