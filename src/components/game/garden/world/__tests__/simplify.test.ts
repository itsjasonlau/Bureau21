import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ball, block, merge } from "../geo";
import { buildFarDome } from "../far-dome";
import { GREEN_KINDS } from "../greenery";
import { simplify, triangles } from "../simplify";

describe("simplify", () => {
  it("cuts triangles and keeps the size and every attribute", () => {
    const full = merge([ball(1, { color: "#ff0000", glow: 0.5 }, 4), block(3, 1, 3, 0.1, { color: "#00ff00" })]);
    const small = simplify(full, 0.5);
    expect(triangles(small)).toBeLessThan(triangles(full) / 4);
    expect(Object.keys(small.attributes).sort()).toEqual(Object.keys(full.attributes).sort());
    const size = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!.getSize(new THREE.Vector3()); };
    expect(size(small).distanceTo(size(full))).toBeLessThan(0.5);
  });
  it("leaves no broken numbers and no triangle without area", () => {
    const small = simplify(ball(1, { color: "#ffffff" }, 3), 0.4);
    for (const a of Object.values(small.attributes)) expect([...a.array].every(Number.isFinite)).toBe(true);
    const at = (i: number) => new THREE.Vector3().fromBufferAttribute(small.attributes.position, i);
    const index = [...small.index!.array];
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [at(index[i]), at(index[i + 1]), at(index[i + 2])];
      expect(a.distanceTo(b) * b.distanceTo(c) * a.distanceTo(c)).toBeGreaterThan(0);
    }
  });
});

describe("far planting", () => {
  it("keeps something of every plant, so a far lawn is not bare", () => {
    const plain = new THREE.Color(1, 1, 1);
    for (const kind of GREEN_KINDS) {
      const work = buildFarDome([], block(1, 1, 1, 0.1, { color: "#00ff00" }), [{ kind, x: 0, z: 0, turn: 0, scale: 1, shade: 0 }], { ground: plain, leaves: plain, petals: plain });
      let step = work.next();
      while (!step.done) step = work.next();
      const geo = step.value;
      expect([...geo.attributes.position.array].every(Number.isFinite)).toBe(true);
      const bare = simplify(block(1, 1, 1, 0.1, { color: "#00ff00" }), 0.9);
      expect(triangles(geo), kind).toBeGreaterThan(triangles(bare) + 4);
    }
  });
});
