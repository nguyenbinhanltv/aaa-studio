// A glTF binary with one animation, byte by byte: what file.ts writes and reads. A file may come from anywhere, so no length, no
// count and no index in it is believed before it was held against what is there.
import * as T from "three";

/** Something in the file does not fit the rest of it. Caught where the file is opened. */
export class Broken extends Error {}
/** All of it may fit, but it is more than one motion can be. */
export class TooLong extends Broken {}
/** Unpacked it is more than the page can hold. */
export class TooBig extends Broken {}
export type Json = Record<string, unknown>;
export interface Glb {
  json: Json;
  bin: Uint8Array;
}
const MAGIC = 0x46546c67,
  JSON_CHUNK = 0x4e4f534a,
  BIN_CHUNK = 0x004e4942;
/** More nodes, or one under so many others, no person has. */
const NODES = 4096,
  DEEP = 200;
/** Bytes that no motion of one person has. */
const BIGGEST = 2 ** 26;

// ---- Reading ----------------------------------------------------------------------------------------------------------
export const isJson = (x: unknown): x is Json => typeof x === "object" && x !== null && !Array.isArray(x);
/** Null when the bytes are no glTF binary at all. `most`: the bytes it may have. */
export function readGlb(file: Uint8Array, most = BIGGEST): Glb | null {
  if (file.length < 20) return null;
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (view.getUint32(0, true) !== MAGIC || view.getUint32(4, true) !== 2) return null;
  const long = view.getUint32(8, true);
  if (long > file.length) throw new Broken("length");
  if (long > most) throw new TooLong("length");
  const part = (at: number, kind: number) => {
    if (at + 8 > long || view.getUint32(at + 4, true) !== kind) return null;
    const end = at + 8 + view.getUint32(at, true);
    if (end > long) throw new Broken("chunk");
    return file.subarray(at + 8, end);
  };
  const head = part(12, JSON_CHUNK);
  if (!head) throw new Broken("json");
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(head));
  } catch {
    throw new Broken("json");
  }
  if (!isJson(json)) throw new Broken("json");
  return { json, bin: part(20 + head.length, BIN_CHUNK) ?? new Uint8Array() };
}
const listOf = (x: unknown): unknown[] => {
  if (x === undefined) return [];
  if (!Array.isArray(x)) throw new Broken("list");
  return x;
};
export function whole(x: unknown, below: number, otherwise?: number): number {
  if (x === undefined && otherwise !== undefined) return otherwise;
  if (typeof x !== "number" || !Number.isInteger(x) || x < 0 || x >= below) throw new Broken("number");
  return x;
}
function entry(list: unknown, i: unknown): Json {
  const all = listOf(list),
    one = all[whole(i, all.length)];
  if (!isJson(one)) throw new Broken("entry");
  return one;
}
function numbers(x: unknown, count: number): number[] | null {
  if (x === undefined) return null;
  if (!Array.isArray(x) || x.length !== count || !x.every((n) => typeof n === "number" && Number.isFinite(n))) throw new Broken("numbers");
  return x;
}

/** The nodes as objects of three.js, each called by its number: names in a file may be missing, double or odd. */
export function nodesOf({ json }: Glb): { root: T.Object3D; nodes: T.Object3D[] } {
  const all = listOf(json.nodes),
    root = new T.Object3D();
  if (all.length > NODES) throw new Broken("nodes");
  const nodes = all.map((is, i) => {
    if (!isJson(is)) throw new Broken("node");
    const node = new T.Object3D(),
      matrix = numbers(is.matrix, 16);
    node.name = `n${i}`;
    if (matrix) new T.Matrix4().fromArray(matrix).decompose(node.position, node.quaternion, node.scale);
    else {
      node.position.fromArray(numbers(is.translation, 3) ?? [0, 0, 0]);
      node.quaternion.fromArray(numbers(is.rotation, 4) ?? [0, 0, 0, 1]).normalize();
      node.scale.fromArray(numbers(is.scale, 3) ?? [1, 1, 1]);
    }
    return node;
  });
  const up = new Map<number, number>();
  all.forEach((is, i) => {
    for (const child of listOf((is as Json).children)) {
      const c = whole(child, nodes.length);
      if (up.has(c)) throw new Broken("tree");
      up.set(c, i);
    }
  });
  for (const i of nodes.keys()) {
    let deep = 0;
    for (let at = up.get(i); at !== undefined; at = up.get(at)) if (++deep > DEEP) throw new Broken("tree");
  }
  nodes.forEach((node, i) => (up.has(i) ? nodes[up.get(i)!] : root).add(node));
  return { root, nodes };
}

