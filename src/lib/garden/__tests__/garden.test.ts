import { describe, expect, test } from "vitest";
import { CROPS, EQUIPMENT, PROPERTIES, TECH_TREE } from "@/lib/hydroponics/config";
import { createInitialState, processOfflineProgress, rollEvents } from "@/lib/hydroponics/engine";
import { applyHydroponicsAction } from "@/lib/hydroponics/server-actions";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import { formatWait, growthProgress, nextStageChange, stageOf, withinStage } from "../growth";
import { JOURNAL, foundEntries, newlyFound } from "../journal";
import { BED_SIZE, BRIDGE_LENGTH, DOMES, MARKET_PAD, PAD_RADIUS, domeFor, gardenBounds, nextDome } from "../layout";
import { domeRoute, routeLength, standFor, walkRoute, walkSpeed } from "../path";
import { findPlot, harvestProblem, plantProblem, predict, predictAll, type GardenView } from "../predict";
import { RESTING_EQUIPMENT, RESTING_RESEARCH } from "@/lib/hydroponics/not-for-sale";

const NOW = 1_800_000_000_000;
const FERN = CROPS[0].id;

function fresh(): HydroponicsGameState {
  return { ...createInitialState(), seasonEpoch: NOW, lastOnline: NOW, marketLastTick: NOW };
}
const view = (credits = 1000, state = fresh()): GardenView => ({ state, credits });

describe("layout", () => {
  test("every property has a dome with a bed for each of its plots", () => {
    expect(DOMES).toHaveLength(PROPERTIES.length);
    for (const def of PROPERTIES) {
      expect(domeFor(def.id).beds.map((b) => b.plotId)).toEqual(Array.from({ length: def.plotCount }, (_, i) => `${def.id}_${i}`));
    }
  });

  test("domes never touch each other or the market pad", () => {
    for (const a of DOMES) {
      expect(Math.hypot(a.x - MARKET_PAD.x, a.z - MARKET_PAD.z)).toBeGreaterThan(a.radius + PAD_RADIUS);
      for (const b of DOMES) {
        if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius + BRIDGE_LENGTH - 0.1);
      }
    }
  });

  test("each dome is one bridge away from a lower tier", () => {
    for (const d of DOMES.slice(1)) {
      const parent = domeFor(d.parentId ?? "");
      expect(parent.tier).toBeLessThan(d.tier);
      expect(Math.hypot(d.x - parent.x, d.z - parent.z)).toBeCloseTo(d.radius + parent.radius + BRIDGE_LENGTH, 1);
    }
  });

  test("the next dome is the lowest tier not owned, and none once all are owned", () => {
    expect(nextDome(["p1"])?.propertyId).toBe("p2");
    expect(nextDome(PROPERTIES.map((p) => p.id))).toBeNull();
  });

  test("camera bounds contain the domes shown", () => {
    const b = gardenBounds(DOMES);
    for (const d of DOMES) expect(d.x - d.radius >= b.minX && d.z + d.radius <= b.maxZ).toBe(true);
  });
});

describe("walking", () => {
  test("no route ever crosses a bed", () => {
    const half = BED_SIZE / 2 - 0.05;
    const beds = DOMES.flatMap((d) => d.beds);
    const starts = ["p1_0", "p5_4", "p9_7"];
    for (const from of starts.map(standFor)) {
      for (const target of beds) {
        const route = walkRoute(from, standFor(target.plotId));
        let prev: { x: number; z: number } = from;
        for (const point of route) {
          const steps = Math.ceil(Math.hypot(point.x - prev.x, point.z - prev.z) / 0.2);
          for (let i = 0; i <= steps; i++) {
            const x = prev.x + ((point.x - prev.x) * i) / Math.max(1, steps);
            const z = prev.z + ((point.z - prev.z) * i) / Math.max(1, steps);
            const hit = beds.find((b) => Math.abs(b.x - x) < half && Math.abs(b.z - z) < half);
            if (hit) throw new Error(`walk to ${target.plotId} crosses ${hit.plotId}`);
          }
          prev = point;
        }
      }
    }
  });

  test("a route ends where the pilot should stand", () => {
    const to = standFor("p7_3");
    expect(walkRoute(standFor("p1_1"), to).at(-1)).toMatchObject({ x: to.x, z: to.z });
  });

  test("routes between domes pass only through connected domes", () => {
    const route = domeRoute("p9", "p1");
    expect(route[0]).toBe("p9");
    expect(route.at(-1)).toBe("p1");
    route.slice(0, -1).forEach((id, i) => {
      expect([domeFor(id).parentId, domeFor(route[i + 1]).parentId]).toContain(domeFor(id).parentId === route[i + 1] ? route[i + 1] : id);
    });
  });

  test("the longest walk takes no more than 2.2 seconds", () => {
    const from = standFor("p1_0");
    const length = routeLength(from, walkRoute(from, standFor("p15_29")));
    expect(length / walkSpeed(length)).toBeLessThanOrEqual(2.2001);
  });
});

