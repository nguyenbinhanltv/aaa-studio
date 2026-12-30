// Local rotations are always relative to the current parent. A copied pose can therefore be put on a translated root.
import * as T from "three";
import { type Body, type Frame } from "../../../packages/animation/body";
import { ENDS, firstTick, inRange, lastTick, newLayer, spanOf, tickAt, type Curve, type End, type Key, type Layer, type MotionEdit, type Pin, type Point } from "../../../packages/animation/edit";
import { compileEdit } from "../../../packages/animation/evaluate";
import type { Human, Side } from "../../../packages/animation/human";
import { limbOf, localOf, lockAt, pinAt, pinSection, spin, vector, xyz, xyzw } from "../../../packages/animation/pins";
import { FPS } from "../../../packages/animation/text";
import { sourceAt } from "../../../packages/animation/timing";
import { SaidError, t } from "../lang";
import { newId } from "../project/laid";
import type { vrmStand } from "../vrm-stand";

export type Stand = ReturnType<typeof vrmStand>;
export type Input = NonNullable<ReturnType<Stand["editInput"]>>;
export type Tool = "pin" | "pose" | "mix" | "fit" | "check" | "file" | "cues";
export const toDegrees = (q: T.Quaternion): Point => {
  const r = new T.Euler().setFromQuaternion(q, "YXZ");
  return [r.x, r.y, r.z].map((v) => v * T.MathUtils.RAD2DEG) as Point;
};
export const fromDegrees = (p: Point) => new T.Quaternion().setFromEuler(new T.Euler(...p.map((x) => x * T.MathUtils.DEG2RAD) as Point, "YXZ"));
export const isEnd = (b: Human): b is End => ENDS.includes(b as End);

export function blank(input: Input, item: string, name: string): MotionEdit {
  const duration = (input.motion.frames.length - 1) / FPS;
  return { version: 1, id: "edit-" + newId(), name: name.slice(0, 120), item, fps: input.fps, rig: input.rig, duration,
    source: input.source, scope: input.notes.rights.scope, layers: [newLayer(newId(), t("Pose"), duration + 1 / FPS)], pins: [], clock: [], grips: [] };
}

export const mirror = (b: Human) => b.replace(/^(left|right)/, (s) => s === "left" ? "right" : "left") as Human;
function reflected({ turn: [x, y, z, w], move, bone, ...rest }: Key): Key {
  return { ...rest, bone: mirror(bone), turn: [x, -y, -z, w], ...(move && { move: [-move[0], move[1], move[2]] as Point }) };
}

/** A move onto another key of this bone requires an explicit replace (the key button), never a silent deletion. */
export function setKeys(layer: Layer, keys: Key[], replace: boolean) {
  const id = (k: Key) => k.bone + " " + tickAt(k.time);
  const add = new Set(keys.map(id));
  if (add.size !== keys.length || (!replace && layer.keys.some((k) => add.has(id(k)))))
    throw new SaidError(t("There is already a key on that bone and frame."));
  layer.keys = [...layer.keys.filter((k) => !add.has(id(k))), ...keys].sort((a, b) => a.time - b.time);
}

function keyAt(body: Body, frame: Frame, bone: Human, time: number, curve: Curve, against?: Frame): Key {
  const q = localOf(body, frame, bone);
  const at = frame.at.get("hips")!.clone();
  if (against) {
    q.premultiply(localOf(body, against, bone).invert());
    at.sub(against.at.get("hips")!);
  }
  return { bone, time, curve, turn: xyzw(q.normalize()), ...(bone === "hips" && { move: xyz(at) }) };
}

export const fingerOf = (b: Human) => /Thumb|Index|Middle|Ring|Little/.test(b);
export const maskOf = (s: string, body: Body, bone: Human) => s === "bone" ? [bone] : [...body.at.keys()].filter((b) => {
  if (s === "upper") return !/Leg|Toes|Foot|hips/.test(b);
  if (s === "lower") return /Leg|Toes|Foot/.test(b);
  if (s === "hands") return fingerOf(b) || b.endsWith("Hand");
  if (s === "arms") return /Shoulder|Arm|Hand/.test(b) || fingerOf(b);
  return false;
});

