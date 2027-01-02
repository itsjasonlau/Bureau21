import { describe, expect, test } from "vitest";
import { CROPS } from "@/lib/hydroponics/config";
import { createInitialState } from "@/lib/hydroponics/engine";
import { FIRST_PLANTING_MS, isFirstPlanting } from "@/lib/hydroponics/first-planting";
import { applyHydroponicsAction, type HydroponicsAction } from "@/lib/hydroponics/server-actions";
import { sanitizeState } from "@/lib/hydroponics/server-sanitize";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import { findPlot, predict, type PendingAction } from "../predict";
import { isRepeat, leftUndone, nextBatch } from "../queue";

const NOW = 1_800_000_000_000;
const FERN = CROPS[0].id;

function run(state: HydroponicsGameState, action: HydroponicsAction, now = NOW): HydroponicsGameState {
  const result = applyHydroponicsAction(state, 10_000, action, now);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}
const plant = (i: number, cropId = FERN): HydroponicsAction => ({ action: "plant", plotId: `p1_${i}`, cropId });
const pick = (i: number): HydroponicsAction => ({ action: "harvest", plotId: `p1_${i}` });
const queue = (...actions: HydroponicsAction[]): PendingAction[] => actions.map((action, i) => ({ id: i + 1, action, at: NOW }));

describe("tapping twice", () => {
  const fit = (equipmentId: string): HydroponicsAction => ({ action: "upgradeEquipment", propertyId: "p1", equipmentId });

  test("the same purchase is not sent again while the first is waiting", () => {
    expect(isRepeat(fit("soil"), queue(fit("soil")))).toBe(true);
  });

  test("a different purchase, or the same one later, goes through", () => {
    expect(isRepeat(fit("irrigation"), queue(fit("soil")))).toBe(false);
    expect(isRepeat(fit("soil"), [])).toBe(false);
  });
});

test("selling the same amount twice is two sales", () => {
  const sell: HydroponicsAction = { action: "sell", cropId: FERN, tier: 0, amount: 10 };
  expect(isRepeat(sell, queue(sell))).toBe(false);
});

describe("joining taps into whole dome actions", () => {
  const planted = [0, 1, 2].reduce((s, i) => run(s, plant(i)), createInitialState());
  const later = NOW + 3_600_000;

  test("picking goes out as one action that names the beds", () => {
    expect(nextBatch(planted, queue(pick(2), pick(0))))
      .toEqual({ request: { action: "harvestAll", propertyId: "p1", plotIds: ["p1_2", "p1_0"] }, ids: [1, 2] });
  });

  test("the server picks only the beds that were named", () => {
    const after = run(planted, { action: "harvestAll", propertyId: "p1", plotIds: ["p1_0", "p2_1", "nowhere"] }, later);
    expect(after.properties[0].plots.map((p) => p.cropId)).toEqual([null, FERN, FERN]);
    expect(after.totalHarvests).toBe(1);
  });

  test("naming a bed twice picks it once", () => {
    expect(run(planted, { action: "harvestAll", propertyId: "p1", plotIds: ["p1_0", "p1_0"] }, later).totalHarvests).toBe(1);
  });

  test("a different action in between keeps its place in line", () => {
    const sell: HydroponicsAction = { action: "sell", cropId: FERN, tier: 1, amount: 1 };
    expect(nextBatch(planted, queue(pick(0), sell, pick(1), pick(2)))?.ids).toEqual([1]);
  });

  test("planting joins beds that get the same seed, and the first one tapped is the quick one", () => {
    const batch = nextBatch(createInitialState(), queue(plant(1), plant(0), plant(2, CROPS[1].id)));
    expect(batch?.ids).toEqual([1, 2]);
    const after = run(createInitialState(), batch?.request as HydroponicsAction);
    expect(after.properties[0].plots.map((p) => p.cropId)).toEqual([FERN, FERN, null]);
    expect(findPlot(after, "p1_1")?.growthMs).toBe(FIRST_PLANTING_MS);
    expect(findPlot(after, "p1_0")?.growthMs).toBeGreaterThan(FIRST_PLANTING_MS);
  });

  test("a named planting still needs the seed to be unlocked and paid for", () => {
    const sow = (cropId: string, credits: number) => applyHydroponicsAction(createInitialState(), credits, { action: "replantAll", propertyId: "p1", plotIds: ["p1_0", "p1_1"], cropId }, NOW);
    expect(sow(CROPS[CROPS.length - 1].id, 1_000_000).ok).toBe(false);
    expect(sow(FERN, 0).ok).toBe(false);
  });

  test("counts beds the server could not do", () => {
    const full = { ...planted, inventory: { [`${FERN}:1`]: 485 } };
    const after = run(full, { action: "harvestAll", propertyId: "p1" }, later);
    expect(leftUndone(after, [pick(0), pick(1), pick(2)])).toBe(2);
  });
});

describe("the first planting ever", () => {
  test("grows in a minute and survives the save checker", () => {
    const state = run(createInitialState(), plant(0));
    expect(findPlot(state, "p1_0")?.growthMs).toBe(FIRST_PLANTING_MS);
    expect(findPlot(sanitizeState(state, NOW), "p1_0")?.growthMs).toBe(FIRST_PLANTING_MS);
  });

  test("happens once: not for a second bed, and never again after a harvest", () => {
    const first = run(createInitialState(), plant(0));
    const second = run(first, plant(1));
    expect(findPlot(second, "p1_1")?.growthMs).toBeGreaterThan(FIRST_PLANTING_MS);
    const emptied = run(first, pick(0), NOW + FIRST_PLANTING_MS);
    expect(emptied.properties[0].plots.every((p) => p.cropId === null)).toBe(true);
    expect(isFirstPlanting(emptied)).toBe(false);
    expect(findPlot(run(emptied, plant(0)), "p1_0")?.growthMs).toBeGreaterThan(FIRST_PLANTING_MS);
  });

  test("is shown the same way before the server answers", () => {
    const view = predict({ state: createInitialState(), credits: 300 }, plant(0) as never, NOW);
    expect(findPlot(view.state, "p1_0")?.growthMs).toBe(FIRST_PLANTING_MS);
  });
});
