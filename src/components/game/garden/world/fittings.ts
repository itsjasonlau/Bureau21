/** Bought equipment, standing where it works: sprinklers and lamps over the beds, cameras and rigs at the rim. */
import * as THREE from "three";
import { BED_PITCH_X, BED_SIZE, type DomeSpot } from "@/lib/garden/layout";
import { ball, box, cylinder, finish, merge, pose, tube } from "./geo";
import { shared } from "./materials";

const COPPER = "#c07a45";
const WHITE = "#ece7da";
const DROPS_PER_HEAD = 26;
const SPRAY_HEIGHT = 1.02;

interface Spot { x: number; z: number }

/** One sprinkler per gap between beds, in every row. */
function sprinklerSpots(dome: DomeSpot): Spot[] {
  return dome.beds.filter((b) => b.col > 0 || dome.cols === 1).map((b) => ({ x: b.x - dome.x - BED_PITCH_X / 2, z: b.z - dome.z - BED_SIZE / 2 + 0.1 }));
}

function sprinklers(dome: DomeSpot, level: number): THREE.BufferGeometry[] {
  return sprinklerSpots(dome).flatMap(({ x, z }) => [
    cylinder(0.045, 0.06, SPRAY_HEIGHT, { color: COPPER }, 7).translate(x, SPRAY_HEIGHT / 2, z),
    cylinder(0.16, 0.1, 0.1, { color: WHITE }, 9).translate(x, SPRAY_HEIGHT, z),
    ball(0.07, { color: "#7fe3ff", glow: 1 }, 0).translate(x, SPRAY_HEIGHT + 0.08, z),
    ...Array.from({ length: level }, (_, i) => cylinder(0.11, 0.11, 0.05, { color: "#7fe3ff", glow: 0.8 }, 9).translate(x, 0.34 + i * 0.16, z)),
  ]);
}

const LAMP_HEIGHT = 2.5;
const LAMP_LENGTH = BED_SIZE - 0.3;
const MAX_LAMP_LEVEL = 3;

/** A bar of pink light behind each bed, where it never hides the plant. More levels light more of the bar. */
function lamps(dome: DomeSpot, level: number): THREE.BufferGeometry[] {
  const step = LAMP_LENGTH / MAX_LAMP_LEVEL;
  return dome.beds.flatMap((b) => {
    const [x, z] = [b.x - dome.x, b.z - dome.z - BED_SIZE / 2 - 0.02];
    return [
      ...[-1, 1].map((s) => tube([[x + s * 1.1, 0.3, z - 0.06], [x + s * 1.1, 1.8, z - 0.1], [x + s * 1.04, LAMP_HEIGHT, z + 0.1]], 0.04, { color: WHITE }, 7, 5)),
      box(LAMP_LENGTH + 0.1, 0.09, 0.24, { color: WHITE }).translate(x, LAMP_HEIGHT + 0.05, z + 0.14),
      ...Array.from({ length: MAX_LAMP_LEVEL }, (_, i) => box(step - 0.06, 0.1, 0.16, i < level ? { color: "#ff9fd6", glow: 1 } : { color: "#8a8f96" })
        .translate(x - LAMP_LENGTH / 2 + step * (i + 0.5), LAMP_HEIGHT - 0.03, z + 0.18)),
    ];
  });
}

function rim(dome: DomeSpot, angle: number, lift: number): [number, number, number] {
  return [Math.cos(angle) * (dome.radius - 0.75), lift, Math.sin(angle) * (dome.radius - 0.75)];
}

function cameras(dome: DomeSpot, level: number): THREE.BufferGeometry[] {
  return Array.from({ length: level }, (_, i) => {
    const angle = 0.35 + i * 2.1;
    return pose(merge([
      cylinder(0.05, 0.07, 1.5, { color: WHITE }, 6).translate(0, 0.9, 0),
      ball(0.19, { color: "#55636b" }, 1).translate(0, 1.72, 0),
      ball(0.08, { color: "#ff7a5c", glow: 1 }, 0).translate(0.15, 1.72, 0),
    ]), { at: rim(dome, angle, 0), turn: [0, Math.PI - angle, 0] });
  });
}

function rigs(dome: DomeSpot, level: number): THREE.BufferGeometry[] {
  return Array.from({ length: level }, (_, i) => {
    const angle = 1.35 + i * 2.1;
    return pose(merge([
      cylinder(0.3, 0.36, 0.3, { color: "#d9a13f" }, 10).translate(0, 0.3, 0),
      tube([[0, 0.4, 0], [0.1, 1.2, 0], [0.7, 1.5, 0], [1.05, 1.05, 0]], 0.09, { color: "#d9a13f" }, 9, 6),
      ball(0.13, { color: "#5ff3e4", glow: 0.9 }, 0).translate(1.05, 1.0, 0),
    ]), { at: rim(dome, angle, 0), turn: [0, Math.PI - angle, 0] });
  });
}

