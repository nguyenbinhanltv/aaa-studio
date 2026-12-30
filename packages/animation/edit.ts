// Sparse, private Studio edits. Values live in character axes (+X left, +Y up, +Z forward), in metres.
// Times are seconds, including those between 60 Hz samples. Ranges include the first instant and exclude the last.
import type { Scope } from "./file";
import { HUMANS, type Human, type Side } from "./human.ts";
import { FPS } from "./text.ts";

export type Point = [number, number, number];
export type Spin = [number, number, number, number];
export type End = `${Side}Foot` | `${Side}Hand`;
export const ENDS: readonly End[] = ["leftFoot", "rightFoot", "leftHand", "rightHand"];
export const CURVES = ["auto", "linear", "smooth", "in", "out", "hold", "overshoot"] as const;
export type Curve = (typeof CURVES)[number];

export interface Range {
  start: number;
  end: number;
  /** Seconds of easing *inside* the ends. */
  fade: number;
}

export interface Pin extends Range {
  id: string;
  bone: End;
  space: "world" | "hips" | "prop";
  target: Point;
  /** Point in the moving effector's own axes, e.g. a spot under the shoe. */
  tip: Point;
  /** Absent means retain the motion's orientation. */
  turn?: Spin;
  /** Optional lead-in and release in seconds, outside the hard hold. An inside fade and this pair are exclusive. */
  outside?: [number, number];
  /** Seconds removed from each edge of the original inside fade by a split. */
  inset?: [number, number];
  /** Where the elbow or knee should point, in target space. */
  pole?: Point;
}

/** The hash is a change detector, never authority to read or give away a source. */
export interface Origin {
  clip: string;
  hash: string;
}

export interface Key {
  time: number;
  bone: Human;
  turn: Spin;
  /** Only hips can translate. */
  move?: Point;
  curve: Curve;
}

export interface ExpressionKey {
  time: number;
  expression: string;
  value: number;
  curve: Curve;
}

export interface Layer extends Range {
  id: string;
  name: string;
  weight: number;
  muted: boolean;
  solo: boolean;
  mode: "add" | "replace";
  /** Empty means all bones. */
  mask: Human[];
  keys: Key[];
  face: ExpressionKey[];
  /** Another take on the same body. Never another edit. */
  from?: Origin;
  offset?: number;
  rate?: number;
  /** Only an explicit transition may take over from another root, with a continuous fade at its start. */
  join?: boolean;
  /** Omission uses the same duration as the fade in. Zero leaves the last sample at full strength. */
  fadeOut?: number;
  /** Follow the source's travel or align the two roots at the join. */
  root?: "stay" | "align" | "travel";
}

export interface ClockKey {
  time: number;
  source: number;
  /** Smooth velocity between two points. Flat sections hold a pose. */
  ramp?: boolean;
}

export interface GripKey {
  time: number;
  hand: Side | "away";
  /** Editable alignment pin made when the prop changed hands. */
  catchPin?: string;
  /** Normalized metres in prop space. */
  support?: Point;
  turn?: Spin;
}

/** One item of the project extension. No URLs, bone objects, reference photographs or samples. */
export interface MotionEdit {
  version: 1;
  id: string;
  item: string;
  name: string;
  source: Origin;
  rig: string;
  /** Original clock retained for showing frame numbers. */
  fps: number;
  duration: number;
  scope: Scope;
  /** Sources of pasted poses. Their current terms still apply when no layer plays them. */
  poseSources?: Origin[];
  layers: Layer[];
  pins: Pin[];
  clock: ClockKey[];
  grips: GripKey[];
}

export const tickAt = (s: number) => Math.round(s * FPS);
/** First 60 Hz sample at or after an interval boundary, including for a 90 Hz source. */
export const firstTick = (s: number) => Math.max(0, Math.ceil((s - 1e-8) * FPS));
export const lastTick = (e: MotionEdit) => tickAt(e.clock.at(-1)?.time ?? e.duration);
export const spanOf = (e: MotionEdit) => (lastTick(e) + 1) / FPS;
export const inRange = ({ start, end }: Range, time: number) => time >= start - 1e-8 && time < end - 1e-8;
export const crosses = (a: Range, b: Range) => a.start < b.end - 1e-8 && b.start < a.end - 1e-8;

export function newLayer(id: string, name: string, end: number): Layer {
  return { id, name, start: 0, end, fade: 0, weight: 1, muted: false, solo: false, mode: "replace", mask: [], keys: [], face: [] };
}

const finite = (v: unknown, lo = -1000, hi = 1000): v is number => typeof v === "number" && v >= lo && v <= hi;
const text = (v: unknown, max = 120): v is string => typeof v === "string" && !!v.trim() && v.length <= max && !/[\p{Cc}\p{Cf}]/u.test(v);
const id = (s: string) => text(s, 64) && /^[a-z0-9-]+$/.test(s);
const hash = (s: string) => text(s, 64) && /^(?:[a-f0-9]{16}|[a-f0-9]{64})$/.test(s);
const origin = (o: Origin) => text(o.clip, 128) && !/^(edit-|last-run|local:|try:|new:)/.test(o.clip) && hash(o.hash);
const vector = (a: Point) => Array.isArray(a) && a.length === 3 && a.every((x) => finite(x));
const rotation = (q: Spin) => Array.isArray(q) && q.length === 4 && q.every((x) => finite(x, -1.001, 1.001)) && Math.abs(Math.hypot(...q) - 1) < 0.001;
const list = <T>(xs: T[], n: number, check: (x: T, i: number) => boolean) => Array.isArray(xs) && xs.length <= n && xs.every(check);
const unique = <T>(xs: T[], key: (x: T) => string) => new Set(xs.map(key)).size === xs.length;
const bone = (b: Human) => HUMANS.includes(b);
const plain = (o: object, fields: string) => Object.keys(o).every((k) => fields.split(" ").includes(k));