describe("growth", () => {
  const plot = { ...fresh().properties[0].plots[0], cropId: FERN, plantedAt: NOW, growthMs: 100_000 };

  test("moves through four stages and stops at ripe", () => {
    expect([0, 0.27, 0.28, 0.64, 0.99, 1].map(stageOf)).toEqual([0, 0, 1, 2, 2, 3]);
    expect(growthProgress(plot, NOW + 500_000)).toBe(1);
    expect(withinStage(0.14)).toBeCloseTo(0.5);
  });

  test("names the next moment the scene must change", () => {
    const state = fresh();
    const planted = { ...state, properties: [{ ...state.properties[0], plots: [plot] }] };
    expect(nextStageChange(planted, NOW)).toBe(NOW + 28_000);
    expect(nextStageChange(planted, NOW + 100_000)).toBeNull();
  });

  test("waits read naturally", () => {
    expect([9_000, 60_000, 83_000, 720_000, 3_600_000, 5_400_000].map(formatWait))
      .toEqual(["9 s", "1 min", "1 min 23 s", "12 min", "1 h", "1 h 30 min"]);
  });
});

describe("showing actions before the server answers", () => {
  const plant = { action: "plant", plotId: "p1_0", cropId: FERN } as const;

  test("a predicted planting matches what the server will do, apart from the quality roll", () => {
    const guess = predict(view(), plant, NOW);
    const real = applyHydroponicsAction(fresh(), 1000, plant, NOW);
    if (!real.ok) throw new Error(real.error);
    const [a, b] = [findPlot(guess.state, "p1_0"), findPlot(real.state, "p1_0")];
    expect({ ...a, qualityTier: 0 }).toEqual({ ...b, qualityTier: 0 });
    expect(a?.qualityTier).toBeNull();
    expect(guess.credits).toBe(1000 + real.creditsDelta);
  });

  test("dropping a refused action undoes it and keeps the others", () => {
    const base = view();
    const pending = [
      { id: 1, at: NOW, action: plant },
      { id: 2, at: NOW, action: { ...plant, plotId: "p1_1" } },
    ];
    const both = predictAll(base, pending);
    const after = predictAll(base, pending.filter((p) => p.id !== 1));
    expect(findPlot(both.state, "p1_0")?.cropId).toBe(FERN);
    expect(findPlot(after.state, "p1_0")?.cropId).toBeNull();
    expect(findPlot(after.state, "p1_1")?.cropId).toBe(FERN);
    expect(base).toEqual({ ...view(), state: base.state });
  });

  test("a predicted harvest and sale match the server", () => {
    const planted = applyHydroponicsAction(fresh(), 1000, plant, NOW);
    if (!planted.ok) throw new Error(planted.error);
    const ripeAt = NOW + 3_600_000;
    const pick = { action: "harvest", plotId: "p1_0" } as const;
    const real = applyHydroponicsAction(planted.state, 980, pick, ripeAt);
    if (!real.ok) throw new Error(real.error);
    const guess = predict({ state: planted.state, credits: 980 }, pick, ripeAt);
    expect(guess.state.inventory).toEqual(real.state.inventory);
    expect(guess.state.researchPoints).toBe(real.state.researchPoints);
    const [key, amount] = Object.entries(real.state.inventory)[0];
    const sale = { action: "sell", cropId: FERN, tier: Number(key.split(":")[1]), amount } as const;
    const sold = applyHydroponicsAction(real.state, 980, sale, ripeAt);
    if (!sold.ok) throw new Error(sold.error);
    expect(predict(guess, sale, ripeAt).credits).toBe(980 + sold.creditsDelta);
  });

  test("impossible actions change nothing and say why", () => {
    const poor = view(3);
    expect(predict(poor, plant, NOW)).toBe(poor);
    expect(plantProblem(poor, "p1_0", FERN)).toContain("You have 3");
    expect(plantProblem(view(), "p1_0", CROPS[6].id)).toContain("bigger garden");
    expect(plantProblem(view(), "p9_0", FERN)).toContain("not part of your garden");
    expect(harvestProblem(view(), "p1_0", NOW)).toContain("not ready");
    expect(harvestProblem({ ...view(), state: { ...fresh(), inventory: { [`${FERN}:1`]: 500 }, properties: predict(view(), plant, NOW).state.properties } }, "p1_0", NOW + 1e9)).toContain("full");
  });
});