export function fittingsGeometry(dome: DomeSpot, equipment: Readonly<Record<string, number>>): THREE.BufferGeometry | null {
  const parts = [
    ...(equipment.irrigation ? sprinklers(dome, equipment.irrigation) : []),
    ...(equipment.grow_lights ? lamps(dome, equipment.grow_lights) : []),
    ...(equipment.cameras ? cameras(dome, equipment.cameras) : []),
    ...(equipment.automation ? rigs(dome, equipment.automation) : []),
  ];
  return parts.length > 0 ? merge(parts) : null;
}

/** Faint pink light falling from each bar to the soil. */
export function lampLight(dome: DomeSpot, level: number): THREE.BufferGeometry {
  return merge(dome.beds.map((b) => {
    const sheet = new THREE.CylinderGeometry(0.9, 1.7, 2.0, 4, 1, true).rotateY(Math.PI / 4).translate(0, 1.45, 0);
    const at = sheet.attributes.position;
    // The top edge starts at the bar behind the bed and spreads over the soil.
    for (let i = 0; i < at.count; i++) if (at.getY(i) > 1.4) at.setXYZ(i, Math.sign(at.getX(i)) * LAMP_LENGTH * 0.5, LAMP_HEIGHT - 0.06, -BED_SIZE / 2 + 0.16 + Math.sign(at.getZ(i)) * 0.07);
    return finish(sheet.translate(b.x - dome.x, 0, b.z - dome.z), { color: "#ff8fd0", glow: (_x, y) => (y - 0.45) / 2.1, sway: 0.07 + level * 0.03 });
  }));
}

/** One material for all of it. The second number of `aGlowSway` is how strong the light is. */
export function lampMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "attribute vec2 aGlowSway; varying vec2 vFade; void main(){ vFade = aGlowSway; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying vec2 vFade; void main(){ gl_FragColor = vec4(1.0,0.42,0.75, vFade.x*vFade.x*vFade.y); }",
  });
}

/** Water thrown in arcs, worked out on the graphics chip so it costs nothing to run. */
export function spray(dome: DomeSpot, level: number, pixels: { value: number }): THREE.Points {
  const spots = sprinklerSpots(dome);
  const count = spots.length * DROPS_PER_HEAD;
  const start = new Float32Array(count * 3);
  const flight = new Float32Array(count * 3);
  spots.forEach(({ x, z }, s) => {
    for (let i = 0; i < DROPS_PER_HEAD; i++) {
      const k = s * DROPS_PER_HEAD + i;
      start.set([x, SPRAY_HEIGHT + 0.08, z], k * 3);
      flight.set([(i / DROPS_PER_HEAD) * Math.PI * 2, 0.75 + ((i * 7) % 5) * 0.14, ((i * 13) % DROPS_PER_HEAD) / DROPS_PER_HEAD], k * 3);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(start, 3));
  geo.setAttribute("aFlight", new THREE.BufferAttribute(flight, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), dome.radius);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: shared.uTime, uPixels: pixels, uOn: { value: 0.35 + level * 0.2 } },
    vertexShader: /* glsl */ `
      attribute vec3 aFlight; uniform float uTime; uniform float uPixels; varying float vAlpha;
      void main() {
        float cycle = fract(uTime * 0.14 + position.x * 0.05 + position.z * 0.03);
        float t = fract(uTime * 1.1 + aFlight.z);
        vec3 p = position;
        float a = aFlight.x + uTime * 0.8;
        p.x += cos(a) * aFlight.y * 1.5 * t; p.z += sin(a) * aFlight.y * 1.5 * t;
        p.y += 1.3 * t - 2.1 * t * t;
        vAlpha = smoothstep(0.0, 0.08, cycle) * smoothstep(0.62, 0.5, cycle) * (1.0 - t * 0.5);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv; gl_PointSize = uPixels * 0.075 / -mv.z;
      }`,
    fragmentShader: "uniform float uOn; varying float vAlpha; void main(){ float d = length(gl_PointCoord-0.5)*2.0; if (d > 1.0) discard; gl_FragColor = vec4(0.82,0.96,1.0, vAlpha*uOn*(1.0-d*d)); }",
  });
  return new THREE.Points(geo, material);
}