export type Selection = { from: number; to: number; all: boolean };
export class Pose {
  tool: Tool = "pin";
  bone: Human = "leftFoot";
  layer = 0;
  pin = "";
  length = 12;
  count = 121;
  curve: Curve = "auto";
  world = false;
  auto = false;
  ghost = true;
  trail = false;
  pole = false;
  selection: Selection | null = null;
  copied: Key[] = [];
  face = "";
  take = "";
  mask = "upper";
  finger = "Index";
  start = 0;
  end: number;
  blend = 6;
  rate = 1;
  /** An unkeyed FK change is visible locally, never kept or sent to a mixer. */
  loose?: { frame: number; value: Frame };
  readonly body: Body;
  readonly inputs = new Map<string, Input>();
  program: ReturnType<typeof compileEdit>;
  constructor(public edit: MotionEdit, readonly base: Input, readonly stand: Stand) {
    this.body = base.body;
    this.end = lastTick(edit);
    this.inputs.set(base.source.clip, base);
    this.program = this.compile(edit);
  }
  input(id: string) {
    const source = this.inputs.get(id) ?? this.stand.editInput(id);
    if (!source || source.body !== this.body) throw new SaidError(t("The source is no longer on this character."));
    this.inputs.set(id, source);
    return source;
  }
  compile(edit: MotionEdit) {
    return compileEdit(this.body, this.base.motion, edit, (source) => {
      const input = this.input(source.clip);
      return input.source.hash === source.hash ? input.motion : undefined;
    });
  }
  time(i: number) {
    return this.program.loop && i === this.program.end ? 0 : i / FPS;
  }
  original(i: number) {
    const j = tickAt(sourceAt(this.edit.clock, this.time(i)));
    return this.base.motion.frames[Math.min(j, this.base.motion.frames.length - 1)];
  }
  frame(i: number) {
    return this.loose?.frame === i ? this.loose.value : this.program.pose(i);
  }
  selected(edit: MotionEdit, i: number, any = false) {
    const time = this.time(i);
    return edit.pins.find((p) => p.bone === this.bone && inRange(p, time)) ??
      (any ? edit.pins.find((p) => p.bone === this.bone && p.id === this.pin) : undefined);
  }
  // The inspector may still have a pin selected after a seek beyond its range, where the prop can be hidden.
  pinBasis(pin: Pin, i: number) {
    const at = inRange(pin, this.time(i)) ? i : Math.min(firstTick(pin.start), this.program.end);
    const time = this.time(at);
    return { frame: this.frame(at), distance: this.program.distanceAt(time), prop: this.program.gripAt(time)?.prop };
  }
  affecting(i: number) {
    return isEnd(this.bone) ? lockAt(this.edit.pins, this.bone, this.time(i)) : undefined;
  }
  layerOf(edit: MotionEdit) {
    if (!edit.layers.length) edit.layers.push(newLayer(newId(), t("Pose"), spanOf(edit)));
    return edit.layers[Math.min(this.layer, edit.layers.length - 1)];
  }
  target(i: number, space: Pin["space"] = "world", bone = this.bone) {
    if (!isEnd(bone)) throw new SaidError(t("Choose a hand or foot."));
    const start = this.time(i), end = Math.min(spanOf(this.edit), start + this.length / FPS);
    const prop = this.program.gripAt(start)?.prop;
    if (space === "prop" && (!prop || bone === prop.hand + "Hand")) throw new SaidError(t("A prop must be driven by another hand."));
    return pinAt(this.body, this.frame(i), this.program.distanceAt(start), bone, { start, end, fade: 0 }, newId(), space, prop);
  }
  addPin(edit: MotionEdit, i: number, range?: Pick<Pin, "start" | "end">) {
    const pin = this.target(i);
    // Only a length measured from the cursor can wrap. An explicit range is already complete.
    if (range) Object.assign(pin, range);
    else if (this.program.loop && tickAt(pin.start) + this.length > this.program.end) {
      const wrap = Math.min(tickAt(pin.start), tickAt(pin.start) + this.length - this.program.end);
      if (wrap) {
        const second = { ...pin, id: newId(), start: 0, end: wrap / FPS };
        if (pin.space === "world") second.target = xyz(vector(pin.target).sub(this.program.distanceAt(this.program.end / FPS)));
        edit.pins.push(second);
      }
    }
    edit.pins.push(pin);
    this.pin = pin.id;
    return pin;
  }
  poseKeys(edit: MotionEdit, i: number, bones = [this.bone], frame = this.frame(i)) {
    const layer = this.layerOf(edit);
    const against = layer.mode === "add" ? this.compile({ ...edit, layers: edit.layers.filter((l) => l.id !== layer.id) }).pose(i) : undefined;
    return bones.filter((b) => this.body.at.has(b)).map((bone) => keyAt(this.body, frame, bone, this.time(i), this.curve, against));
  }
  /** FK match on this frame only. A pin before or after it retains its target. */
  match(edit: MotionEdit, i: number) {
    const pin = this.selected(edit, i);
    if (!pin) return;
    const time = this.time(i);
    if (this.program.gripAt(time)?.support?.bone === pin.bone) throw new SaidError(t("Release the second grip before matching this hand."));
    if (edit.layers.length >= 32) throw new SaidError(t("A one-frame FK match needs a free layer."));
    const after = (tickAt(time) + 1) / FPS, prior = this.frame(i);
    const parts: Pin[] = [];
    if (pin.start < time - 1e-8) parts.push(pinSection(pin, pin.start, time));
    if (pin.end > after + 1e-8) parts.push(pinSection(pin, after, pin.end, parts.length ? newId() : pin.id));
    edit.pins.splice(edit.pins.indexOf(pin), 1, ...parts);
    // The FK sample cannot inherit an overlapping approach or release from another lock.
    for (const p of edit.pins) {
      if (p.bone !== pin.bone || !p.outside) continue;
      if (p.start > time) p.outside[0] = Math.min(p.outside[0], p.start - time);
      else if (p.end <= time) p.outside[1] = Math.min(p.outside[1], time - p.end);
    }
    this.pin = "";
    // A muted, masked or partial layer cannot reproduce the IK result. A lone key in a full
    // take would also move the limb outside the requested frame. Keep three local rotations only.
    const layer = newLayer(newId(), t("Match FK"), after);
    layer.start = time;
    layer.solo = edit.layers.some((l) => l.solo && !l.muted);
    layer.keys = limbOf(pin.bone).bones.map((bone) => keyAt(this.body, prior, bone, time, this.curve));
    edit.layers.push(layer);
    this.layer = edit.layers.length - 1;
    this.tool = "pose";
  }
  rotate(edit: MotionEdit, i: number, angles?: Point, move?: Point) {
    const frame = this.frame(i), [key] = this.poseKeys(edit, i);
    const l = this.layerOf(edit);
    if (angles) {
      const q = fromDegrees(angles);
      const parent = this.body.up.get(this.bone);
      if (this.world && parent) q.premultiply(frame.turn.get(parent)!.clone().invert());
      if (l.mode === "add") {
        const base = this.compile({ ...edit, layers: edit.layers.filter((layer) => layer.id !== l.id) }).pose(i);
        q.premultiply(localOf(this.body, base, this.bone).invert());
      }
      key.turn = xyzw(q.normalize());
    }
    if (move && this.bone === "hips") {
      const v = vector(move);
      if (l.mode === "add") v.sub(frame.at.get("hips")!).add(vector(key.move!));
      key.move = xyz(v);
    }
    setKeys(l, [key], true);
  }
  curl(edit: MotionEdit, i: number, degrees: number) {
    const hand: Side = this.bone.startsWith("left") ? "left" : "right";
    const fingers = [...this.body.at.keys()].filter((b) => b.startsWith(hand) && fingerOf(b) && (this.finger === "all" || b.includes(this.finger)));
    if (!fingers.length) throw new SaidError(t("This rig has no matching finger bones."));
    const keys = this.poseKeys(edit, i, fingers);
    for (const key of keys) {
      const bend = degrees * (hand === "left" ? -1 : 1);
      key.turn = xyzw(fromDegrees(key.bone.includes("Thumb") ? [0, bend, 0] : [0, 0, bend]));
    }
    setKeys(this.layerOf(edit), keys, true);
  }
  range(i: number) {
    return this.selection ?? { from: i, to: i, all: false };
  }
  keys(layer: Layer, i: number) {
    const { from, to, all } = this.range(i);
    return layer.keys.filter((k) => (all || k.bone === this.bone) && tickAt(k.time) >= from && tickAt(k.time) <= to);
  }
  splice(edit: MotionEdit, i: number, op: string, by: number) {
    const layer = this.layerOf(edit);
    const selection = this.keys(layer, i);
    const picked = new Set(selection);
    if (op === "delete" || op === "move") layer.keys = layer.keys.filter((k) => !picked.has(k));
    if (op === "delete") return;
    if (op === "mirror" || op === "mirrorHand") {
      const hand = this.bone.startsWith("left") ? "left" : "right";
      const bones = [...this.body.at.keys()].filter((b) => op === "mirror" || b.startsWith(hand) && (fingerOf(b) || b.endsWith("Hand")));
      setKeys(layer, this.poseKeys(edit, i, bones).map(reflected).filter((k) => this.body.at.has(k.bone)), true);
      return;
    }
    const keys = op === "paste" ? this.copied : selection;
    if (!keys.length) throw new SaidError(t("Select one or more keys."));
    const first = Math.min(...keys.map((k) => tickAt(k.time)));
    const offset = op === "paste" ? i - first : by;
    setKeys(layer, keys.map((k) => ({ ...k, time: (tickAt(k.time) + offset) / FPS, turn: xyzw(spin(k.turn)) })), false);
    this.selection = { from: first + offset, to: Math.max(...keys.map((k) => tickAt(k.time))) + offset, all: this.range(i).all };
  }
}