describe("field journal", () => {
  test("starts blank and opens the first page with the first seed", () => {
    const before = fresh();
    expect(foundEntries(before)).toEqual([]);
    const after = predict(view(), { action: "plant", plotId: "p1_0", cropId: FERN }, NOW).state;
    expect(newlyFound(before, after).map((e) => e.id)).toEqual(["thirsty-seeds"]);
  });

  test("the breeding page opens only after a harvest better than Standard", () => {
    const page = JOURNAL.find((e) => e.id === "corn-was-grass");
    expect(page?.isFound({ ...fresh(), totalHarvests: 4, researchPoints: 4 })).toBe(false);
    expect(page?.isFound({ ...fresh(), totalHarvests: 4, researchPoints: 0, techUnlocked: ["agro1"] })).toBe(true);
  });

  test("every page can be found, has a source, and hides the internal crop keys", () => {
    const all: HydroponicsGameState = {
      ...fresh(), totalHarvests: 1, researchPoints: 99, techUnlocked: TECH_TREE.map((t) => t.id),
      totalCropsGrown: Object.fromEntries(CROPS.map((c) => [c.id, 1])),
      properties: DOMES.map((d) => ({
        id: d.propertyId, equipment: Object.fromEntries(EQUIPMENT.map((e) => [e.id, 1])),
        plots: [{ ...fresh().properties[0].plots[0], plotType: "outdoor" as const }],
      })),
    };
    expect(foundEntries(all)).toHaveLength(JOURNAL.length);
    for (const { isFound: _isFound, ...text } of JOURNAL) {
      expect(text.source.url).toMatch(/^https:\/\//);
      const words = JSON.stringify(text).toLowerCase();
      for (const crop of CROPS) expect(words).not.toContain(crop.id.replace("_", " "));
      expect(words).not.toMatch(/[\u2013\u2014]/);
    }
  });
});

describe("purchases marked as having no effect", () => {
  test("random events are still switched off, which is why guards and cameras rest", () => {
    const state = fresh();
    expect(rollEvents(state.properties[0], PROPERTIES[0], 0, 0, 0, () => 0)).toEqual([]);
    expect([...RESTING_RESEARCH].every((id) => TECH_TREE.some((t) => t.id === id))).toBe(true);
  });

  test("resting equipment changes nothing about time away", () => {
    const base = fresh();
    const staff = [{ id: "a", name: "A", role: "botanist" as const, skillLevel: 2, wagePerHour: 40, assignedPropertyId: "p1" }];
    const run = (equipment: Record<string, number>) => {
      const state = { ...base, staff, properties: [{ ...base.properties[0], equipment }] };
      return processOfflineProgress(state, 5000, NOW + 7_200_000).report;
    };
    expect(run(Object.fromEntries([...RESTING_EQUIPMENT].map((id) => [id, 3])))).toEqual(run({}));
  });
});
