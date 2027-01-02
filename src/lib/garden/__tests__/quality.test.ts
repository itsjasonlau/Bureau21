import { describe, expect, it } from "vitest";
import { QUALITY, nextQuality, startingQuality } from "../quality";

const run = (ms: number, jitter = 8) => Array.from({ length: 45 }, (_, i) => ms + (i % 3 - 1) * jitter);

describe("picture quality", () => {
  it("stays as it is while frames are quick", () => {
    expect(nextQuality(0, run(16))).toBe(0);
    expect(nextQuality(2, run(20))).toBe(2);
  });
  it("steps down when frames are slow, twice when they are very slow", () => {
    expect(nextQuality(0, run(28))).toBe(1);
    expect(nextQuality(0, run(55))).toBe(2);
  });
  it("leaves a phone alone that is held at an even 30 frames a second", () => {
    expect(nextQuality(0, run(33.3, 0.5))).toBe(0);
  });
  it("stops at the lowest level", () => {
    expect(nextQuality(QUALITY.length - 1, run(90))).toBe(QUALITY.length - 1);
  });
  it("never lets a lower level ask for more than the one above it", () => {
    QUALITY.slice(1).forEach((q, i) => {
      const above = QUALITY[i];
      expect(q.ratio).toBeLessThan(above.ratio);
      expect(q.every).toBeGreaterThanOrEqual(above.every);
      expect(Number(q.air)).toBeLessThanOrEqual(Number(above.air));
    });
  });
  it("reads the level of the last visit, and ignores anything odd", () => {
    expect(startingQuality("2")).toBe(2);
    for (const odd of [null, "", "x", "-1", "9", "1.5"]) expect(startingQuality(odd)).toBe(0);
  });
});
