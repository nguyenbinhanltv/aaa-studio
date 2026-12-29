// The shared path for a single dragged pose, a playable revision and a bake. Originals and cached frames are immutable.
import * as T from "three";
import { momentOf, placedFrame } from "./blend";
import type { Body, Frame } from "./body";
import type { Motion } from "./clip";
import { inRange, lastTick, spanOf, tickAt, validEdit, type ExpressionKey, type Key, type Layer, type MotionEdit, type Origin, type Pin } from "./edit";
import type { Side } from "./human";
import { rigOfEdit } from "./identity";
import type { Span } from "./keys";
import { localOf, propOf, solvePin, spin, supportOf, travel, vector, weightAt, type Residual } from "./pins";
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
function sample(body: Body, motion: Motion, at: number): Frame {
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

function align(body: Body, source: Motion, edit: MotionEdit, layer: Layer, take: Motion) {
  const from = sourceAt(edit.clock, layer.start), at = layer.offset ?? 0;
  const a = sample(body, source, from), b = sample(body, take, at);
  const yaw = yawOf(a) - yawOf(b);
  const origin = a.at.get("hips")!.clone().add(travel(source, from));
  const there = b.at.get("hips")!.clone().add(travel(take, at)).applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
  return origin.sub(there).setY(0).toArray().concat(yaw);
}

const carriesRoot = (l: Layer) => !!l.from && l.root !== "stay" && !!l.root && (!l.mask.length || l.mask.includes("hips"));
export const activeLayers = (e: MotionEdit) => e.layers.filter((l) => !l.muted && (l.solo || !e.layers.some((x) => x.solo && !x.muted)));

export function compileEdit(body: Body, source: Motion, edit: MotionEdit, resolve?: (origin: Origin) => Motion | undefined) {
  if (!validEdit(edit) || tickAt(edit.duration) !== source.frames.length - 1) throw Error("Invalid edit or changed duration");
  if (edit.rig !== rigOfEdit(body)) throw Error("Different rig");
  const end = lastTick(edit), layers = activeLayers(edit), retimed = !!edit.clock.length;
  const roots = layers.filter(carriesRoot);
  if (roots.some((l, i) => roots.slice(i + 1).some((r) => l.start < r.end && r.start < l.end))) throw Error("Two sources own root motion");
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
  const sources = layers.map((layer) => {
    const take = layer.from && resolve?.(layer.from);
    if (layer.from && !take) throw Error("Missing or changed layer source");
    if (layer.keys.some((k) => !body.at.has(k.bone))) throw Error("Missing bone");
    const [x, , z, yaw] = take && layer.root === "align" ? align(body, source, edit, layer, take) : [0, 0, 0, 0];
    const get = (time: number) => {
      if (!take) return;
      const t = (layer.offset ?? 0) + (time - layer.start) * (layer.rate ?? 1);
      const f = sample(body, take, t);
      if (!carriesRoot(layer)) return f;
      const moved = travel(take, t).applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
      return placedFrame(f, { yaw, x: x + moved.x, z: z + moved.z });
    };
    return { layer, get, keys: group(layer.keys, (k) => k.bone), face: group(layer.face, (k) => k.expression) };
  });
  const grips = edit.grips.map((g) => ({ at: g.time, prop: propOf(body, g), support: supportOf(g, spanOf(edit)) }));
  const gripAt = (time: number) => {
    for (let i = grips.length - 1; i >= 0; i--) if (grips[i].at <= time + 1e-8) return grips[i];
  };
  const pins = edit.pins.slice().sort((a, b) => Number(a.space === "prop") - Number(b.space === "prop"));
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
    const grip = gripAt(time), locks = pins.filter((p) => inRange(p, time));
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

  function* evaluate(): Generator<undefined, { motion: Motion; residuals: Residual[] }> {
    const frames: Frame[] = [], residuals: Residual[] = [];
    if (!hasEdits) return { motion: source, residuals };
    for (let i = 0; i <= end; i++) {
      frames.push(i === end && loop ? frames[0] : pose(i, residuals));
      if (i % 24 === 23) yield;
    }
    const indices = frames.map((_, i) => tickAt(sourceAt(edit.clock, i / FPS)));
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
    const n = source.frames.length - 1;
    const covers = (spans: Span[], i: number) => spans.some(([a, b]) => (a <= indices[i] && indices[i] <= b) || (b > n && indices[i] <= b - n));
    const remap = (spans: Span[]) => retimed ? intervals((i) => covers(spans, i)) : spans;
    const pinAt = (bone: Pin["bone"], i: number) => pins.find((p) => p.bone === bone && weightAt(p, i / FPS) > 0);
    const hands = (side: Side, i: number) => !!pinAt(`${side}Hand`, i) || !!gripAt(i / FPS)?.prop;
    const bySide = <V>(make: (side: Side) => V) => ({ left: make("left"), right: make("right") });
    const hits = source.hits?.flatMap((frame) => {
      const time = outputAt(edit, frame / FPS);
      return time === null ? [] : [tickAt(time)];
    });
    const way = source.way && retimed ? frames.map((_, i) => wayAt(sourceAt(edit.clock, i / FPS))) : source.way;
    const motion: Motion = {
      ...source, frames, loop, speed, aside: aside || undefined, way, hits,
      stands: bySide((side) => {
        const bone = `${side}Foot` as const;
        if (!pins.some((p) => p.bone === bone)) return remap(source.stands[side]);
        return intervals((i) => {
          const pin = pinAt(bone, i);
          return pin ? pin.space === "world" && Math.abs(pin.target[1]) < 0.02 * body.k && weightAt(pin, i / FPS) === 1 : covers(source.stands[side], i);
        });
      }),
      free: bySide((side) => intervals((i) => !hands(side, i) && covers(source.free[side], i))),
      rests: bySide((side) => source.rests[side].flatMap(({ span, on }) =>
        intervals((i) => !hands(side, i) && covers([span], i)).map((s) => ({ span: s, on })))),
      down: remap(source.down), sits: remap(source.sits), leans: remap(source.leans),
    };
    return { motion, residuals };
  }
  return { pose, evaluate, end, distanceAt, gripAt, expressions, valueAt, loop };
}

export function evaluateEdited(...args: Parameters<typeof compileEdit>) {
  const steps = compileEdit(...args).evaluate();
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}
