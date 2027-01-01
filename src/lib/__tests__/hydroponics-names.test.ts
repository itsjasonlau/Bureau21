import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActivityLogEntries } from "@/components/game/hydroponics/activity-log";
import { MarketPanel } from "@/components/game/hydroponics/market-panel";
import { PlotGrid } from "@/components/game/hydroponics/plot-grid";
import { CROPS, EQUIPMENT, EVENTS, PROPERTIES, QUALITY_TIERS, STAFF_ROLES, TECH_TREE } from "@/lib/hydroponics/config";
import { cropDisplayName, displayLogMessage } from "@/lib/hydroponics/display";
import { createInitialState, inventoryKey } from "@/lib/hydroponics/engine";
import { applyHydroponicsAction, type HydroponicsAction } from "@/lib/hydroponics/server-actions";
import { sanitizeState } from "@/lib/hydroponics/server-sanitize";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";

const NOW = new Date("2026-06-01T00:00:00Z").getTime();
const HOUR = 60 * 60 * 1000;
const REAL_DRUGS = /marijuana|cannabis|mushroom|salvia|peyote|coca|poppy|ayahuasca|schwag|strain|black market|grow room/i;
const DASHES = /[\u2013\u2014]/;

/** The stored ids and their numbers, exactly as live saves rely on them. */
const STORED_CROPS = [
  ["marijuana", 20, 10, 10, 8, 0.15, "either", 1],
  ["magic_mushrooms", 60, 25, 8, 25, 0.25, "indoor", 2],
  ["salvia", 100, 40, 6, 55, 0.25, "outdoor", 4],
  ["peyote", 250, 90, 5, 180, 0.35, "outdoor", 6],
  ["coca", 500, 180, 12, 220, 0.35, "outdoor", 8],
  ["poppy", 800, 240, 10, 400, 0.5, "either", 10],
  ["ayahuasca", 2000, 360, 4, 1800, 0.7, "indoor", 12],
];

const LEGACY_CROP_NAMES = ["Marijuana", "Magic Mushrooms", "Salvia", "Peyote", "Coca Plant", "Poppy", "Ayahuasca"];

function expectClean(text: string) {
  expect(text).not.toMatch(REAL_DRUGS);
  expect(text).not.toMatch(DASHES);
}

/** A mid-game save that owns every property and holds one stack of each crop. */
function fullSave(): HydroponicsGameState {
  return sanitizeState(
    {
      properties: PROPERTIES.map((p) => ({
        id: p.id,
        plots: CROPS.map((c) => ({ cropId: c.id, plantedAt: NOW - 24 * HOUR, growthMs: HOUR, yieldAmount: 2, qualityTier: 1 })).slice(0, p.plotCount - 1),
      })),
      inventory: Object.fromEntries(CROPS.map((c) => [inventoryKey(c.id, 1), 5])),
      researchPoints: 500,
    },
    NOW
  );
}

describe("stored crop ids", () => {
  it("keeps every id and every number that live saves depend on", () => {
    expect(
      CROPS.map((c) => [c.id, c.seedCost, c.baseGrowthMinutes, c.baseYield, c.basePrice, c.volatility, c.prefers, c.unlockTier])
    ).toEqual(STORED_CROPS);
  });

  it("keeps the stock, plots and totals of an existing save through the sanitizer", () => {
    for (const [id] of STORED_CROPS as [string][]) {
      const saved = sanitizeState(
        {
          properties: [{ id: "p1", plots: [{ cropId: id, plantedAt: NOW - HOUR, growthMs: HOUR, yieldAmount: 3, qualityTier: 2 }] }],
          inventory: { [`${id}:1`]: 7 },
          totalCropsGrown: { [id]: 12 },
        },
        NOW
      );
      expect(saved.inventory).toEqual({ [`${id}:1`]: 7 });
      expect(saved.properties[0].plots[0]).toMatchObject({ cropId: id, yieldAmount: 3, qualityTier: 2 });
      expect(saved.totalCropsGrown).toEqual({ [id]: 12 });
    }
  });
});

