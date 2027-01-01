"use client";

import type { GardenStage } from "./world/stage";

export function DecorPreview({ stage }: { stage: GardenStage | null }) {
  return stage ? null : null;
}
