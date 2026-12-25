// A clip as it was (docs/planning/studio-next.md, CP3): where every node of the model stood on each of its frames, and what
// its face did. Kept instead of a film, it is seen from any side, on the clock of the clip as it is now, and says in degrees
// and centimetres what is different. It holds motion only: no shape and no picture of the model.
import type * as T from "three";

export interface Motion {
  fps: number;
  frames: number;
  /** The nodes by name: PER numbers each a frame, their place, turn and size under their parent. */
  nodes: string[];
  /** The meshes with blendshapes, by name: one number a frame for each of `shapes`. */
  faces: { mesh: string; shapes: string[] }[];
  /** The frames one after another. */
  data: Float32Array;
}
/** Place 0–2, turn 3–6 (a quaternion), size 7–9. */
const PER = 10;
export const widthOf = (m: Pick<Motion, "nodes" | "faces">) => m.nodes.length * PER + m.faces.reduce((n, f) => n + f.shapes.length, 0);

const shapesOf = (m: T.Mesh) => {
  const names: string[] = [];
  for (const [name, i] of Object.entries(m.morphTargetDictionary ?? {})) names[i] = name;
  return names;
};
/** What is read of a model: its nodes by name, and those of them with a face (ghost.ts, readingOf). */
export interface Reading {
  nodes: ReadonlyMap<string, T.Object3D>;
  faces: readonly T.Mesh[];
}

/** An empty motion of `frames` for what was read, and what writes frame `f` of it from where the nodes stand now. */
export function motionOf({ nodes, faces }: Reading, fps: number, frames: number) {
  const m: Motion = { fps, frames, nodes: [...nodes.keys()], faces: faces.map((o) => ({ mesh: o.name, shapes: shapesOf(o) })), data: new Float32Array(0) },
    wide = widthOf(m),
    all = [...nodes.values()],
    data = (m.data = new Float32Array(frames * wide));
  return {
    motion: m,
    take(f: number) {
      let i = f * wide;
      for (const { position: p, quaternion: q, scale: s } of all) {
        // The same turn has two signs: the one nearer the frame before, so that a turn runs on without a jump.
        const b = i - wide + 3,
          sign = f && data[b] * q.x + data[b + 1] * q.y + data[b + 2] * q.z + data[b + 3] * q.w < 0 ? -1 : 1;
        data[i++] = p.x, data[i++] = p.y, data[i++] = p.z;
        data[i++] = q.x * sign, data[i++] = q.y * sign, data[i++] = q.z * sign, data[i++] = q.w * sign;
        data[i++] = s.x, data[i++] = s.y, data[i++] = s.z;
      }
      for (const o of faces) for (const v of o.morphTargetInfluences!) data[i++] = v;
    },
  };
}

/** Node `n` at `t` seconds into `m`, between two frames where `t` is, on the last one after its end. */
export function nodeAt(m: Motion, n: number, t: number, out: number[]) {
  const at = Math.min(Math.max(0, t * m.fps), m.frames - 1),
    f = Math.min(Math.floor(at + 1e-4), m.frames - 1),
    k = Math.max(0, at - f),
    wide = widthOf(m),
    a = f * wide + n * PER,
    b = k && f + 1 < m.frames ? a + wide : a;
  for (let i = 0; i < PER; i++) out[i] = m.data[a + i] + (m.data[b + i] - m.data[a + i]) * k;
  const l = Math.hypot(out[3], out[4], out[5], out[6]) || 1;
  for (let i = 3; i < 7; i++) out[i] /= l;
  return out;
}
/** What a clip of a file does not say of its nodes (`told`: "name.property"), as many leave out all but the turns, is as in
 *  `is`. */
export function fill(m: Motion, is: Motion, told: ReadonlySet<string>) {
  const wide = widthOf(m),
    at: number[] = [];
  m.nodes.forEach((name, n) => {
    const own = is.nodes.indexOf(name),
      parts = ([["position", 0, 3], ["quaternion", 3, 7], ["scale", 7, 10]] as const).filter(([p]) => !told.has(`${name}.${p}`));
    if (own < 0 || !parts.length) return;
    for (let f = 0; f < m.frames; f++) {
      nodeAt(is, own, f / m.fps, at);
      for (const [, from, to] of parts) for (let i = from; i < to; i++) m.data[f * wide + n * PER + i] = at[i];
    }
  });
}
/** Shape `s` of the motion, counted over all its faces, at `t` seconds. */
export function shapeAt(m: Motion, s: number, t: number) {
  const f = Math.round(Math.min(Math.max(0, t * m.fps), m.frames - 1));
  return m.data[f * widthOf(m) + m.nodes.length * PER + s];
}

