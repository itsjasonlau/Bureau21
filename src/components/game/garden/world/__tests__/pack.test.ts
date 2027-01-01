import { describe, expect, it } from "vitest";
import { ball } from "../geo";
import { pack, type Packed } from "../pack";

const geo = ball(1, { color: "#ffffff", glow: 0.5, sway: 0.2 }, 1);
const item = (over: Partial<Packed>): Packed => ({ geo, x: 0, y: 0, z: 0, turn: 0, wide: 1, tall: 1, tint: [1, 1, 1], glow: 1, ...over });

describe("pack", () => {
  it("joins copies, each at its own place, size, colour and glow", () => {
    const one = geo.attributes.position.count;
    const joined = pack([item({}), item({ x: 10, y: 2, wide: 2, tall: 3, tint: [0.5, 1, 1], glow: 2, turn: 1 })]);
    expect(joined.attributes.position.count).toBe(one * 2);
    expect(joined.index?.count).toBe((geo.index?.count ?? 0) * 2);
    expect(Math.min(...[...(joined.index?.array ?? [])].slice(geo.index?.count))).toBe(one);
    const { position, color, aGlowSway } = joined.attributes;
    expect(position.getY(one)).toBeCloseTo(geo.attributes.position.getY(0) * 3 + 2);
    expect(Math.hypot(position.getX(one) - 10, position.getZ(one))).toBeCloseTo(2 * Math.hypot(geo.attributes.position.getX(0), geo.attributes.position.getZ(0)));
    expect(color.getX(one)).toBeCloseTo(0.5);
    expect(aGlowSway.getX(one)).toBeCloseTo(1);
    expect(aGlowSway.getY(one)).toBeCloseTo(0.2);
  });
});
