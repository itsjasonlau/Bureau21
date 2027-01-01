/**
 * Shows an action at once, before the server has answered. The screen is always
 * `confirmed state + actions still on their way`, so when the server refuses
 * one, dropping it from the list undoes it and nothing else.
 */
import { CROPS, PROPERTIES } from "@/lib/hydroponics/config";
import { buyProperty, calcGrowthMs, calcYield, getCurrentSeason, getEquipmentEffect, getInventoryCap, getSellPrice, getTechEffect, harvestPlot, inventoryKey, inventoryTotal } from "@/lib/hydroponics/engine";
import { PLOT_TYPE_MODS } from "@/lib/hydroponics/config";
import { FIRST_PLANTING_MS, isFirstPlanting } from "@/lib/hydroponics/first-planting";
import type { HydroponicsAction } from "@/lib/hydroponics/server-actions";
import type { HydroponicsGameState, PlotState } from "@/lib/hydroponics/types";

export interface GardenView { state: HydroponicsGameState; credits: number }

export interface PendingAction { id: number; action: HydroponicsAction; at: number }

export function findPlot(state: HydroponicsGameState, plotId: string): PlotState | undefined {
  return state.properties.flatMap((p) => p.plots).find((p) => p.id === plotId);
}

export function topTier(state: HydroponicsGameState): number {
  const owned = new Set(state.properties.map((p) => p.id));
  return PROPERTIES.reduce((max, d) => (owned.has(d.id) ? Math.max(max, d.tier) : max), 0);
}

export function seedCost(cropId: string, plotType: PlotState["plotType"]): number {
  const crop = CROPS.find((c) => c.id === cropId);
  return crop ? Math.round(crop.seedCost * PLOT_TYPE_MODS[plotType].seedCostMult) : 0;
}

/** What planting this seed here would give, by the same sums the server uses. */
export function plantingForecast(state: HydroponicsGameState, plot: PlotState, cropId: string, now: number) {
  const crop = CROPS.find((c) => c.id === cropId);
  const property = PROPERTIES.find((p) => p.id === plot.propertyId);
  if (!crop || !property) return null;
  const equipment = state.properties.find((p) => p.id === plot.propertyId)?.equipment ?? {};
  const season = getCurrentSeason(state.seasonEpoch, now);
  const tech = (key: string) => getTechEffect(state.techUnlocked, key);
  const growthMs = calcGrowthMs(crop, plot.plotType, property, season, tech("growthReduction"), getEquipmentEffect("irrigation", equipment.irrigation ?? 0));
  return {
    seedCost: seedCost(cropId, plot.plotType),
    growthMs: isFirstPlanting(state) ? Math.min(growthMs, FIRST_PLANTING_MS) : growthMs,
    yieldAmount: calcYield(crop, plot.plotType, property, season, tech("yieldBonus"), tech("flatYieldBonus"), getEquipmentEffect("soil", equipment.soil ?? 0)),
  };
}

function withPlot(state: HydroponicsGameState, plot: PlotState): HydroponicsGameState {
  return {
    ...state,
    properties: state.properties.map((p) =>
      p.id === plot.propertyId ? { ...p, plots: p.plots.map((q) => (q.id === plot.id ? plot : q)) } : p),
  };
}

/** `qualityTier` stays null until the server has rolled it. */
function predictPlant(view: GardenView, plotId: string, cropId: string, at: number): GardenView {
  const plot = findPlot(view.state, plotId);
  const forecast = plot && !plot.cropId ? plantingForecast(view.state, plot, cropId, at) : null;
  if (!plot || !forecast || view.credits < forecast.seedCost) return view;
  const planted: PlotState = {
    ...plot, cropId, plantedAt: at, growthMs: forecast.growthMs, yieldAmount: forecast.yieldAmount,
    qualityTier: null, harvested: false,
  };
  return { state: withPlot(view.state, planted), credits: view.credits - forecast.seedCost };
}

function predictHarvest(view: GardenView, plotId: string, at: number): GardenView {
  const { state } = view;
  const plot = findPlot(state, plotId);
  const result = plot ? harvestPlot(plot, state, at) : null;
  if (!plot || !result) return view;
  if (inventoryTotal(state.inventory) + result.amount > getInventoryCap(state.techUnlocked)) return view;
  const key = inventoryKey(result.cropId, result.qualityTier);
  const emptied = withPlot(state, { ...plot, harvested: true, cropId: null, plantedAt: null });
  return {
    ...view,
    state: {
      ...emptied,
      inventory: { ...state.inventory, [key]: (state.inventory[key] ?? 0) + result.amount },
      researchPoints: state.researchPoints + result.rp,
      totalHarvests: state.totalHarvests + 1,
    },
  };
}

function predictSale(view: GardenView, cropId: string, tier: number, amount: number): GardenView {
  const { state } = view;
  const key = inventoryKey(cropId, tier);
  const have = state.inventory[key] ?? 0;
  if (have < amount) return view;
  const total = getSellPrice(cropId, tier, state.marketPrices, state.activeEvents) * amount;
  return { credits: view.credits + total, state: { ...state, inventory: { ...state.inventory, [key]: have - amount } } };
}

function predictPurchase(view: GardenView, propertyId: string): GardenView {
  const bought = buyProperty(propertyId, view.state);
  if (!bought || bought.cost > view.credits) return view;
  return { state: bought.state, credits: view.credits - bought.cost };
}

/** Returns the view unchanged for anything that should wait for the server. */
export function predict(view: GardenView, action: HydroponicsAction, at: number): GardenView {
  switch (action.action) {
    case "plant": return predictPlant(view, action.plotId, action.cropId, at);
    case "harvest": return predictHarvest(view, action.plotId, at);
    case "sell": return predictSale(view, action.cropId, action.tier, action.amount);
    case "buyProperty": return predictPurchase(view, action.propertyId);
    default: return view;
  }
}

export function predictAll(confirmed: GardenView, pending: readonly PendingAction[]): GardenView {
  return pending.reduce((view, p) => predict(view, p.action, p.at), confirmed);
}

/** Why a tap cannot work, when the browser already knows. The server still has the last word. */
export function plantProblem(view: GardenView, plotId: string, cropId: string): string | null {
  const plot = findPlot(view.state, plotId);
  const crop = CROPS.find((c) => c.id === cropId);
  if (!plot || !crop) return "That bed is not part of your garden yet.";
  if (plot.cropId) return "Something is already growing there.";
  if (crop.unlockTier > topTier(view.state)) return `${crop.name} needs a bigger garden first.`;
  const cost = seedCost(cropId, plot.plotType);
  return view.credits < cost ? `${crop.name} seeds cost ${cost.toLocaleString("en-US")} credits. You have ${view.credits.toLocaleString("en-US")}.` : null;
}

export function harvestProblem(view: GardenView, plotId: string, now: number): string | null {
  const plot = findPlot(view.state, plotId);
  const result = plot ? harvestPlot(plot, view.state, now) : null;
  if (!result) return "That plant is not ready yet.";
  const room = getInventoryCap(view.state.techUnlocked) - inventoryTotal(view.state.inventory);
  return result.amount > room ? "The store is full. Sell something at the market shuttle first." : null;
}