/** Strict on read. A newer shape must stay opaque to a writer which does not understand all of it. */
export function validEdit(value: unknown): value is MotionEdit {
  try {
    const e = value as MotionEdit;
    if (e.version !== 1 || !plain(e, "version id item name source rig fps duration scope poseSources layers pins clock grips")) return false;
    if (!id(e.id) || !/^edit-[a-f0-9]{8,32}$/.test(e.id) || !text(e.item, 256) || !text(e.name) || !hash(e.rig)) return false;
    if (!origin(e.source) || !plain(e.source, "clip hash") || !finite(e.duration, 1 / FPS, 600) || !finite(e.fps, 1, 1000)) return false;
    if (!["private", "local-test", "redistributable"].includes(e.scope)) return false;
    if (e.poseSources !== undefined && (!list(e.poseSources, 32, (o) => origin(o) && plain(o, "clip hash")) ||
        !unique(e.poseSources, (o) => o.clip))) return false;
    if (e.clock.length === 1 || !list(e.clock, 1024, (k, i) =>
      plain(k, "time source ramp") && finite(k.time, 0, 600) && finite(k.source, 0, e.duration + 1e-7) &&
      (k.ramp === undefined || typeof k.ramp === "boolean") &&
      (i ? tickAt(k.time) > tickAt(e.clock[i - 1].time) && k.source >= e.clock[i - 1].source : k.time === 0))) return false;
    const stop = spanOf(e);
    const time = (s: number) => finite(s, 0, stop - 1e-8) && tickAt(s) <= lastTick(e);
    const range = (r: Range) => finite(r.start, 0, stop) && finite(r.end, r.start + 1e-8, stop + 1e-7) && finite(r.fade, 0, 600);
    const keyed = (k: Key | ExpressionKey) => time(k.time) && CURVES.includes(k.curve);
    const goodKey = (k: Key) => plain(k, "time bone turn move curve") && keyed(k) && bone(k.bone) && rotation(k.turn) && (k.move === undefined || (k.bone === "hips" && vector(k.move)));
    const face = (k: ExpressionKey) => plain(k, "time expression value curve") && keyed(k) && text(k.expression, 64) && finite(k.value, 0, 1);
    if (!list(e.layers, 32, (l) =>
      plain(l, "id name start end fade weight muted solo mode mask keys face from offset rate root join fadeOut") &&
      id(l.id) && text(l.name) && range(l) && finite(l.weight, 0, 1) && typeof l.muted === "boolean" && typeof l.solo === "boolean" &&
      (l.mode === "add" || l.mode === "replace") && list(l.mask, HUMANS.length, bone) && unique(l.mask, (b) => b) &&
      list(l.keys, 4096, goodKey) && unique(l.keys, (k) => k.bone + ":" + tickAt(k.time)) &&
      list(l.face, 1024, face) && unique(l.face, (k) => k.expression + ":" + tickAt(k.time)) &&
      (l.from === undefined || (origin(l.from) && plain(l.from, "clip hash"))) &&
      (l.offset === undefined || finite(l.offset, 0, 600)) && (l.rate === undefined || finite(l.rate, 0.01, 16)) &&
      (l.join === undefined || typeof l.join === "boolean" && (!l.join || !!l.from && l.root === "align")) &&
      (l.fadeOut === undefined || finite(l.fadeOut, 0, 600)) &&
      (l.root === undefined || ["stay", "align", "travel"].includes(l.root)))) return false;
    if (!unique(e.layers, (l) => l.id)) return false;
    if (!list(e.grips, 512, (g, i) => plain(g, "hand time support turn catchPin") && time(g.time) && (!i || g.time > e.grips[i - 1].time) &&
      ["away", "left", "right"].includes(g.hand) && (g.support === undefined || (g.hand !== "away" && vector(g.support))) &&
      (g.catchPin === undefined || (g.hand !== "away" && id(g.catchPin) && g.catchPin.startsWith("pass-"))) &&
      (g.turn === undefined || rotation(g.turn)))) return false;
    if (!list(e.pins, 512, (p) =>
      plain(p, "id bone space target tip turn pole start end fade outside inset") && id(p.id) && ENDS.includes(p.bone) && range(p) &&
      (p.outside === undefined || p.fade === 0 && Array.isArray(p.outside) && p.outside.length === 2 && p.outside.every((v) => finite(v, 0, 600))) &&
      (p.inset === undefined || p.fade > 0 && Array.isArray(p.inset) && p.inset.length === 2 && p.inset.every((v) => finite(v, 0, 600))) &&
      ["world", "hips", "prop"].includes(p.space) && vector(p.target) && vector(p.tip) &&
      (p.turn === undefined || rotation(p.turn)) && (p.pole === undefined || vector(p.pole)))) return false;
    if (!unique(e.pins, (p) => p.id)) return false;
    for (const p of e.pins) {
      if (e.pins.some((b) => p !== b && p.bone === b.bone && crosses(p, b))) return false;
      if (p.space === "prop") {
        const start = Math.max(0, p.start - (p.outside?.[0] ?? 0)), end = p.end + (p.outside?.[1] ?? 0);
        const active = e.grips.filter((g) => g.time <= start).at(-1);
        if (!active || [active, ...e.grips.filter((g) => g.time > start && g.time < end - 1e-8)].some((g) => g.hand === "away" || p.bone === g.hand + "Hand")) return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}