// ---- What is different ---------------------------------------------------------------------------------------------------
export type Kind = "turn" | "place" | "size" | "shape";
export interface Part {
  /** The node, or the blendshape. */
  name: string;
  kind: Kind;
  /** The first and the last frame of the clip as it is now where they differ, and the one where they do most. */
  from: number;
  to: number;
  worst: number;
  /** Degrees, centimetres, or a share from 0 to 1. */
  much: number;
}
/** Less than this is the same: what is read twice, or kept in 16 bits, is not to the last digit. */
const LEAST: Record<Kind, number> = { turn: 1, place: 0.5, size: 0.02, shape: 0.03 };
const DEG = 180 / Math.PI;

/** What differs between the clip as it is `now` and as it was `then`, the most first. What only one of them has is left
 *  out, and so is what swings by itself (`loose`: the hair and the cloth of a VRM never fall the same way twice). */
export function differences(now: Motion, then: Motion, loose: ReadonlySet<string>): Part[] {
  const found: Part[] = [],
    // The frames both have.
    last = Math.min(now.frames - 1, Math.floor(((then.frames - 1) / then.fps) * now.fps + 1e-3)),
    a: number[] = [],
    b: number[] = [];
  const see = (name: string, kinds: Kind[], read: (t: number) => number[]) => {
    const own = kinds.map((kind): Part => ({ name, kind, from: -1, to: -1, worst: 0, much: 0 }));
    for (let f = 0; f <= last; f++) {
      const much = read(f / now.fps);
      own.forEach((p, k) => {
        if (much[k] < LEAST[p.kind]) return;
        if (p.from < 0) p.from = f;
        p.to = f;
        if (much[k] > p.much) (p.much = much[k]), (p.worst = f);
      });
    }
    found.push(...own.filter((p) => p.from >= 0));
  };
  now.nodes.forEach((name, n) => {
    const o = then.nodes.indexOf(name);
    if (o < 0 || loose.has(name)) return;
    see(name, ["turn", "place", "size"], (t) => {
      nodeAt(now, n, t, a);
      nodeAt(then, o, t, b);
      const dot = Math.abs(a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6]);
      return [
        dot > 1 ? 0 : 2 * Math.acos(dot) * DEG,
        Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 100,
        Math.max(Math.abs(a[7] - b[7]), Math.abs(a[8] - b[8]), Math.abs(a[9] - b[9])),
      ];
    });
  });
  const shapes = (m: Motion) => m.faces.flatMap((f) => f.shapes.map((s) => ({ key: `${f.mesh}/${s}`, name: s }))),
    were = new Map(shapes(then).map((s, i) => [s.key, i])),
    told = new Set<string>();
  shapes(now).forEach(({ key, name }, s) => {
    const o = were.get(key);
    // One shape moves several meshes of a face alike: said once.
    if (o === undefined || told.has(name)) return;
    const n = found.length;
    see(name, ["shape"], (t) => [Math.abs(shapeAt(now, s, t) - shapeAt(then, o, t))]);
    if (found.length > n) told.add(name);
  });
  const weight = (p: Part) => p.much / LEAST[p.kind];
  return found.sort((x, y) => weight(y) - weight(x));
}

// ---- Kept small ----------------------------------------------------------------------------------------------------------
/** A motion as it is kept: each number of a frame in 16 bits between its own least and most, as the step from the frame
 *  before, packed. One of HIYUKI's skills of 6 s is about 90 KB. */
export interface Packed extends Omit<Motion, "data"> {
  least: Float32Array;
  most: Float32Array;
  steps: ArrayBuffer;
}
const through = (data: BlobPart, by: CompressionStream | DecompressionStream) => new Response(new Blob([data]).stream().pipeThrough(by)).arrayBuffer();

export async function pack(m: Motion): Promise<Packed> {
  const { data, ...rest } = m,
    wide = widthOf(m),
    least = new Float32Array(wide),
    most = new Float32Array(wide),
    steps = new Uint16Array(wide * m.frames);
  for (let c = 0; c < wide; c++) {
    let lo = Infinity,
      hi = -Infinity;
    for (let i = c; i < data.length; i += wide) (lo = Math.min(lo, data[i])), (hi = Math.max(hi, data[i]));
    least[c] = lo;
    most[c] = hi;
    const by = hi > lo ? 65535 / (hi - lo) : 0;
    for (let f = 0, was = 0; f < m.frames; f++) {
      const v = Math.round((data[f * wide + c] - lo) * by);
      steps[c * m.frames + f] = v - was;
      was = v;
    }
  }
  return { ...rest, least, most, steps: await through(steps, new CompressionStream("gzip")) };
}
export async function unpack({ least, most, steps: packed, ...rest }: Packed): Promise<Motion> {
  const steps = new Uint16Array(await through(packed, new DecompressionStream("gzip"))),
    wide = widthOf(rest),
    data = new Float32Array(wide * rest.frames);
  for (let c = 0; c < wide; c++) {
    const by = (most[c] - least[c]) / 65535;
    for (let f = 0, v = 0; f < rest.frames; f++) {
      v = (v + steps[c * rest.frames + f]) & 65535;
      data[f * wide + c] = least[c] + v * by;
    }
  }
  return { ...rest, data };
}
