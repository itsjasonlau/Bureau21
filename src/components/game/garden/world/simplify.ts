/** Makes a model with far fewer triangles for things seen from a distance: corners in the same small cube become one. */
import * as THREE from "three";

const AXES = 3;
const SIDES = 6;
/** Cubes are numbered from this far below zero, and this many fit along one side. */
const OFFSET = 1024;
const SPAN = 2048;

/** Which of the six directions a corner faces most. Keeps tops and sides apart, so edges and colours stay crisp. */
function facing(x: number, y: number, z: number): number {
  const [ax, ay, az] = [Math.abs(x), Math.abs(y), Math.abs(z)];
  if (ax >= ay && ax >= az) return x < 0 ? AXES : 0;
  if (ay >= az) return y < 0 ? 1 + AXES : 1;
  return z < 0 ? 2 + AXES : 2;
}

/** Numbers each value the first time it is seen. */
function numbering(): { of: (key: number) => number; size: () => number } {
  const seen = new Map<number, number>();
  return {
    of: (key) => {
      const known = seen.get(key);
      if (known !== undefined) return known;
      seen.set(key, seen.size);
      return seen.size - 1;
    },
    size: () => seen.size,
  };
}

/** Adds up `values` by group and divides by the size of each group. */
function average(values: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, group: Uint32Array, groups: number): Float32Array {
  const size = values.itemSize;
  const source = values.array;
  const out = new Float32Array(groups * size);
  const counts = new Uint32Array(groups);
  for (let i = 0; i < group.length; i++) {
    counts[group[i]]++;
    for (let k = 0; k < size; k++) out[group[i] * size + k] += source[i * size + k];
  }
  return out.map((sum, i) => sum / counts[Math.floor(i / size)]);
}

/** Every attribute is averaged. The position is shared by the whole cube, so no gaps open up. */
export function simplify(source: THREE.BufferGeometry, cell: number): THREE.BufferGeometry {
  const { position, normal } = source.attributes;
  const [p, n] = [position.array, normal.array];
  const [cubes, corners] = [numbering(), numbering()];
  const cubeOf = new Uint32Array(position.count);
  const cornerOf = new Uint32Array(position.count);
  const at = (v: number) => Math.round(v / cell) + OFFSET;
  for (let i = 0; i < position.count; i++) {
    const cube = cubes.of((at(p[i * 3]) * SPAN + at(p[i * 3 + 1])) * SPAN + at(p[i * 3 + 2]));
    cubeOf[i] = cube;
    cornerOf[i] = corners.of(cube * SIDES + facing(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]));
  }

  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) {
    out.setAttribute(name, new THREE.BufferAttribute(average(attribute, cornerOf, corners.size()), attribute.itemSize));
  }
  const middles = average(position, cubeOf, cubes.size());
  for (let i = 0; i < position.count; i++) out.attributes.position.setXYZ(cornerOf[i], middles[cubeOf[i] * 3], middles[cubeOf[i] * 3 + 1], middles[cubeOf[i] * 3 + 2]);
  out.normalizeNormals();

  const index: number[] = [];
  const total = source.index?.count ?? position.count;
  for (let i = 0; i < total; i += 3) {
    const [a, b, c] = source.index ? [source.index.getX(i), source.index.getX(i + 1), source.index.getX(i + 2)] : [i, i + 1, i + 2];
    if (cubeOf[a] !== cubeOf[b] && cubeOf[b] !== cubeOf[c] && cubeOf[a] !== cubeOf[c]) index.push(cornerOf[a], cornerOf[b], cornerOf[c]);
  }
  out.setIndex(index);
  return out;
}

export const triangles = (geo: THREE.BufferGeometry): number => (geo.index?.count ?? geo.attributes.position.count) / 3;
