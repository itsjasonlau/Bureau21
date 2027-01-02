/** What a bed looks like at a given moment. */
import type { HydroponicsGameState, PlotState } from "@/lib/hydroponics/types";

/** 0 sprout, 1 young, 2 grown, 3 ripe. */
export type GrowthStage = 0 | 1 | 2 | 3;
export const STAGE_COUNT = 4;
const STAGE_STARTS = [0, 0.28, 0.64, 1] as const;
const STAGE_NAMES = ["Sprout", "Young plant", "Nearly grown", "Ready to pick"] as const;

export function growthProgress(plot: PlotState, now: number): number {
  if (!plot.cropId || !plot.plantedAt || plot.growthMs <= 0) return 0;
  return Math.min(1, Math.max(0, (now - plot.plantedAt) / plot.growthMs));
}

export function stageOf(progress: number): GrowthStage {
  if (progress >= STAGE_STARTS[3]) return 3;
  if (progress >= STAGE_STARTS[2]) return 2;
  return progress >= STAGE_STARTS[1] ? 1 : 0;
}

export function stageName(progress: number): string {
  return STAGE_NAMES[stageOf(progress)];
}

/** How far through its current stage the plant is, 0 to 1. Lets a model swell before it changes. */
export function withinStage(progress: number): number {
  const stage = stageOf(progress);
  if (stage === 3) return 1;
  const start = STAGE_STARTS[stage];
  return (progress - start) / (STAGE_STARTS[stage + 1] - start);
}

export function isRipe(plot: PlotState, now: number): boolean {
  return plot.cropId !== null && growthProgress(plot, now) >= 1;
}

export function msLeft(plot: PlotState, now: number): number {
  if (!plot.cropId || !plot.plantedAt) return 0;
  return Math.max(0, plot.plantedAt + plot.growthMs - now);
}

/** When the next stage change happens anywhere, so the scene knows when it must redraw. */
export function nextStageChange(state: HydroponicsGameState, now: number): number | null {
  const times = state.properties.flatMap((p) => p.plots).flatMap((plot) => {
    if (!plot.cropId || !plot.plantedAt) return [];
    const { plantedAt, growthMs } = plot;
    return STAGE_STARTS.slice(1).map((s) => plantedAt + s * growthMs).filter((t) => t > now);
  });
  return times.length > 0 ? Math.min(...times) : null;
}

export function formatWait(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
  if (minutes >= 10) return `${minutes} min`;
  if (minutes > 0) return seconds > 0 ? `${minutes} min ${seconds} s` : `${minutes} min`;
  return `${seconds} s`;
}