const KINDS = new Map<unknown, { bytes: number; most: number; read: (view: DataView, at: number) => number }>([
  [5120, { bytes: 1, most: 127, read: (view, at) => view.getInt8(at) }],
  [5121, { bytes: 1, most: 255, read: (view, at) => view.getUint8(at) }],
  [5122, { bytes: 2, most: 32767, read: (view, at) => view.getInt16(at, true) }],
  [5123, { bytes: 2, most: 65535, read: (view, at) => view.getUint16(at, true) }],
  [5126, { bytes: 4, most: 1, read: (view, at) => view.getFloat32(at, true) }],
]);
const WIDE = { SCALAR: 1, VEC3: 3, VEC4: 4 };
/** Reads accessors, each once, and all together no more than the file could hold. */
function reader({ json, bin }: Glb) {
  const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength),
    had = new Map<unknown, Float32Array>();
  let room = 2 * bin.length;
  return (i: unknown, type: keyof typeof WIDE): Float32Array => {
    const is = entry(json.accessors, i),
      wide = WIDE[type],
      kind = KINDS.get(is.componentType);
    if (!kind || is.type !== type || is.sparse !== undefined) throw new Broken("accessor");
    const known = had.get(i);
    if (known) return known;
    const over = entry(json.bufferViews, is.bufferView),
      from = whole(over.byteOffset, bin.length + 1, 0),
      long = whole(over.byteLength, bin.length - from + 1),
      step = whole(over.byteStride, 256, wide * kind.bytes),
      first = whole(is.byteOffset, long + 1, 0),
      count = whole(is.count, bin.length + 1);
    // Of another file next to this one nobody knows anything.
    if (whole(over.buffer, listOf(json.buffers).length) !== 0 || entry(json.buffers, 0).uri !== undefined) throw new Broken("buffer");
    if (!count || step < wide * kind.bytes || first + (count - 1) * step + wide * kind.bytes > long || (room -= count * wide * kind.bytes) < 0) throw new Broken("accessor");
    const out = new Float32Array(count * wide);
    for (let n = 0; n < count; n++)
      for (let c = 0; c < wide; c++) {
        const x = kind.read(view, from + first + n * step + c * kind.bytes);
        if (!Number.isFinite(x)) throw new Broken("accessor");
        out[n * wide + c] = is.normalized === true ? Math.max(-1, x / kind.most) : x;
      }
    had.set(i, out);
    return out;
  };
}
/** The first animation, as far as it turns and moves these nodes. Null when it does not. `longest`: the seconds it may take. */
export function animationOf(glb: Glb, moves: ReadonlySet<number>, longest: number): T.AnimationClip | null {
  const animations = listOf(glb.json.animations);
  if (!animations.length) return null;
  const is = entry(animations, 0),
    read = reader(glb),
    curve = curves(glb),
    count = listOf(glb.json.nodes).length,
    tracks = new Map<string, T.KeyframeTrack>();
  for (const channel of listOf(is.channels)) {
    if (!isJson(channel) || !isJson(channel.target)) throw new Broken("channel");
    const { node, path } = channel.target;
    if (node === undefined || (path !== "rotation" && path !== "translation" && path !== "scale")) continue;
    if (!moves.has(whole(node, count))) continue;
    const name = `n${node}.${{ rotation: "quaternion", translation: "position", scale: "scale" }[path]}`,
      sampler = entry(is.samplers, channel.sampler),
      times = read(sampler.input, "SCALAR"),
      values = read(sampler.output, path === "rotation" ? "VEC4" : "VEC3"),
      wide = path === "rotation" ? 4 : 3,
      cubic = sampler.interpolation === "CUBICSPLINE";
    if (tracks.has(name)) throw new Broken("channel");
    if (times.some((t, i) => t < 0 || (i > 0 && t <= times[i - 1])) || values.length !== times.length * wide * (cubic ? 3 : 1)) throw new Broken("sampler");
    if (times[times.length - 1] > longest) throw new TooLong("seconds");
    const [at, all] = cubic ? curve(times, values, wide) : [times, values],
      how = sampler.interpolation === "STEP" ? T.InterpolateDiscrete : T.InterpolateLinear;
    tracks.set(name, path === "rotation" ? new T.QuaternionKeyframeTrack(name, at, all, how) : new T.VectorKeyframeTrack(name, at, all, how));
  }
  return tracks.size ? new T.AnimationClip("", -1, [...tracks.values()]) : null;
}
/** Straight pieces for one piece of a curve. */
const PIECES = 8;
/** Curves with tangents, as straight pieces from each key to the next. Many channels may share one curve, which is made once, and
 *  all curves together are no more than a file of this size can mean. */
