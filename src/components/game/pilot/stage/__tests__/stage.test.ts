import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { frameFor } from "../framing";
import { coveredTriangles } from "../under-armour";

describe("frameFor", () => {
  const visibleHeight = ({ lens, distance }: ReturnType<typeof frameFor>) => 2 * distance * Math.tan((lens * Math.PI) / 360);

  it("fits the whole pilot in a wide, a tall and a square picture", () => {
    for (const [width, height] of [[440, 300], [200, 420], [300, 300]]) {
      const shown = visibleHeight(frameFor(width, height));
      expect(shown).toBeGreaterThanOrEqual(2.03);
      expect(shown * (width / height)).toBeGreaterThanOrEqual(1.15);
    }
  });

  it("survives a picture with no height yet", () => {
    expect(Number.isFinite(frameFor(300, 0).distance)).toBe(true);
  });
});

/** One triangle on each bone. */
function pilotWith(boneNames: string[]): THREE.SkinnedMesh {
  const corners = boneNames.length * 3;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(corners * 3).fill(0.1), 3));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint16Array(boneNames.flatMap((_, b) => [0, 1, 2].flatMap(() => [b, 0, 0, 0]))), 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(new Float32Array(boneNames.flatMap(() => [0, 1, 2].flatMap(() => [1, 0, 0, 0]))), 4));
  geometry.setIndex([...Array(corners).keys()]);
  const bones = boneNames.map((name) => Object.assign(new THREE.Bone(), { name }));
  const mesh = new THREE.SkinnedMesh(geometry);
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  return mesh;
}

describe("coveredTriangles", () => {
  const mesh = pilotWith(["head", "chest", "hips"]);
  const bonesLeft = (cover: { chest: boolean; hips: boolean }, isLight = false) =>
    [...coveredTriangles(mesh, cover, isLight).array].filter((_, i) => i % 3 === 0).map((corner) => corner / 3);

  it("keeps everything when nothing is worn", () => {
    expect(bonesLeft({ chest: false, hips: false })).toEqual([0, 1, 2]);
  });

  it("leaves out only what the armour covers", () => {
    expect(bonesLeft({ chest: true, hips: false })).toEqual([0, 2]);
    expect(bonesLeft({ chest: true, hips: true })).toEqual([0]);
  });

  it("keeps the lit heart on the front of the chest", () => {
    expect(bonesLeft({ chest: true, hips: false }, true)).toEqual([0, 1, 2]);
  });
});
