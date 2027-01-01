/** Official notices. Every sign's words sit on one shared picture, so all of them cost a single texture. */
import * as THREE from "three";
import { CAMERA_YAW } from "@/lib/garden/layout";
import { box, cylinder, merge } from "./geo";
import { themeFor } from "./themes";

const COLS = 4;
const ROWS = 4;
const CELL_W = 256;
const CELL_H = 128;
const SIGN_W = 1.9;
const SIGN_H = 0.95;
const TILT = -0.42;
const TOP = 1.28;
const SIGNS = 15;

function paint(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = COLS * CELL_W;
  canvas.height = ROWS * CELL_H;
  const c = canvas.getContext("2d");
  const family = getComputedStyle(document.body).fontFamily;
  for (let i = 0; c && i < SIGNS; i++) {
    const [x, y] = [(i % COLS) * CELL_W, Math.floor(i / COLS) * CELL_H];
    const [title, line] = themeFor(i + 1).sign;
    c.fillStyle = "#f3ecd9";
    c.fillRect(x, y, CELL_W, CELL_H);
    c.fillStyle = "#b5473a";
    c.fillRect(x, y, CELL_W, 40);
    c.textBaseline = "middle";
    c.fillStyle = "#fff6e4";
    c.font = `700 23px ${family}`;
    c.fillText(title, x + 14, y + 21, CELL_W - 64);
    c.beginPath();
    c.arc(x + CELL_W - 24, y + 20, 11, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#b5473a";
    c.font = `700 12px ${family}`;
    c.textAlign = "center";
    c.fillText("21", x + CELL_W - 24, y + 21);
    c.fillStyle = "#26393c";
    c.font = `600 23px ${family}`;
    wrap(c, line, CELL_W - 28).forEach((text, k, all) => c.fillText(text, x + CELL_W / 2, y + 84 + (k - (all.length - 1) / 2) * 28));
    c.textAlign = "left";
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function wrap(c: CanvasRenderingContext2D, text: string, width: number): string[] {
  return text.split(" ").reduce<string[]>((lines, word) => {
    const last = lines[lines.length - 1];
    if (last !== undefined && c.measureText(`${last} ${word}`).width <= width) return [...lines.slice(0, -1), `${last} ${word}`];
    return [...lines, word];
  }, []);
}

export class Signs {
  private material: THREE.MeshBasicMaterial | null = null;
  private readonly made: THREE.BufferGeometry[] = [];

  /** A post and board facing the camera. `solid` paints everything but the words. */
  build(tier: number, solid: THREE.Material): THREE.Group {
    this.material ??= new THREE.MeshBasicMaterial({ map: paint(), color: "#f2e9da" });
    const i = tier - 1;
    const face = new THREE.PlaneGeometry(SIGN_W, SIGN_H);
    const uv = face.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % COLS) + uv.getX(k)) / COLS, 1 - (Math.floor(i / COLS) + 1 - uv.getY(k)) / ROWS);
    face.rotateX(TILT).translate(0, TOP, 0.075);
    const post = merge([
      ...[-0.62, 0.62].map((x) => cylinder(0.055, 0.065, TOP, { color: "#6f7f88" }, 6).translate(x, TOP / 2, -0.03)),
      box(SIGN_W + 0.12, SIGN_H + 0.12, 0.08, { color: "#c9c1ae" }).rotateX(TILT).translate(0, TOP, 0),
    ]);
    this.made.push(face, post);
    const group = new THREE.Group();
    const stand = new THREE.Mesh(post, solid);
    stand.castShadow = true;
    group.add(stand, new THREE.Mesh(face, this.material));
    group.rotation.y = CAMERA_YAW;
    return group;
  }

  dispose(): void {
    this.made.forEach((g) => g.dispose());
    this.material?.map?.dispose();
    this.material?.dispose();
  }
}
