/** Loads the pilot and the wardrobe under the site's security policy. */
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptPlain } from "@/components/game/garden/world/meshopt";

export const PILOT_URL = "/game/world/pilots/pilot.glb";
export const WARDROBE_URL = "/game/world/pilots/wardrobe.glb";

export function loadModel(url: string): Promise<GLTF> {
  // The loader only calls decodeGltfBuffer; its type asks for the whole WebAssembly module.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptPlain as unknown as Parameters<GLTFLoader["setMeshoptDecoder"]>[0]);
  loader.register((parser) => {
    // The default loader fetches blob addresses, which the security policy refuses. An image element may use them.
    parser.textureLoader = new THREE.TextureLoader();
    return { name: "image-element-textures" };
  });
  return loader.loadAsync(url);
}

let wardrobe: Promise<GLTF> | null = null;

/** The wardrobe is shared by every pilot on the page and kept. A failed load is tried again next time. */
export function loadWardrobe(): Promise<GLTF> {
  wardrobe ??= loadModel(WARDROBE_URL).catch((error: unknown) => {
    wardrobe = null;
    throw error;
  });
  return wardrobe;
}
