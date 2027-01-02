import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chooseNextAction } from "@/lib/bridge/next-action";
import { firstSessionSteps } from "@/lib/first-session";
import { ALL_FLEET_ART } from "@/lib/bridge/art";
import { NO_SHIPS, RAIDS } from "@/lib/fleet/config";
import { RAID_TIERS } from "@/lib/fleet/types";
import { at, attack, contract, fleet, fleetState, holding, input, MEANS, MINUTE, NOW, pirates, wonRaid } from "./fixtures";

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
    expect(next.claimId).toBe(contract({ status: "ready" }).id);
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
    expect(full.detail).toContain("1 more ore every 24 minutes");
    expect(full.detail).toContain("All 30 of your ore will fit in about 12 hours");
    const broke = chooseNextAction(input({ fleet: fleetState({ alloy: 20, credits: 0 }) }));
    expect(broke.title).toBe("Earn credits to build ships");
  });
});

describe("chooseNextAction under attack", () => {
  const attacked = wonRaid({ hangar: ships, holdings: [holding()], incoming: [attack({ battleAt: at(200) }), attack()] });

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

describe("pirates coming for land", () => {
  const guards = (clerk: number) => holding({ garrison: { ...NO_SHIPS, clerk }, travelSeconds: 3600, nextPirateAttackAt: at(90) });
  const state = (clerk: number, over = {}) => wonRaid({ hangar: ships, holdings: [guards(clerk)], incoming: [pirates()], ...over });
  const told = (fleet: ReturnType<typeof state>) => chooseNextAction(input({ fleet }));

  it("warns when they will bring more than the guards, without calling it a siege", () => {
    const next = told(state(40));
    expect(next).toMatchObject({ isUrgent: true, title: "Pirates are coming for Tithe Mine", clock: { to: NOW + 90 * MINUTE } });
    expect(next.detail).toContain("They will bring 150 tons against the 40 tons on guard");
    expect(next.detail).toContain("Ships take 1 hour to get there");
    expect(`${next.title} ${next.detail}`).not.toMatch(/sieg|there now|fleet on the way/i);
  });

  it("says empty land is lost without a fight", () => {
    expect(told(state(0)).detail).toContain("lost without a fight");
  });

  it("leaves a strong garrison alone, and a pilot's attack still comes first", () => {
    expect(told(state(200)).isUrgent).toBeUndefined();
    expect(told(state(151)).isUrgent).toBeUndefined();
    expect(told(state(150)).isUrgent).toBe(true);
    const both = state(200, { incoming: [pirates(), attack({ battleAt: at(300) })] });
    expect(told(both)).toMatchObject({ isUrgent: true, title: "Tithe Mine is under attack" });
  });

  it("counts guards that land in time", () => {
    const sent = (arrivesAt: string) => fleet({ purpose: "garrison", tons: 300, arrivesAt });
    expect(told(state(40, { fleets: [sent(at(60))] })).isUrgent).toBeUndefined();
    expect(told(state(40, { fleets: [sent(at(95))] })).isUrgent).toBe(true);
  });

  it("does not hold up a pilot who has no ships and cannot order any", () => {
    expect(told(state(40, { hangar: NO_SHIPS, alloy: 0, ore: 20 })).title).toBe("Smelt your ore into alloy");
    expect(told(state(40, { hangar: NO_SHIPS, alloy: 20 }))).toMatchObject({ isUrgent: true, action: { href: "/station/shipyard#order" } });
  });

  it("asks for more guards days ahead, after pay is claimed and only when enough ships are ready", () => {
    const early = state(40, { incoming: [], holdings: [{ ...guards(40), nextPirateAttackAt: at(6000) }] });
    expect(told(early)).toMatchObject({ title: "Send more guards to Tithe Mine", clock: { lead: "Pirates attack in" } });
    expect(told(early).isUrgent).toBeUndefined();
    expect(chooseNextAction(input({ fleet: early, contracts: [contract({ status: "ready" })] })).step).toBe("contract");
    expect(told({ ...early, hangar: { ...NO_SHIPS, clerk: 100 } }).title).not.toContain("guards");
  });
});

describe("a full dock", () => {
  const upgrade = { level: 0, alloy: 20, credits: 4000, dockMax: 12_500 };
  const full = wonRaid({ raidsLeft: 0, dockUsed: 10_000, dockMax: 10_000, alloy: 30, credits: 5000, dockUpgrade: upgrade });
  const told = (over = {}) => chooseNextAction(input({ fleet: { ...full, ...over } }));

  it("offers the next step when it can be paid for", () => {
    expect(told()).toMatchObject({ title: "Enlarge your dock", action: { href: "/station/shipyard#dock" } });
    expect(told().detail).toContain("12,500 tons for 20 alloy and 4,000 credits");
  });

  it("does not offer it with room left, at the top level, or without the means", () => {
    expect(told({ dockUsed: 9_000 }).title).toBe("Order more ships");
    expect(told({ dockUpgrade: null }).title).not.toBe("Enlarge your dock");
    expect(told({ alloy: 19 }).title).not.toBe("Enlarge your dock");
    expect(told({ credits: 3999 }).title).not.toBe("Enlarge your dock");
  });

  it("never asks for credits to build ships that would not fit", () => {
    expect(told({ credits: 0, dockUpgrade: null }).title).not.toContain("Earn credits");
  });
});

describe("raids", () => {
  const ready = (clerk: number) => chooseNextAction(input({ fleet: wonRaid({ hangar: { ...NO_SHIPS, clerk } }) })).detail;

  it.each(RAID_TIERS.map((tier) => RAIDS[tier]))("names the largest raid the ships can match: $name", (raid) => {
    expect(ready(raid.tons)).toContain(`${raid.name.toLowerCase()}, with ${raid.tons.toLocaleString("en-US")} tons`);
    expect(ready(raid.tons)).toContain(`${raid.credits.toLocaleString("en-US")} credits`);
    expect(ready(raid.tons).includes(`${raid.alloy} alloy`)).toBe(raid.alloy > 0);
  });
});

describe("the first order and the ones after a loss", () => {
  const order = (isFirstOrder: boolean) => chooseNextAction(input({ fleet: fleetState({ alloy: 20, isFirstOrder }) }));

  it("promises a fast build only for a first order", () => {
    expect(order(true).title).toBe("Build your first ships");
    expect(order(true).detail).toContain("Your first order takes 3 minutes at most.");
    expect(order(false).title).toBe("Build new ships");
    expect(order(false).detail).not.toContain("3 minutes");
    const rich = chooseNextAction(input({ fleet: fleetState({ alloy: 61, isFirstOrder: true }) }));
    expect(rich.detail).toContain("Your first order, up to 60 alloy, takes 3 minutes at most.");
  });

  it("does not talk about first ships to a pilot who lost theirs", () => {
    expect(chooseNextAction(input({ fleet: fleetState({ isFirstOrder: false }) })).title).toBe("Mine ore for new ships");
  });
});

describe("art for fleet moves", () => {
  it("shows the place or the ship the move is about, and none for the pilot's own steps", () => {
    const attacked = wonRaid({ hangar: ships, holdings: [holding()], incoming: [attack()] });
    expect(chooseNextAction(input({ fleet: attacked })).art).toEqual({ src: "/game/fleet/places/mine.webp", fit: "scene" });
    expect(chooseNextAction(input({ fleet: wonRaid({ hangar: ships }) })).art?.fit).toBe("ship");
    expect(chooseNextAction(input({ steps: newPilot, fleet: fleetState() })).art).toBeUndefined();
  });

  it("only points at files that exist", () => {
    for (const art of ALL_FLEET_ART) expect(existsSync(`public${art.src}`)).toBe(true);
  });
});

describe("help for land under attack", () => {
  const near = wonRaid({ hangar: ships, holdings: [holding({ travelSeconds: 3600 })] });
  const told = (minutes: number, state = near) =>
    chooseNextAction(input({ fleet: { ...state, incoming: [attack({ battleAt: at(minutes) })] } }));

  it("warns only while ships sent now arrive in time", () => {
    expect(told(90).detail).toContain("Ships take 1 hour to get there");
    expect(told(30).isUrgent).toBeUndefined();
    expect(told(30, { ...near, holdings: [holding({ travelSeconds: 3600, garrison: null })] }).title).not.toContain("guard");
  });

  it("sends a pilot with no ships to the yard, if new ones can be paid for and arrive in time", () => {
    const empty = { ...near, hangar: NO_SHIPS };
    expect(told(90, { ...empty, alloy: 10 })).toMatchObject({ isUrgent: true, action: { href: "/station/shipyard#order" } });
    expect(told(90, { ...empty, alloy: 0 }).isUrgent).toBeUndefined();
    expect(told(61, { ...empty, alloy: 10 }).isUrgent).toBeUndefined();
    const queue = [{ id: "o", ship: "clerk" as const, quantity: 10, completesAt: at(50) }];
    expect(told(90, { ...empty, alloy: 10, orders: queue }).isUrgent).toBeUndefined();
  });

  it("moves on to an attack that can still be helped", () => {
    const late = { ...near, incoming: [attack({ battleAt: at(30) }), attack({ battleAt: at(300) })] };
    expect(chooseNextAction(input({ fleet: late }))).toMatchObject({ isUrgent: true, clock: { to: NOW + 300 * MINUTE } });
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
    ["salvage", { credits: 79 }, false],
    ["salvage", { motivation: 4 }, false],
    ["smuggle", { motivation: 9 }, false],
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

describe("a pilot who won a raid and then lost every ship", () => {
  it("is never told to win a first raid or build first ships", () => {
    const supplies = [{}, { ore: 50 }, { ore: 50, capacity: 0 }, { alloy: 40 }, { alloy: 40, credits: 0 }, { raidsLeft: 0 }];
    for (const over of supplies) {
      for (const canMineAt of [NOW - MINUTE, NOW + 60 * MINUTE]) {
        const next = chooseNextAction(input({ fleet: wonRaid(over), canMineAt }));
        expect(`${next.title} ${next.detail} ${next.action.label}`, JSON.stringify(over)).not.toMatch(/first|win (a|one|your)/i);
        expect(next.step).not.toBe("raid");
      }
    }
  });
});