describe("player-facing names", () => {
  it("names no real drug and uses no en or em dash in any config text", () => {
    const texts = [
      ...CROPS.map((c) => c.name),
      ...QUALITY_TIERS.map((q) => q.name),
      ...PROPERTIES.flatMap((p) => [p.name, p.flavor]),
      ...STAFF_ROLES.flatMap((r) => [r.label, r.description]),
      ...EVENTS.flatMap((e) => [e.name, e.description]),
      ...TECH_TREE.flatMap((t) => [t.name, t.branch, t.description]),
      ...EQUIPMENT.map((e) => e.name),
    ];
    texts.forEach(expectClean);
    expect(new Set(CROPS.map((c) => c.name)).size).toBe(CROPS.length);
  });

  it("does not fall back to the raw id for an unknown crop", () => {
    expect(cropDisplayName("marijuana")).toBe(CROPS[0].name);
    expect(cropDisplayName("some_old_id")).toBe("Unknown plant");
  });

  it("renders plots and market without an id or a real drug name", () => {
    const state = fullSave();
    const noop = () => undefined;
    for (const property of state.properties) {
      expectClean(
        renderToStaticMarkup(
          createElement(PlotGrid, {
            property, state, now: NOW, unlockedCrops: CROPS.map((c) => c.id),
            onPlant: noop, onHarvest: noop, onHarvestAll: noop, onReplantAll: noop,
          })
        )
      );
    }
    const market = renderToStaticMarkup(createElement(MarketPanel, { state, credits: 0, onSell: noop, onClose: noop }));
    expectClean(market);
    for (const crop of CROPS) expect(market).toContain(crop.name);
  });

  it("writes new log messages and errors without an id or a real drug name", () => {
    for (const crop of CROPS) {
      const state = fullSave();
      const property = state.properties[14];
      const emptyPlot = property.plots.find((p) => !p.cropId)!;
      const ripePlot = property.plots.find((p) => p.cropId === crop.id)!;
      const actions: HydroponicsAction[] = [
        { action: "plant", plotId: emptyPlot.id, cropId: crop.id },
        { action: "harvest", plotId: ripePlot.id },
        { action: "sell", cropId: crop.id, tier: 1, amount: 1 },
        { action: "sell", cropId: crop.id, tier: 1, amount: 99 },
        { action: "replantAll", propertyId: property.id },
      ];
      for (const action of actions) {
        const result = applyHydroponicsAction(state, 1_000_000_000, action, NOW);
        if (result.ok) result.state.eventLog.forEach((entry) => expectClean(entry.message));
        else expectClean(result.error);
      }
    }
  });
});

describe("old event log messages", () => {
  it("shows the new plant name for every old name and raw id", () => {
    LEGACY_CROP_NAMES.forEach((legacy, i) => {
      const { id, name } = CROPS[i];
      for (const old of [legacy, id, legacy.toUpperCase()]) {
        expect(displayLogMessage(`Sold 12× ${old} for 1,240 cr`)).toBe(`Sold 12× ${name} for 1,240 cr`);
      }
      expect(displayLogMessage(`Harvested 10× ${legacy} (Schwag)`)).toBe(`Harvested 10× ${name} (${QUALITY_TIERS[0].name})`);
    });
  });

  it("maps renamed properties and events", () => {
    for (const old of ["Basement Grow Room", "Converted Bunker", "Terraced Vineyard", "Private Island Plots", "Black Site Greenhouse"]) {
      const shown = displayLogMessage(`Planted 3× Poppy in ${old}`);
      expectClean(shown);
      expect(PROPERTIES.some((p) => shown.endsWith(` in ${p.name}`))).toBe(true);
    }
    expect(displayLogMessage("Wild Strain at Rooftop Garden")).toBe("Wild Bloom at Rooftop Garden");
    expect(displayLogMessage("Black Market Buyer at Rooftop Garden")).toBe("Rush Order Buyer at Rooftop Garden");
  });

  it("leaves current names and unrelated messages alone", () => {
    for (const message of ["Hired Ivy Strand as gardener", "Researched Hybrid Seeds", `Planted ${CROPS[4].name} in ${PROPERTIES[3].name}`]) {
      expect(displayLogMessage(message)).toBe(message);
    }
  });

  it("maps them in the rendered activity log while the saved text stays as it was", () => {
    const message = "Harvested 10× Magic Mushrooms (Schwag)";
    const raw = { ...createInitialState(), eventLog: [{ timestamp: NOW - HOUR, icon: "🌾", message, type: "harvest" }] };
    const saved = sanitizeState(raw, NOW);
    expect(saved.eventLog[0].message).toBe(message);
    const html = renderToStaticMarkup(createElement(ActivityLogEntries, { entries: saved.eventLog }));
    expectClean(html);
    expect(html).toContain(CROPS[1].name);
  });
});
