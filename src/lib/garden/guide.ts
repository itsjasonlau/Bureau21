/** The one thing that should glow for a player who has never farmed before. */
import { inventoryTotal } from "@/lib/hydroponics/engine";
import { isFirstPlanting } from "@/lib/hydroponics/first-planting";
import type { HydroponicsGameState } from "@/lib/hydroponics/types";
import { isRipe } from "./growth";

export type GuideStep = "plant" | "watch" | "pick" | "sell";

export function guideStep(state: HydroponicsGameState, now: number): GuideStep | null {
  if (state.totalHarvests === 0) {
    if (isFirstPlanting(state)) return "plant";
    return state.properties.some((p) => p.plots.some((plot) => isRipe(plot, now))) ? "pick" : "watch";
  }
  return state.totalCreditsEarned === 0 && inventoryTotal(state.inventory) > 0 ? "sell" : null;
}

export const GUIDE_TEXT: Readonly<Record<GuideStep, string>> = {
  plant: "Tap the glowing bed",
  watch: "Your first plant grows in about a minute. Plant the other beds too",
  pick: "It is ready. Tap it",
  sell: "Tap the shuttle to sell your harvest",
};
