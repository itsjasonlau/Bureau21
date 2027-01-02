import { describe, expect, it } from "vitest";
import { CROPS, TECH_TREE } from "@/lib/hydroponics/config";
import { createInitialState } from "@/lib/hydroponics/engine";
import { applyHydroponicsAction } from "@/lib/hydroponics/server-actions";
import { plainLog, refillPlan, researchGain, seasonText, wageIfHired } from "./farm-text";

const NOW = 1_800_000_000_000;
const FERN = CROPS[0].id;

function farmWithOnePlant() {
  const start = createInitialState();
  const planted = applyHydroponicsAction(start, 1000, { action: "plant", plotId: start.properties[0].plots[0].id, cropId: FERN }, NOW);
  if (!planted.ok) throw new Error(planted.error);
  return planted.state;
}

describe("filling the empty plots", () => {
  it.each([1000, 30, 22])("promises what the server will do with %i credits", (credits) => {
    const state = farmWithOnePlant();
    const plan = refillPlan(state.properties[0].plots, credits);
    const result = applyHydroponicsAction(state, credits, { action: "replantAll", propertyId: "p1" }, NOW);
    expect(plan?.cost).toBe(result.ok ? -result.creditsDelta : 0);
    expect(plan?.count).toBe(result.ok ? result.state.properties[0].plots.filter((p) => p.cropId).length - 1 : 0);
  });

  it("offers nothing when there is no crop to copy or no empty plot", () => {
    expect(refillPlan(createInitialState().properties[0].plots, 1000)).toBeNull();
    expect(refillPlan(farmWithOnePlant().properties[0].plots.slice(0, 1), 1000)).toBeNull();
  });
});

describe("farm words", () => {
  it("spells out the shorthand of saved log lines", () => {
    expect(plainLog("Sold 10× Magic Mushrooms for 1,240 cr")).toBe(`Sold 10 ${CROPS[1].name} for 1,240 credits`);
  });

  it("says which way a season pushes", () => {
    expect(seasonText({ growthMult: 1.2, yieldMult: 0.8 })).toBe("Outdoor plants need 20% more time and give 20% less.");
    expect(seasonText({ growthMult: 0.8, yieldMult: 1.2 })).toBe("Outdoor plants need 20% less time and give 20% more.");
  });

  it("quotes the wage the server charges, discount taken twice", () => {
    expect(wageIfHired("botanist", 2, 0)).toBe(40);
    expect(wageIfHired("botanist", 2, 0.25)).toBe(23);
  });

  it("has words for every step of research without raw signs", () => {
    TECH_TREE.filter((t) => !["sec1", "sec2", "sec3", "log1", "log2", "log3"].includes(t.id)).forEach((t) => expect(researchGain(t)).not.toMatch(/^[+-]/));
  });
});
