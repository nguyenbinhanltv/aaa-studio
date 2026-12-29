// The shared path for a single dragged pose, a playable revision and a bake. Originals and cached frames are immutable.
import * as T from "three";
import { momentOf, placedFrame } from "./blend";
import type { Body, Frame } from "./body";
import type { Motion } from "./clip";
import { inRange, lastTick, spanOf, tickAt, validEdit, type ExpressionKey, type Key, type Layer, type MotionEdit, type Origin, type Pin } from "./edit";
import type { Side } from "./human";
import { rigOfEdit } from "./identity";
import type { Span } from "./keys";
import { localOf, lockAt, propOf, solvePin, spin, supportOf, travel, vector, weightAt, type Residual } from "./pins";
import { recordingOf, type Recorded } from "./recorded";
import { Standing } from "./solve";
import { FPS, type Way } from "./text";
import { betweenKeys, ease, outputAt, sourceAt } from "./timing";

export function bakeOf(motion: Motion, body: Body): Recorded {
  const recorded = recordingOf(motion, body);
  const { hits, way } = motion;
  return { ...recorded, baked: { rig: rigOfEdit(body), ...(hits?.length && { hits }), ...(way && { way }) } };
}

function group<K, V extends { time: number }>(keys: V[], by: (k: V) => K) {
  const all = new Map<K, V[]>();
  for (const k of keys) {
    const key = by(k);
    if (!all.has(key)) all.set(key, []);
    all.get(key)!.push(k);
  }
  for (const row of all.values()) row.sort((a, b) => a.time - b.time);
  return all;
}

/** Sample local rotations before FK. Interpolating the world positions instead would change bone lengths. */
export function sample(body: Body, motion: Motion, at: number): Frame {
  const f = momentOf(motion, at * FPS), i = Math.floor(f), w = f - i;
  const a = motion.frames[i], b = motion.frames[i + 1];
  if (w < 1e-7 || !b) return a;
  if (w > 1 - 1e-7) return b;
  const on = new Standing(body);
  on.at.set("hips", a.at.get("hips")!.clone().lerp(b.at.get("hips")!, w));
  for (const bone of body.at.keys()) {
    const up = body.up.get(bone), q = localOf(body, a, bone).slerp(localOf(body, b, bone), w);
    on.set(bone, up ? q.premultiply(on.turn.get(up)!) : q);
  }
  return on;
}

function curveAt<T extends Key | ExpressionKey>(keys: T[], time: number): [T, T, number] {
  const [a, b, w] = betweenKeys(keys, time);
  return [a, b, ease(w, a.curve === "auto" && keys.length > 2 ? "linear" : a.curve)];
}

function yawOf(frame: Frame) {
  const forward = new T.Vector3(0, 0, 1).applyQuaternion(frame.turn.get("hips")!);
  return Math.atan2(forward.x, forward.z);
}

// A new take meets the preceding take in character space. Align around the support foot when both
// clips plant it, otherwise around the hips. External locomotion is included exactly once.
function align(a: Frame, b: Frame, advance: T.Vector3, incoming: T.Vector3, foot?: "leftFoot" | "rightFoot") {
  const yaw = yawOf(a) - yawOf(b);
  const pivot = foot ?? "hips";
  const here = a.at.get(pivot)!.clone().add(advance);
  const there = b.at.get(pivot)!.clone().add(incoming).applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
  return here.sub(there).setY(0).toArray().concat(yaw);
}

function covered(spans: Span[], i: number, n: number) {
  return spans.some(([a, b]) => (a <= i && i <= b) || (b > n && i <= b - n));
}
const carriesRoot = (l: Layer) => !!l.from && l.root !== "stay" && !!l.root && (!l.mask.length || l.mask.includes("hips"));
export const activeLayers = (e: MotionEdit) => e.layers.filter((l) => !l.muted && (l.solo || !e.layers.some((x) => x.solo && !x.muted)));

