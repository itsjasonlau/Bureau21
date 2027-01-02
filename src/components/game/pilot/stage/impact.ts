/** Sparks, a flash and the path of a shot. Made once and reused for every blow. */
import * as THREE from "three";

const SPARKS = 14;
const BURST_S = 0.26;
const TRACER_S = 0.09;
const FLASH_POWER = 9;
const FORWARD = new THREE.Vector3(0, 1, 0);

function sparkLines(): THREE.BufferGeometry {
  const corners = Array.from({ length: SPARKS }, (_, i) => {
    const turn = (i / SPARKS) * Math.PI * 2 + (i % 3) * 0.13;
    const far = 0.24 + ((i * 7) % 5) * 0.05;
    const [x, y, z] = [Math.cos(turn), Math.sin(turn), ((i * 5) % 7) / 7 - 0.3];
    return [x * 0.1, y * 0.1, z * 0.1, x * far, y * far, z * far];
  }).flat();
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
}

export class Impact {
  readonly group = new THREE.Group();
  private readonly bright = { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false } as const;
  private readonly sparks = new THREE.LineSegments(sparkLines(), new THREE.LineBasicMaterial(this.bright));
  private readonly core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 1), new THREE.MeshBasicMaterial(this.bright));
  private readonly shot = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 6), new THREE.MeshBasicMaterial(this.bright));
  private readonly flash = new THREE.PointLight("#ffffff", 0, 2.4);
  private burstLeft = 0;
  private shotLeft = 0;
  private size = 1;

  constructor() {
    for (const o of [this.sparks, this.core, this.shot]) o.frustumCulled = false;
    this.group.add(this.sparks, this.core, this.shot, this.flash);
  }

  burst(at: THREE.Vector3, color: string, isCrit: boolean): void {
    this.burstLeft = BURST_S;
    this.size = isCrit ? 1.9 : 1;
    const tint = new THREE.Color(color).lerp(new THREE.Color("#ffffff"), isCrit ? 0.65 : 0.4);
    for (const o of [this.sparks, this.core]) {
      o.position.copy(at);
      o.material.color.copy(tint);
    }
    this.sparks.rotation.z = Math.random() * Math.PI;
    this.flash.position.copy(at).add(new THREE.Vector3(0, 0.1, 0.5));
    this.flash.color.copy(tint);
  }

  tracer(from: THREE.Vector3, to: THREE.Vector3, color: string): void {
    this.shotLeft = TRACER_S;
    const path = to.clone().sub(from);
    this.shot.position.copy(from).addScaledVector(path, 0.5);
    this.shot.scale.set(1, path.length(), 1);
    this.shot.quaternion.setFromUnitVectors(FORWARD, path.normalize());
    this.shot.material.color.set(color).lerp(new THREE.Color("#ffffff"), 0.5);
  }

  update(dt: number): void {
    this.burstLeft = Math.max(0, this.burstLeft - dt);
    this.shotLeft = Math.max(0, this.shotLeft - dt);
    const left = this.burstLeft / BURST_S;
    this.sparks.material.opacity = left;
    this.sparks.scale.setScalar(this.size * (1.5 - left));
    this.core.material.opacity = left ** 3;
    this.core.scale.setScalar(this.size * (0.7 + left * 0.6));
    this.flash.intensity = FLASH_POWER * this.size * left ** 2;
    this.shot.material.opacity = this.shotLeft / TRACER_S;
  }

  dispose(): void {
    for (const o of [this.sparks, this.core, this.shot]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    this.flash.dispose();
  }
}
