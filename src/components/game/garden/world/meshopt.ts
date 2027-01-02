/**
 * Unpacks EXT_meshopt_compression in plain JavaScript. The usual decoder is
 * WebAssembly, which the site's security policy does not allow.
 *
 * Ported from the reference decoder by Jasper St. Pierre in meshoptimizer,
 * Copyright (C) 2016-2026 Arseny Kapoulkine, MIT License.
 * Checked byte for byte against the WebAssembly decoder in __tests__/meshopt.test.ts.
 */
type Source = Uint8Array;

const HEADER_MODES = [[0, 2, 4, 8], [0, 1, 2, 4], [1, 2, 4, 8]] as const;
const GROUP = 16;

function check(ok: boolean): asserts ok {
  if (!ok) throw new Error("This model file is damaged or uses a newer packing format");
}
const unzig = (v: number) => (v >>> 1) ^ -(v & 1);

/** Values in a group are 1, 2 or 4 bits wide, and the largest value means "a whole byte follows". */
function readGroup(source: Source, at: number, bits: number, out: Uint8Array, to: number): number {
  if (bits === 0) return at;
  if (bits === 8) { out.set(source.subarray(at, at + GROUP), to); return at + GROUP; }
  const perByte = 8 / bits;
  const mask = (1 << bits) - 1;
  let next = at + GROUP / perByte;
  for (let m = 0; m < GROUP; m++) {
    const slot = m % perByte;
    const shift = bits === 1 ? slot : 8 - bits * (slot + 1);
    const value = (source[at + Math.floor(m / perByte)] >>> shift) & mask;
    out[to + m] = value === mask ? source[next++] : value;
  }
  return next;
}

function readBlock(source: Source, start: number, version: number, count: number, stride: number, deltas: Uint8Array): number {
  const groups = Math.ceil(count / GROUP);
  let at = start + (version === 0 ? 0 : stride / 4);
  deltas.fill(0);
  for (let byte = 0; byte < stride; byte++) {
    const control = version === 0 ? 0 : (source[start + (byte >>> 2)] >>> ((byte & 3) << 1)) & 3;
    if (control === 2) continue;
    if (control === 3) { deltas.set(source.subarray(at, at + count), byte * count); at += count; continue; }
    const header = at;
    at += Math.ceil(groups / 4);
    for (let g = 0; g < groups; g++) {
      const mode = (source[header + (g >>> 2)] >>> ((g & 3) << 1)) & 3;
      at = readGroup(source, at, HEADER_MODES[version === 0 ? 0 : control + 1][mode], deltas, byte * count + g * GROUP);
    }
  }
  return at;
}

/** Adds one element's stored difference to the element before it, four bytes at a time. */
function applyDelta(last: Uint8Array, channel: number, byte: number, delta: (b: number) => number): void {
  const kind = channel & 3;
  check(kind !== 3);
  if (kind === 0) {
    for (let b = byte; b < byte + 4; b++) last[b] += unzig(delta(b));
  } else if (kind === 1) {
    for (let b = byte; b < byte + 4; b += 2) {
      const sum = last[b] + (last[b + 1] << 8) + unzig(delta(b) + (delta(b + 1) << 8));
      last[b] = sum;
      last[b + 1] = sum >>> 8;
    }
  } else {
    const word = delta(byte) | (delta(byte + 1) << 8) | (delta(byte + 2) << 16) | (delta(byte + 3) << 24);
    const turn = channel >>> 4;
    const mixed = (word >>> turn) | (word << (32 - turn));
    for (let b = 0; b < 4; b++) last[byte + b] ^= mixed >>> (b * 8);
  }
}

function decodeVertices(target: Uint8Array, count: number, stride: number, source: Source): void {
  check(source[0] === 0xa0 || source[0] === 0xa1);
  const version = source[0] & 15;
  const perBlock = Math.min((0x2000 / stride) & ~15, 256);
  const tail = version === 0 ? stride : stride + stride / 4;
  const last = source.slice(source.length - tail, source.length - tail + stride);
  const channels = version === 0 ? new Uint8Array(stride / 4) : source.subarray(source.length - tail + stride);
  const deltas = new Uint8Array((perBlock + GROUP) * stride);
  let at = 1;
  for (let base = 0; base < count; base += perBlock) {
    const here = Math.min(count - base, perBlock);
    at = readBlock(source, at, version, here, stride, deltas);
    for (let i = 0; i < here; i++) {
      for (let byte = 0; byte < stride; byte += 4) applyDelta(last, channels[byte >>> 2], byte, (b) => deltas[b * here + i]);
      target.set(last, (base + i) * stride);
    }
  }
  check(at === source.length - Math.max(tail, version === 0 ? 32 : 24));
}

/** A short ring of recent values, newest first. */
class Recent {
  private readonly values: Uint32Array;
  private at = 0;
  constructor(size: number) { this.values = new Uint32Array(size); }
  push(v: number): void { this.values[this.at] = v; this.at = (this.at + 1) & (this.values.length - 1); }
  get(back: number): number { return this.values[(this.at - 1 - back) & (this.values.length - 1)]; }
}