function curves({ bin }: Glb) {
  const had = new Map<Float32Array, Map<Float32Array, [Float32Array, Float32Array]>>();
  let room = 8 * bin.length;
  return (times: Float32Array, values: Float32Array, wide: number) => {
    const same = had.get(times) ?? new Map<Float32Array, [Float32Array, Float32Array]>(),
      known = same.get(values);
    if (known) return known;
    const count = (times.length - 1) * PIECES + 1;
    if ((room -= count * (1 + wide) * 4) < 0) throw new Broken("curves");
    const made = straight(times, values, wide, count);
    had.set(times, same.set(values, made));
    return made;
  };
}
function straight(times: Float32Array, values: Float32Array, wide: number, count: number): [Float32Array, Float32Array] {
  const at = new Float32Array(count),
    out = new Float32Array(count * wide);
  for (let n = 0; n < count; n++) {
    const k = Math.floor(n / PIECES),
      t = (n % PIECES) / PIECES,
      long = t ? times[k + 1] - times[k] : 0,
      value = (key: number, part: 0 | 1 | 2, c: number) => values[(key * 3 + part) * wide + c],
      piece = Array.from({ length: wide }, (_, c) => (t ? (2 * t ** 3 - 3 * t ** 2 + 1) * value(k, 1, c) + (t ** 3 - 2 * t ** 2 + t) * long * value(k, 2, c) + (3 * t ** 2 - 2 * t ** 3) * value(k + 1, 1, c) + (t ** 3 - t ** 2) * long * value(k + 1, 0, c) : value(k, 1, c))),
      size = wide === 4 ? Math.hypot(...piece) || 1 : 1;
    at[n] = times[k] + t * long;
    out.set(piece.map((x) => x / size), n * wide);
  }
  return [at, out];
}

// ---- Writing ----------------------------------------------------------------------------------------------------------
/** Gathers the numbers of a file, floats before shorts, so that each begins where it has to. */
export class Bin {
  private readonly accessors: Json[] = [];
  private readonly parts: [Uint8Array[], Uint8Array[]] = [[], []];
  private readonly known = new Map<string, number>();
  /** An accessor for these numbers, the same one for the same times. */
  add(numbers: Float32Array | Int16Array, type: keyof typeof WIDE): number {
    const times = type === "SCALAR",
      key = numbers.join(),
      was = times && this.known.get(key);
    if (typeof was === "number") return was;
    const short = numbers instanceof Int16Array,
      part = this.parts[+short],
      count = numbers.length / WIDE[type];
    this.accessors.push({ bufferView: +short, byteOffset: longOf(part), componentType: short ? 5122 : 5126, ...(short && { normalized: true }), count, type, ...(times && { min: [numbers[0]], max: [numbers[count - 1]] }) });
    part.push(new Uint8Array(numbers.buffer, numbers.byteOffset, numbers.byteLength));
    if (times) this.known.set(key, this.accessors.length - 1);
    return this.accessors.length - 1;
  }
  /** The file, with everything else it says. */
  file(json: Json): Uint8Array {
    const [floats, shorts] = this.parts.map(longOf),
      long = floats + shorts,
      views = [{ buffer: 0, byteLength: floats }, { buffer: 0, byteOffset: floats, byteLength: shorts }],
      head = new TextEncoder().encode(JSON.stringify({ ...json, buffers: [{ byteLength: long }], bufferViews: views, accessors: this.accessors })),
      wide = Math.ceil(head.length / 4) * 4,
      out = new Uint8Array(28 + wide + long),
      view = new DataView(out.buffer);
    [MAGIC, 2, out.length, wide, JSON_CHUNK].forEach((x, i) => view.setUint32(i * 4, x, true));
    out.fill(32, 20, 20 + wide).set(head, 20);
    view.setUint32(20 + wide, long, true);
    view.setUint32(24 + wide, BIN_CHUNK, true);
    let at = 28 + wide;
    for (const part of this.parts.flat()) out.set(part, at), (at += part.length);
    return out;
  }
}
const longOf = (parts: readonly Uint8Array[]) => parts.reduce((sum, { length }) => sum + length, 0);
