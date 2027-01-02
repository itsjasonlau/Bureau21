/** Picture quality. A slow device steps down until the garden moves smoothly, and stays there for the visit. */

export interface Quality {
  /** Most pixels drawn per screen pixel. */
  ratio: number;
  /** Far domes become one simple model each, and far plants get fewer triangles. */
  simpleFar: boolean;
  /** Plants get fewer triangles when the camera is further away than this. */
  simplePlantsFrom: number;
  /** How many domes, counted from the middle of the picture, get their full look. The rest use the light model. */
  fullDomes: number;
  /** Mist, light shafts, moths, drifting petals and sprinkler mist. */
  air: boolean;
  /** Plants and shadows are worked out again once in this many frames. */
  every: number;
  /** Close domes lose their grass and the small plants round each crop. */
  sparse: boolean;
}

export const QUALITY: readonly Quality[] = [
  { ratio: 2, simpleFar: false, simplePlantsFrom: Infinity, fullDomes: Infinity, air: true, every: 1, sparse: false },
  { ratio: 1.3, simpleFar: true, simplePlantsFrom: 62, fullDomes: Infinity, air: true, every: 2, sparse: false },
  { ratio: 1, simpleFar: true, simplePlantsFrom: 50, fullDomes: 1, air: false, every: 3, sparse: false },
  { ratio: 0.8, simpleFar: true, simplePlantsFrom: 0, fullDomes: 0, air: false, every: 4, sparse: true },
];

const SLOW_MS = 24;
const VERY_SLOW_MS = 40;
/** Some phones show 30 frames a second on purpose to save power. Evenly spaced frames near 33 ms are fine. */
const STEADY_MS = 35;
const STEADY_SPREAD_MS = 3;

/** The level to use after a run of frames, given the milliseconds each one took. */
export function nextQuality(level: number, frames: readonly number[]): number {
  const sorted = [...frames].sort((a, b) => a - b);
  const at = (share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;
  const middle = at(0.5);
  if (middle <= SLOW_MS) return level;
  if (middle < STEADY_MS && at(0.9) - at(0.1) < STEADY_SPREAD_MS) return level;
  return Math.min(QUALITY.length - 1, level + (middle > VERY_SLOW_MS ? 2 : 1));
}

/** Reads the level kept from the last visit. Anything odd counts as the best level. */
export function startingQuality(kept: string | null): number {
  const level = Number(kept ?? 0);
  return Number.isInteger(level) && level >= 0 && level < QUALITY.length ? level : 0;
}
