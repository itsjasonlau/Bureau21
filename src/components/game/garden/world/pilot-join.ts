/** The pilot's skin, suit and gear as one piece for slow devices. Colours are read from the pictures at every corner. */
import * as THREE from "three";

/** Pictures are shrunk to this before reading, which also smooths out fine detail. */
const SAMPLE_SIZE = 256;

type Sampler = (u: number, v: number) => THREE.Color;

function sampler(map: THREE.Texture | null): Sampler | null {
  const image = map?.image as CanvasImageSource | undefined;
  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const context = image && canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  const { data } = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  const spot = (t: number) => Math.min(SAMPLE_SIZE - 1, Math.floor((t - Math.floor(t)) * SAMPLE_SIZE));
  return (u, v) => {
    const i = (spot(v) * SAMPLE_SIZE + spot(u)) * 4;
    return new THREE.Color().setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, THREE.SRGBColorSpace);
  };
}

/** One part as plain numbers, moved into the bone space of `base`. */
function plainPart(part: THREE.SkinnedMesh, base: THREE.SkinnedMesh): THREE.BufferGeometry {
  const { position, normal, uv, color, skinIndex, skinWeight } = part.geometry.attributes;
  const material = part.material as THREE.MeshStandardMaterial;
  const [paint, shine] = [sampler(material.map), sampler(material.emissiveMap)];
  // Each part has its numbers packed in its own way. The bones are the same, so this is the difference between two of them.
  const move = base.skeleton.boneInverses[0].clone().invert().multiply(part.skeleton.boneInverses[0]);
  const turn = new THREE.Matrix3().getNormalMatrix(move);
  const out = { position: new Float32Array(position.count * 3), normal: new Float32Array(position.count * 3), color: new Float32Array(position.count * 3), aShine: new Float32Array(position.count * 3) };
  const bones = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(move).toArray(out.position, i * 3);
    v.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize().toArray(out.normal, i * 3);
    const [x, y] = uv ? [uv.getX(i), uv.getY(i)] : [0, 0];
    const tone = material.color.clone();
    if (paint) tone.multiply(paint(x, y));
    if (color && material.vertexColors) tone.multiply(new THREE.Color(color.getX(i), color.getY(i), color.getZ(i)));
    tone.toArray(out.color, i * 3);
    const glow = material.emissive.clone().multiplyScalar(material.emissiveIntensity);
    if (shine) glow.multiply(shine(x, y));
    glow.toArray(out.aShine, i * 3);
    for (let k = 0; k < 4; k++) {
      bones[i * 4 + k] = skinIndex.getComponent(i, k);
      weights[i * 4 + k] = skinWeight.getComponent(i, k);
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries(out)) geo.setAttribute(name, new THREE.BufferAttribute(values, 3));
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(bones, 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4));
  return geo.setIndex(part.geometry.index ? [...part.geometry.index.array] : null);
}

/** Puts parts of one body into arrays that follow each other. Every part must have an index. */
function append(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const joined = new THREE.BufferGeometry();
  for (const [name, first] of Object.entries(parts[0].attributes)) {
    const Kind = first.array.constructor as Float32ArrayConstructor;
    const values = new Kind(parts.reduce((sum, p) => sum + p.attributes[name].array.length, 0));
    parts.reduce((at, p) => { values.set(p.attributes[name].array, at); return at + p.attributes[name].array.length; }, 0);
    joined.setAttribute(name, new THREE.BufferAttribute(values, first.itemSize));
  }
  let start = 0;
  joined.setIndex(parts.flatMap((p) => {
    const index = Array.from(p.index?.array ?? [], (i) => i + start);
    start += p.attributes.position.count;
    return index;
  }));
  return joined;
}

export function joinPilot(parts: readonly THREE.SkinnedMesh[], light: (material: THREE.Material) => void): THREE.SkinnedMesh {
  const [base] = parts;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  light(material);
  const addRim = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    addRim.call(material, shader, renderer);
    shader.vertexShader = `attribute vec3 aShine; varying vec3 vShine;\n${shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvShine = aShine;")}`;
    shader.fragmentShader = `varying vec3 vShine;\n${shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vShine;")}`;
  };
  material.customProgramCacheKey = () => "pilot-joined";
  const mesh = new THREE.SkinnedMesh(append(parts.map((p) => plainPart(p, base))), material);
  mesh.bind(base.skeleton, base.bindMatrix);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
