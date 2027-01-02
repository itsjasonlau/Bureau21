import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { describe, expect, it } from "vitest";
import { MeshoptPlain } from "../meshopt";

interface Packed { buffer: number; byteOffset?: number; byteLength: number; byteStride: number; count: number; mode: string; filter?: string }

/** Every packed part of the real pilot file, so a new export that needs more than we support fails here first. */
function packedParts(): { part: Packed; source: Uint8Array }[] {
  const file = readFileSync(join(process.cwd(), "public/game/world/pilots/pilot.glb"));
  const length = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + length).toString("utf8"));
  const body = 20 + length + 8;
  return json.bufferViews
    .map((v: { extensions?: { EXT_meshopt_compression?: Packed } }) => v.extensions?.EXT_meshopt_compression)
    .filter(Boolean)
    .map((part: Packed) => ({ part, source: new Uint8Array(file.subarray(body + (part.byteOffset ?? 0), body + (part.byteOffset ?? 0) + part.byteLength)) }));
}

describe("MeshoptPlain", () => {
  it("unpacks the pilot exactly as the WebAssembly decoder does", async () => {
    await MeshoptDecoder.ready;
    const parts = packedParts();
    expect(parts.length).toBeGreaterThan(10);
    for (const { part, source } of parts) {
      const size = part.count * part.byteStride;
      const expected = new Uint8Array(size);
      const actual = new Uint8Array(size);
      MeshoptDecoder.decodeGltfBuffer(expected, part.count, part.byteStride, source, part.mode, part.filter);
      MeshoptPlain.decodeGltfBuffer(actual, part.count, part.byteStride, source, part.mode, part.filter);
      const worst = part.filter && part.filter !== "NONE" && part.filter !== "EXPONENTIAL" ? largestStep(expected, actual, part.byteStride) : Buffer.compare(expected, actual);
      // Rounding of directions and rotations may differ by one step in 32767.
      expect(Math.abs(worst), `${part.mode} ${part.filter}`).toBeLessThanOrEqual(part.filter && part.filter !== "EXPONENTIAL" ? 1 : 0);
    }
  });

  it("refuses damaged data instead of drawing nonsense", () => {
    expect(() => MeshoptPlain.decodeGltfBuffer(new Uint8Array(16), 4, 4, new Uint8Array(40), "ATTRIBUTES")).toThrow();
  });
});

function largestStep(a: Uint8Array, b: Uint8Array, stride: number): number {
  const read = (x: Uint8Array) => Array.from(stride === 4 ? new Int8Array(x.buffer) : new Int16Array(x.buffer));
  const [p, q] = [read(a), read(b)];
  return p.reduce((worst, v, i) => Math.max(worst, Math.abs(v - q[i])), 0);
}
