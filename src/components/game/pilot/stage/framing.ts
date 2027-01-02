/** Where the camera stands so a pilot fits a picture of any shape. */

/** Boots to the tallest halo or blade, with a little air. */
const TALL = 2.04;
const MIDDLE = 0.9;
/** Shoulders, elbows and a held weapon. */
const WIDE = 1.16;
const LENS = 26;

export interface Framing { lens: number; distance: number; middle: number }

export function frameFor(width: number, height: number): Framing {
  const aspect = width / Math.max(1, height);
  const shown = Math.max(TALL, WIDE / aspect);
  const distance = shown / 2 / Math.tan((LENS * Math.PI) / 360);
  // In a tall picture the extra room goes above the head, so the boots stay on the floor.
  return { lens: LENS, distance, middle: MIDDLE + ((shown - TALL) / 2) * 0.6 };
}
