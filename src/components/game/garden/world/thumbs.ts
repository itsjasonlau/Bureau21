/** Small pictures of the ripe plants for the panels, taken from the same models that grow in the beds. */
import * as THREE from "three";
import { CROPS } from "@/lib/hydroponics/config";
import { createMaterial } from "./materials";
import { plantGeometry } from "./plants";

const SIZE = 144;

export function cropPictures(renderer: THREE.WebGLRenderer): Record<string, string> {
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 30);
  const sun = new THREE.DirectionalLight("#fff0d2", 2.6);
  sun.position.set(-3, 6, 4);
  scene.add(sun, new THREE.HemisphereLight("#d8f2ff", "#6b8a5a", 1.5));
  const material = createMaterial({ doubleSided: true });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d");
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  const pictures: Record<string, string> = {};
  const clear = renderer.getClearAlpha();
  renderer.setClearAlpha(0);
  for (const crop of CROPS) {
    if (!context) break;
    const mesh = new THREE.Mesh(plantGeometry(crop.id, 3), material);
    mesh.geometry.computeBoundingSphere();
    const ball = mesh.geometry.boundingSphere ?? new THREE.Sphere(new THREE.Vector3(), 1);
    camera.position.copy(ball.center).add(new THREE.Vector3(0.5, 0.52, 0.8).normalize().multiplyScalar(ball.radius * 4.1));
    camera.lookAt(ball.center);
    scene.add(mesh);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
    scene.remove(mesh);
    const image = context.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) image.data.set(pixels.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4);
    context.putImageData(image, 0, 0);
    pictures[crop.id] = canvas.toDataURL("image/png");
  }
  renderer.setRenderTarget(null);
  renderer.setClearAlpha(clear);
  target.dispose();
  material.dispose();
  return pictures;
}
