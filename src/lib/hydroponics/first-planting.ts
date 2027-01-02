/**
 * The first seed a player ever plants grows in about a minute, so they can
 * stay and watch it. Needs no flag in the save: a bed can only be emptied by
 * harvesting, and every harvest raises `totalHarvests` for good, so "nothing
 * harvested and nothing growing" is true for exactly one planting per player.
 */
import type { HydroponicsGameState, PlotState } from "./types";

/** Also the shortest growth the save checker accepts. */
export const FIRST_PLANTING_MS = 60_000;

export function isFirstPlanting(before: HydroponicsGameState): boolean {
  return before.totalHarvests === 0 && before.properties.every((p) => p.plots.every((plot) => plot.cropId === null));
}

/** `before` is the state without this planting. */
export function withFirstPlantingSpeed(planted: PlotState, before: HydroponicsGameState): PlotState {
  return isFirstPlanting(before) ? { ...planted, growthMs: Math.min(planted.growthMs, FIRST_PLANTING_MS) } : planted;
}
