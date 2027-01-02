/** Leaves out the triangles of a pilot's own gear that worn armour covers. */
import * as THREE from "three";

export interface Cover { chest: boolean; hips: boolean }

const CHEST = /^(chest|spine|clav|arm|neck)/;
const HIPS = /^(hips|cloth|thigh)/;
/** The heart sits at the front of the chest and stays; lamps on the back go with the back gear. */
const BEHIND = -0.03;

/** The bone that moves a corner most. */
function mainBone(mesh: THREE.SkinnedMesh, corner: number): number {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  let best = 0;
  for (let k = 1; k < 4; k++) if (skinWeight.getComponent(corner, k) > skinWeight.getComponent(corner, best)) best = k;
  return skinIndex.getComponent(corner, best);
}

export function coveredTriangles(mesh: THREE.SkinnedMesh, cover: Cover, isLight: boolean): THREE.BufferAttribute {
  const { geometry, skeleton } = mesh;
  const at = new THREE.Vector3();
  const isCovered = (corner: number): boolean => {
    const bone = mainBone(mesh, corner);
    const { name } = skeleton.bones[bone];
    if (HIPS.test(name)) return cover.hips;
    if (!CHEST.test(name) || !cover.chest) return false;
    if (!isLight || name !== "chest") return true;
    return at.fromBufferAttribute(geometry.attributes.position, corner).applyMatrix4(skeleton.boneInverses[bone]).z < BEHIND;
  };
  const index = geometry.index?.array ?? [];
  const kept: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]];
    if (!corners.every(isCovered)) kept.push(...corners);
  }
  return new THREE.BufferAttribute(index instanceof Uint32Array ? new Uint32Array(kept) : new Uint16Array(kept), 1);
}