function decodeTriangles(target: Uint8Array, count: number, stride: number, source: Source): void {
  check(source[0] === 0xe1 && count % 3 === 0 && (stride === 2 || stride === 4));
  const out = stride === 2 ? new Uint16Array(target.buffer, target.byteOffset, count) : new Uint32Array(target.buffer, target.byteOffset, count);
  const edges = new Recent(32);
  const corners = new Recent(16);
  const extra = source.length - 16;
  let data = 1 + count / 3;
  let next = 0;
  let last = 0;
  const readFar = (): number => {
    let n = 0;
    for (let shift = 0; ; shift += 7) {
      const b = source[data++];
      n |= (b & 127) << shift;
      if (b < 128) return (last += unzig(n));
    }
  };
  /** `far` is the code that means "stored in full"; short codes never use it. */
  const corner = (code: number, far: number): { v: number; isNew: boolean } => {
    if (code === 0) return { v: next++, isNew: true };
    return code === far ? { v: readFar(), isNew: true } : { v: corners.get(code - 1), isNew: false };
  };
  const thirdOfEdge = (code: number): { v: number; isNew: boolean } => {
    if (code === 0) return { v: next++, isNew: true };
    if (code < 13) return { v: corners.get(code), isNew: false };
    if (code === 13) return { v: --last, isNew: true };
    return { v: code === 14 ? ++last : readFar(), isNew: true };
  };

  for (let i = 0; i < count; i += 3) {
    const code = source[1 + i / 3];
    const [high, low] = [code >>> 4, code & 15];
    if (high < 15) {
      const [a, b] = [edges.get(high << 1), edges.get((high << 1) + 1)];
      const c = thirdOfEdge(low);
      if (c.isNew) corners.push(c.v);
      for (const v of [b, c.v, c.v, a]) edges.push(v);
      out.set([a, b, c.v], i);
      continue;
    }
    const isShort = low < 14;
    const pair = isShort ? source[extra + low] : source[data++];
    if (!isShort && pair === 0) next = 0;
    const a = low === 15 ? readFar() : next++;
    const b = corner(pair >>> 4, isShort ? -1 : 15);
    const c = corner(pair & 15, isShort ? -1 : 15);
    corners.push(a);
    if (b.isNew) corners.push(b.v);
    if (c.isNew) corners.push(c.v);
    for (const v of [a, b.v, b.v, c.v, c.v, a]) edges.push(v);
    out.set([a, b.v, c.v], i);
  }
}

/** Directions packed onto an octahedron. */
function unpackNormals(target: Uint8Array, count: number, stride: number): void {
  const out = stride === 4 ? new Int8Array(target.buffer, target.byteOffset, count * 4) : new Int16Array(target.buffer, target.byteOffset, count * 4);
  const top = stride === 4 ? 127 : 32767;
  for (let i = 0; i < out.length; i += 4) {
    let [x, y] = [out[i] / out[i + 2], out[i + 1] / out[i + 2]];
    const z = 1 - Math.abs(x) - Math.abs(y);
    const fold = Math.max(-z, 0);
    x -= x >= 0 ? fold : -fold;
    y -= y >= 0 ? fold : -fold;
    const scale = top / Math.hypot(x, y, z);
    out.set([Math.round(x * scale), Math.round(y * scale), Math.round(z * scale)], i);
  }
}

/** Rotations stored as their three smallest parts. */
function unpackTurns(target: Uint8Array, count: number): void {
  const out = new Int16Array(target.buffer, target.byteOffset, count * 4);
  for (let i = 0; i < out.length; i += 4) {
    const packed = out[i + 3];
    const largest = packed & 3;
    const scale = Math.SQRT1_2 / (packed | 3);
    const parts = [out[i] * scale, out[i + 1] * scale, out[i + 2] * scale];
    const rest = Math.sqrt(Math.max(0, 1 - parts[0] ** 2 - parts[1] ** 2 - parts[2] ** 2));
    parts.forEach((p, k) => { out[i + ((largest + 1 + k) % 4)] = Math.round(p * 32767); });
    out[i + largest] = Math.round(rest * 32767);
  }
}

function unpackFloats(target: Uint8Array, count: number, stride: number): void {
  const packed = new Int32Array(target.buffer, target.byteOffset, (count * stride) / 4);
  const out = new Float32Array(target.buffer, target.byteOffset, packed.length);
  for (let i = 0; i < packed.length; i++) out[i] = 2 ** (packed[i] >> 24) * ((packed[i] << 8) >> 8);
}

/** The shape GLTFLoader expects from `setMeshoptDecoder`. */
export const MeshoptPlain = {
  supported: true,
  ready: Promise.resolve(),
  decodeGltfBuffer(target: Uint8Array, count: number, stride: number, source: Source, mode: string, filter?: string): void {
    if (mode === "TRIANGLES") { decodeTriangles(target, count, stride, source); return; }
    check(mode === "ATTRIBUTES");
    decodeVertices(target, count, stride, source);
    if (filter === "OCTAHEDRAL") unpackNormals(target, count, stride);
    else if (filter === "QUATERNION") unpackTurns(target, count);
    else if (filter === "EXPONENTIAL") unpackFloats(target, count, stride);
    else check(filter === undefined || filter === "NONE");
  },
};