export function compileEdit(body: Body, source: Motion, edit: MotionEdit, resolve?: (origin: Origin) => Motion | undefined) {
  if (!validEdit(edit) || tickAt(edit.duration) !== source.frames.length - 1) throw Error("Invalid edit or changed duration");
  if (edit.rig !== rigOfEdit(body)) throw Error("Different rig");
  const end = lastTick(edit), layers = activeLayers(edit).filter((l) => l.weight > 0), retimed = !!edit.clock.length;
  const roots = layers.filter(carriesRoot);
  for (let i = 0; i < roots.length; i++) {
    const next = roots[i];
    for (let j = 0; j < i; j++) {
      const prior = roots[j];
      if (prior.end <= next.start || next.end <= prior.start) continue;
      // Ownership is sequenced. Only the previous take can supply the outgoing part of a crossfade.
      if (!next.join || !prior.join || i !== j + 1 || prior.start >= next.start || prior.end > next.start + next.fade + 1 / FPS + 1e-7)
        throw Error("Two sources own root motion");
    }
  }
  const loop = source.loop && !roots.length && (!retimed || edit.clock[0].source === 0 && edit.clock.at(-1)!.source === edit.duration);
  const ratio = (sourceAt(edit.clock, end / FPS) - sourceAt(edit.clock, 0)) * FPS / end;
  const speed = roots.length ? 0 : source.speed * ratio, aside = roots.length ? 0 : (source.aside ?? 0) * ratio;
  const wayAt = (t: number): Way => {
    if (!source.way) return [0, 0];
    const f = t * FPS, i = Math.min(source.way.length - 1, Math.floor(f)), a = source.way[i], b = source.way[i + 1] ?? a;
    return [T.MathUtils.lerp(a[0], b[0], f - i), T.MathUtils.lerp(a[1], b[1], f - i)];
  };
  const origin = travel(source, sourceAt(edit.clock, 0));
  const distanceAt = (t: number) => travel({ speed, aside }, t);
  type Take = { layer: Layer; take: Motion; get: (t: number) => Frame | undefined; local: (t: number) => number };
  const joined: Take[] = [];
  const sources = layers.map((layer) => {
    const take = layer.from && resolve?.(layer.from);
    if (layer.from && !take) throw Error("Missing or changed layer source");
    if (layer.keys.some((k) => !body.at.has(k.bone))) throw Error("Missing bone");
    const local = (time: number) => (layer.offset ?? 0) + (time - layer.start) * (layer.rate ?? 1);
    function meet(take: Motion) {
      const prev = joined.filter((r) => inRange(r.layer, layer.start)).at(-1);
      const from = prev ? prev.local(layer.start) : sourceAt(edit.clock, layer.start);
      const at = local(layer.start), prior = prev?.take ?? source;
      const a = prev?.get(layer.start) ?? sample(body, source, from);
      const advance = prev ? new T.Vector3() : travel(source, from).sub(origin);
      const planted = (m: Motion, time: number, s: Side) => covered(m.stands[s], Math.round(momentOf(m, time * FPS)), m.frames.length - 1);
      const side = layer.join && (["left", "right"] as const).find((s) => planted(prior, from, s) && planted(take, at, s));
      return align(a, sample(body, take, at), advance, travel(take, at), side ? `${side}Foot` : undefined);
    }
    const [x, , z, yaw] = take && layer.root === "align" ? meet(take) : [0, 0, 0, 0];
    const get = (time: number) => {
      if (!take) return;
      const t = local(time);
      const f = sample(body, take, t);
      if (!carriesRoot(layer)) return f;
      const moved = travel(take, t).applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
      return placedFrame(f, { yaw, x: x + moved.x, z: z + moved.z });
    };
    if (take && carriesRoot(layer)) joined.push({ layer, take, get, local });
    return { layer, take, local, get, keys: group(layer.keys, (k) => k.bone), face: group(layer.face, (k) => k.expression) };
  });
  const grips = edit.grips.map((g) => ({ at: g.time, prop: propOf(body, g), support: supportOf(g, spanOf(edit)) }));
  const gripAt = (time: number) => {
    for (let i = grips.length - 1; i >= 0; i--) if (grips[i].at <= time + 1e-8) return grips[i];
  };
  const pins = edit.pins.slice().sort((a, b) => Number(a.space === "prop") - Number(b.space === "prop"));
  const constrained = [...new Set(pins.map((p) => p.bone))];
  const hasEdits = retimed || pins.length || grips.length || sources.some(({ layer }) => layer.weight && (layer.from || layer.keys.length || layer.face.length));
  const expressions = new Set(sources.flatMap(({ face }) => [...face.keys()]));
  const valueAt = (expression: string, time: number, base: number) => {
    let value = base;
    for (const { layer, face } of sources) {
      const row = face.get(expression);
      if (!row) continue;
      const [a, b, w] = curveAt(row, time);
      const amount = T.MathUtils.lerp(a.value, b.value, w);
      value = T.MathUtils.clamp(T.MathUtils.lerp(value, (layer.mode === "add" ? value : 0) + amount, layer.weight * weightAt(layer, time)), 0, 1);
    }
    return value;
  };

  function pose(i: number, residuals: Residual[] = []): Frame {
    const time = (loop && i === end ? 0 : i) / FPS, input = sourceAt(edit.clock, time), distance = distanceAt(time);
    const base = sample(body, source, input);
    const grip = gripAt(time), locks: Pin[] = [];
    for (const bone of constrained) {
      const lock = lockAt(pins, bone, time);
      if (lock) locks.push(lock);
    }
    if (locks.length > 1 && locks.some((p) => p.space === "prop"))
      locks.sort((a, b) => Number(a.space === "prop") - Number(b.space === "prop"));
    if (grip?.support && !locks.some((p) => p.bone === grip.support!.bone)) locks.push(grip.support);
    const active = sources.flatMap(({ layer, get, keys }) => {
      const weight = weightAt(layer, time) * layer.weight;
      if (!weight || (!layer.from && !keys.size)) return [];
      return [{ layer, keys, weight, take: get(time) }];
    });
    if (!active.length && !locks.length && !retimed && !roots.length) return base;
    const on = new Standing(body);
    const hips = base.at.get("hips")!.clone();
    if (retimed || roots.length) hips.add(travel(source, input)).sub(origin).sub(distance);
    on.at.set("hips", hips);
    for (const bone of body.at.keys()) {
      const parent = body.up.get(bone), q = localOf(body, base, bone);
      for (const { layer, keys, weight, take } of active) {
        if (layer.mask.length && !layer.mask.includes(bone)) continue;
        if (take && (bone !== "hips" || carriesRoot(layer))) {
          q.slerp(localOf(body, take, bone), weight);
          if (bone === "hips") hips.lerp(take.at.get(bone)!, weight);
        }
        const row = keys.get(bone);
        if (!row) continue;
        const [a, b, w] = curveAt(row, time);
        const next = spin(a.turn).slerp(spin(b.turn), w);
        if (layer.mode === "add") next.premultiply(q);
        q.slerp(next, weight);
        if (bone === "hips" && (a.move || b.move)) {
          const goal = vector(a.move ?? b.move!).lerp(vector(b.move ?? a.move!), w);
          if (layer.mode === "add") hips.addScaledVector(goal, weight);
          else hips.lerp(goal, weight);
        }
      }
      if (parent) q.premultiply(on.turn.get(parent)!);
      on.set(bone, q.normalize());
    }
    for (const pin of locks) {
      const w = weightAt(pin, time);
      if (w > 0) residuals.push(solvePin(on, pin, distance, i, w, grip?.prop));
    }
    return { at: on.at, turn: on.turn };
  }

  const owner = (i: number) => {
    const time = i / FPS;
    for (let j = joined.length - 1; j >= 0; j--) {
      const next = joined[j];
      if (next.layer.weight * weightAt(next.layer, time) >= 0.5) return next;
    }
  };

  /** The take driving the root or a particular hand or foot. Follow that take's own time. */
  function sampleAt(i: number, tip?: Pin["bone"]) {
    const t = i / FPS;
    if (tip) {
      for (let j = sources.length - 1; j >= 0; j--) {
        const { layer, local, take } = sources[j];
        if (!take || layer.mask.length && !layer.mask.includes(tip) || layer.weight * weightAt(layer, t) < 0.5) continue;
        return { id: layer.from!.clip, layer: layer.id, motion: take, frame: momentOf(take, local(t) * FPS) };
      }
    } else {
      const o = owner(i);
      if (o) return { id: o.layer.from!.clip, layer: o.layer.id, motion: o.take, frame: momentOf(o.take, o.local(t) * FPS) };
    }
    return { id: edit.source.clip, layer: "", motion: source, frame: sourceAt(edit.clock, t) * FPS };
  }

  /** One clock for incoming cues and explicit hit markers. Hand-only overlays never own the clock. */
  function occurrences(id: string, second: number, limit = end + 1, onlyLayer?: string) {
    const at = new Set<number>();
    if (id === edit.source.clip && !onlyLayer) {
      const time = outputAt(edit, second);
      if (time !== null && !owner(tickAt(time))) at.add(tickAt(time));
    }
    for (const other of joined) {
      const { layer, take } = other;
      if (id !== layer.from?.clip || onlyLayer !== undefined && onlyLayer !== layer.id) continue;
      const stop = take.frames.length - 1;
      if (second < 0 || tickAt(second) > stop) continue;
      const from = (layer.offset ?? 0) * FPS, rate = layer.rate ?? 1;
      const first = take.loop && stop > 0 ? Math.max(0, Math.ceil((from - second * FPS - 1e-8) / stop)) : 0;
      for (let j = second * FPS + first * stop; j <= tickAt(other.local(layer.end)) && at.size < limit; j += stop) {
        const i = tickAt(layer.start + (j - from) / FPS / rate);
        if (i >= 0 && i <= end && owner(i) === other) at.add(i);
        if (!take.loop || stop < 1) break;
      }
    }
    return [...at].sort((a, b) => a - b);
  }

  function* evaluate(): Generator<undefined, { motion: Motion; residuals: Residual[] }> {
    const frames: Frame[] = [], residuals: Residual[] = [];
    if (!hasEdits) return { motion: source, residuals };
    for (let i = 0; i <= end; i++) {
      frames.push(i === end && loop ? frames[0] : pose(i, residuals));
      if (i % 24 === 23) yield;
    }
    const mixing = sources.some((s) => s.take);
    const intervals = (test: (i: number) => boolean) => {
      const out: Span[] = [];
      let first = -1;
      for (let i = 0; i <= end + 1; i++) {
        if (i <= end && test(i)) {
          if (first < 0) first = i;
        } else if (first >= 0) {
          out.push([first, i - 1]);
          first = -1;
        }
      }
      return out;
    };
    const follows = ({ motion, frame }: ReturnType<typeof sampleAt>, spans: Span[]) => covered(spans, Math.round(frame), motion.frames.length - 1);
    const remap = (key: "down" | "sits" | "leans") => !retimed && !joined.length ? source[key] : intervals((i) => {
      const from = sampleAt(i);
      return follows(from, from.motion[key]);
    });
    const pinAt = (bone: Pin["bone"], i: number) => {
      const pin = lockAt(pins, bone, i / FPS);
      return pin && weightAt(pin, i / FPS) > 0 ? pin : undefined;
    };
    const available = (side: Side, i: number) => {
      const held = gripAt(i / FPS);
      return !pinAt(`${side}Hand`, i) && held?.prop?.hand !== side && held?.support?.bone !== `${side}Hand`;
    };
    // A replaced hand no longer rests on the original knee. A single grip leaves the opposite hand free.
    const free = (side: Side) => intervals((i) => {
      const from = sampleAt(i, `${side}Hand`);
      return available(side, i) && follows(from, from.motion.free[side]);
    });
    const rests = (side: Side) => {
      const out: Motion["rests"][Side] = [];
      for (let i = 0; i <= end; i++) {
        if (!available(side, i)) continue;
        const from = sampleAt(i, `${side}Hand`);
        const on = from.motion.rests[side].find(({ span }) => follows(from, [span]))?.on;
        if (!on) continue;
        const last = out.at(-1);
        if (last && last.on === on && last.span[1] === i - 1) last.span = [last.span[0], i];
        else out.push({ on, span: [i, i] });
      }
      return out;
    };
    const bySide = <V>(make: (side: Side) => V) => ({ left: make("left"), right: make("right") });
    const markers = new Set<number>();
    const takes = new Map([[edit.source.clip, source], ...joined.map((o) => [o.layer.from!.clip, o.take] as const)]);
    for (const [id, take] of takes) {
      for (const frame of take.hits ?? []) for (const i of occurrences(id, frame / FPS)) markers.add(i);
    }
    const hits = markers.size || source.hits ? [...markers].sort((a, b) => a - b) : undefined;
    const startHips = frames[0].at.get("hips")!;
    const way: Motion["way"] = joined.length ? frames.map((f) => {
      const delta = f.at.get("hips")!.clone().sub(startHips);
      return [delta.x, delta.z] as Way;
    }) : retimed && (source.way || source.speed || source.aside) ? frames.map((_, i) => {
      const input = sourceAt(edit.clock, i / FPS), [x, z] = wayAt(input);
      const delta = travel(source, input).sub(origin).sub(distanceAt(i / FPS));
      return [x + delta.x, z + delta.z] as Way;
    }) : source.way;
    const motion: Motion = {
      ...source, frames, loop, speed, aside: aside || undefined, way, hits,
      stands: bySide((side) => {
        const bone = `${side}Foot` as const;
        if (!mixing && !retimed && !pins.some((p) => p.bone === bone)) return source.stands[side];
        return intervals((i) => {
          const pin = pinAt(bone, i);
          if (pin) return pin.space === "world" && Math.abs(pin.target[1]) < 0.02 * body.k && weightAt(pin, i / FPS) === 1;
          const from = sampleAt(i, bone);
          return follows(from, from.motion.stands[side]);
        });
      }),
      free: bySide(free), rests: bySide(rests),
      down: remap("down"), sits: remap("sits"), leans: remap("leans"),
    };
    return { motion, residuals };
  }
  return { pose, evaluate, end, sampleAt, occurrences, distanceAt, gripAt, expressions, valueAt, loop };
}
