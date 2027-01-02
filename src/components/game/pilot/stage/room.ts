/** The light a pilot stands in. Polished gear mirrors a small studio of lamps that is never seen directly. */
import * as THREE from "three";

interface Lamp { size: [number, number]; at: [number, number, number]; color: string; power: number }

const LAMPS: readonly Lamp[] = [
  { size: [4.5, 2.2], at: [-3.4, 4.2, 4.2], color: "#fff1dc", power: 12 },
  { size: [0.5, 5.5], at: [4.6, 2.2, 1.6], color: "#dff3ff", power: 14 },
  { size: [0.35, 5], at: [-5, 1.8, -1], color: "#dff3ff", power: 9 },
  { size: [6, 0.35], at: [0, 1.1, 5.6], color: "#ffe6c4", power: 9 },
];
const WALLS = "#757579";
const FLOOR = "#6a625a";

/** Draws the studio once into a map that metal reflects. `tint` is the pilot's own light. */
export function studioLight(renderer: THREE.WebGLRenderer, tint: string): THREE.WebGLRenderTarget {
  const room = new THREE.Scene();
  const own: { dispose: () => void }[] = [];
  const add = (geometry: THREE.BufferGeometry, color: THREE.Color, side: THREE.Side = THREE.FrontSide) => {
    const material = new THREE.MeshBasicMaterial({ color, side });
    own.push(geometry, material);
    const mesh = new THREE.Mesh(geometry, material);
    room.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(14, 9, 14), new THREE.Color(WALLS), THREE.BackSide).position.y = 3;
  add(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.Color(FLOOR)).position.y = -1;
  const lamps = [...LAMPS, { size: [5, 1.4] as [number, number], at: [1.5, 2.4, -6] as [number, number, number], color: tint, power: 7 }];
  for (const { size, at, color, power } of lamps) {
    const lamp = add(new THREE.PlaneGeometry(...size), new THREE.Color(color).multiplyScalar(power), THREE.DoubleSide);
    lamp.position.set(...at);
    lamp.lookAt(0, 1, 0);
  }
  const maker = new THREE.PMREMGenerator(renderer);
  const target = maker.fromScene(room, 0.015);
  maker.dispose();
  own.forEach((o) => o.dispose());
  return target;
}

const SHADOW_SIZE = 2048;

/** Key, fill and a rim in the pilot's colour. */
export function roomLights(tint: string, reach = 1.3): THREE.Group {
  const group = new THREE.Group();
  const key = new THREE.DirectionalLight("#fff0da", 3.6);
  key.position.set(-2.2, 4.2, 3.4);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: 2, bottom: -1.3, near: 1, far: 10 });
  const cool = new THREE.DirectionalLight("#8fd0ff", 1.2);
  cool.position.set(3, 2.4, -2.6);
  const rim = new THREE.DirectionalLight(tint, 3);
  rim.position.set(-2.5, 2.6, -3.5);
  group.add(key, cool, rim);
  return group;
}

export const ROOM = { exposure: 1, reflections: 0.8 } as const;

const SHADOW_PICTURE = 64;

/** The soft dark patch under the boots that puts a pilot on the floor. */
export function contactShadow(): THREE.Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SHADOW_PICTURE;
  const context = canvas.getContext("2d");
  const half = SHADOW_PICTURE / 2;
  if (context) {
    const fade = context.createRadialGradient(half, half, 0, half, half, half);
    fade.addColorStop(0, "rgb(0 0 0 / 0.85)");
    fade.addColorStop(0.45, "rgb(0 0 0 / 0.5)");
    fade.addColorStop(1, "rgb(0 0 0 / 0)");
    context.fillStyle = fade;
    context.fillRect(0, 0, SHADOW_PICTURE, SHADOW_PICTURE);
  }
  const map = new THREE.CanvasTexture(canvas);
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  material.addEventListener("dispose", () => map.dispose());
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.56).rotateX(-Math.PI / 2), material);
  mesh.position.y = 0.002;
  return mesh;
}
