export type Random = () => number;

function hash(text: string): number {
  return [...text].reduce((h, char) => Math.imul(h ^ char.codePointAt(0)!, 0x01000193), 0x811c9dc5) >>> 0;
}

/** Repeatable numbers from 0 up to 1 for a seed (FNV-1a into mulberry32). */
export function seededRandom(seed: string): Random {
  let state = hash(seed);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
