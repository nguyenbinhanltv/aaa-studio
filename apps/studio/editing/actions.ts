// All operations work on an unshared copy. The desk commits it only after validation and evaluation on the current rig.
import { CURVES, firstTick, inRange, lastTick, newLayer, spanOf, tickAt, type Curve, type Key, type Layer, type MotionEdit, type Pin, type Point } from "../../../packages/animation/edit";
import { stricter } from "../../../packages/animation/file";
import { passPin } from "../../../packages/animation/grips";
import type { Human } from "../../../packages/animation/human";
import { limbOf, pinSection, propOf, rebasePin, vector, xyz, xyzw, type Residual } from "../../../packages/animation/pins";
import { FPS } from "../../../packages/animation/text";
import { sourceAt, withClock } from "../../../packages/animation/timing";
import { SaidError, t } from "../lang";
import { newId } from "../project/laid";
import { fromDegrees, isEnd, maskOf, setKeys, type Pose } from "./pose";

export interface Action {
  op: string;
  value?: string | number | boolean;
  bone?: Human;
  point?: Point;
  frame?: number;
  id?: string;
  range?: [number, number];
  keys?: Key[];
  pin?: Pin;
  layer?: Partial<Layer>;
}

const seconds = (f: number) => Math.round(f) / FPS;
const collide = () => new SaidError(t("Check the frame range, active layer and overlapping locks."));
export const nextId = () => "edit-" + newId();

function timing(pose: Pose, edit: MotionEdit, op: string, i: number, value: number) {
  const { start, end, rate } = pose;
  const duration = lastTick(edit) / FPS;
  const clock = edit.clock.length ? edit.clock : [{ time: 0, source: 0 }, { time: duration, source: edit.duration }];
  const at = (f: number) => ({ time: seconds(f), source: sourceAt(clock, seconds(f)) });
  if (op === "resetTime") return withClock(edit, []);
  if (op === "hold") {
    const time = seconds(i), shift = seconds(value);
    if (shift <= 0 || i >= lastTick(edit)) throw collide();
    return withClock(edit, [...clock.filter((k) => k.time < time), at(i),
      { ...at(i), time: time + shift }, ...clock.filter((k) => k.time > time).map((k) => ({ ...k, time: k.time + shift }))], (t) => t <= time ? t : t + shift);
  }
  if (op === "split") {
    const key = at(i);
    if (clock.some((k) => tickAt(k.time) === i)) throw collide();
    return { ...edit, clock: [...clock, key].sort((a, b) => a.time - b.time) };
  }
  if (op === "knot") {
    if (!edit.clock[i]) throw collide();
    edit.clock[i].source = value;
    return edit;
  }
  if (!(start >= 0 && start < end && end <= lastTick(edit) && rate > 0)) throw collide();
  const a = at(start), b = at(end), middle = clock.filter((k) => k.time > a.time && k.time < b.time);
  if (op === "trim") return withClock(edit, [a, ...middle, b].map((k) => ({ ...k, time: k.time - a.time })), (t) => t - a.time);
  const change = (time: number) => a.time + seconds((time - a.time) * FPS / rate);
  const delta = change(b.time) - b.time;
  const remap = [a, ...middle, b].map((k, j) => ({ ...k, time: change(k.time), ramp: j < middle.length + 1 && op === "ramp" }));
  return withClock(edit, [...clock.filter((k) => k.time < a.time), ...remap,
    ...clock.filter((k) => k.time > b.time).map((k) => ({ ...k, time: k.time + delta }))], (t) => t <= a.time ? t : t >= b.time ? t + delta : change(t));
}

function addTake(pose: Pose, edit: MotionEdit, i: number, join: boolean) {
  const input = pose.input(pose.take);
  const layer = newLayer(newId(), pose.take, spanOf(edit));
  layer.from = input.source;
  edit.scope = stricter(edit.scope, input.notes.rights.scope);
  layer.mask = join ? [] : maskOf(pose.mask, pose.body, pose.bone);
  layer.root = join ? "align" : "stay";
  const start = join ? Math.max(0, lastTick(edit) - pose.blend) : i;
  layer.start = seconds(start);
  layer.fade = seconds(pose.blend);
  if (join) {
    layer.join = true;
    layer.fadeOut = 0;
    const next = layer.start + (input.motion.frames.length - 1) / FPS;
    const last = lastTick(edit) / FPS;
    if (next <= last) throw collide();
    const points = edit.clock.length ? edit.clock : [{ time: 0, source: 0 }, { time: last, source: edit.duration }];
    edit.clock = [...points, { time: next, source: points.at(-1)!.source }];
    layer.end = next + 1 / FPS;
  }
  edit.layers.push(layer);
  pose.layer = edit.layers.length - 1;
}

export function change(pose: Pose, draft: MotionEdit, i: number, a: Action): MotionEdit {
  const edit = structuredClone(draft), { op, point } = a, value = Number(a.value);
  const layer = () => pose.layerOf(edit);
  const time = pose.time(i);
  const pin = () => {
    const p = a.id ? edit.pins.find((p) => p.id === a.id) : pose.selected(edit, i, true);
    if (!p) throw collide();
    return p;
  };
  switch (op) {
    case "name": edit.name = String(a.value).trim(); break;
    case "pin": {
      const range = a.range && { start: seconds(a.range[0]), end: seconds(a.range[1]) };
      const p = pose.addPin(edit, i, range);
      if (point) p.target = point;
      break;
    }
    case "pinValue": {
      if (!a.pin) throw collide();
      const at = edit.pins.findIndex((p) => p.id === a.pin!.id);
      if (at === -1) edit.pins.push(a.pin);
      else edit.pins[at] = a.pin;
      pose.pin = a.pin.id;
      break;
    }
    case "match": pose.match(edit, i); break;
    case "removePin": edit.pins.splice(edit.pins.indexOf(pin()), 1); pose.pin = ""; break;
    case "splitPin": {
      const p = pin();
      if (time <= p.start || time >= p.end) throw collide();
      const other = pinSection(p, time, p.end, newId());
      edit.pins.splice(edit.pins.indexOf(p), 1, pinSection(p, p.start, time), other);
      pose.pin = other.id;
      break;
    }
    case "pinRange": {
      const p = pin();
      if (a.range) {
        // Preserve subframe input on an untouched boundary.
        if (a.range[0] !== firstTick(p.start)) p.start = seconds(a.range[0]);
        if (a.range[1] !== firstTick(p.end)) p.end = seconds(a.range[1]);
      } else {
        p.fade = seconds(value);
        delete p.inset;
      }
      break;
    }
    case "pinBefore": case "pinAfter": {
      const p = pin();
      if (!p.outside) throw collide();
      p.outside[op === "pinBefore" ? 0 : 1] = value / FPS;
      break;
    }
    case "space": {
      const p = pin(), { frame, distance, prop } = pose.pinBasis(p, i);
      if (a.value === "prop" && (!prop || p.bone === prop.hand + "Hand")) throw new SaidError(t("A prop must be driven by another hand."));
      Object.assign(p, rebasePin(pose.body, frame, p, a.value as Pin["space"], distance, prop));
      break;
    }
    case "lock": {
      const p = pin();
      if (p.turn) delete p.turn;
      else p.turn = pose.target(i, p.space, p.bone).turn;
      break;
    }
    case "orientation": pin().turn = xyzw(fromDegrees(point!)); break;
    case "pole": {
      const p = pin();
      if (point) p.pole = point;
      else delete p.pole;
      break;
    }
    case "target": pin().target = point!; break;
    case "snap": {
      const p = pin();
      if (p.space !== "world" || !p.bone.endsWith("Foot")) throw collide();
      p.target[1] = value;
      break;
    }
    case "rotate": case "translate":
      pose.rotate(edit, i, op === "rotate" ? point : undefined, op === "translate" ? point : undefined);
      break;
    case "offset": {
      const l = newLayer(newId(), t("Offset"), spanOf(edit));
      l.mode = "add";
      if (a.range) [l.start, l.end] = a.range.map(seconds);
      l.fade = seconds(Number(a.value ?? 0));
      l.keys.push({ time, bone: "hips", move: point!, turn: [0, 0, 0, 1], curve: "hold" });
      edit.layers.push(l);
      pose.layer = edit.layers.length - 1;
      break;
    }
    case "key": case "pose": case "rest": case "fitKeys": {
      const l = layer();
      const keys = a.keys ?? pose.poseKeys(edit, i, op === "key" ? [pose.bone] : [...pose.body.at.keys()]);
      if (op === "rest") for (const k of keys) {
        k.turn = [0, 0, 0, 1];
        if (k.move) k.move = xyz(pose.body.at.get("hips")!);
      }
      setKeys(l, keys, true);
      break;
    }
    case "curl": pose.curl(edit, i, value); break;
    case "expression": {
      const l = layer();
      if (!pose.face) throw collide();
      l.face = l.face.filter((k) => k.expression !== pose.face || tickAt(k.time) !== tickAt(time));
      l.face.push({ time, curve: pose.curve, expression: pose.face, value });
      break;
    }
    case "curve": {
      if (!CURVES.includes(a.value as Curve)) throw collide();
      pose.curve = a.value as Curve;
      for (const key of pose.keys(layer(), i)) key.curve = pose.curve;
      break;
    }
    case "move": case "paste": case "duplicate": case "delete": case "mirror": case "mirrorHand":
      pose.splice(edit, i, op, value || 1);
      break;
    case "layer": {
      const l = layer();
      Object.assign(l, a.layer);
      if (l.root !== "align") delete l.join;
      break;
    }
    case "mask": layer().mask = maskOf(String(a.value), pose.body, pose.bone); break;
    case "newLayer":
      edit.layers.push(newLayer(newId(), t("Layer {n}", { n: edit.layers.length + 1 }), spanOf(edit)));
      pose.layer = edit.layers.length - 1;
      break;
    case "removeLayer":
      edit.layers.splice(pose.layer, 1);
      pose.layer = Math.max(0, pose.layer - 1);
      layer();
      break;
    case "order": {
      const next = pose.layer + value;
      if (!edit.layers[next]) throw collide();
      edit.layers.splice(next, 0, ...edit.layers.splice(pose.layer, 1));
      pose.layer = next;
      break;
    }
    case "take": case "join": addTake(pose, edit, i, op === "join"); break;
    case "grip": {
      const old = edit.grips.find((g) => tickAt(g.time) === tickAt(time));
      if (old?.hand === a.value && !point) break;
      if (old?.catchPin) edit.pins = edit.pins.filter((p) => p.id !== old.catchPin);
      edit.grips = edit.grips.filter((g) => g !== old);
      if (a.value === "remove") break;
      const key = { time, hand: a.value as "left" | "right" | "away", ...(point && { support: point }) };
      const from = time > 0 && pose.stand.editResult()?.prop(old ? time - 1 / FPS : time);
      const to = propOf(pose.body, key);
      if (from && to && from.hand !== to.hand) {
        if (i >= pose.program.end) throw collide();
        const transfer = passPin(pose.body, pose.frame(i), pose.program.distanceAt(time), from, to, i, pose.program.end, "pass-" + newId());
        edit.pins.push(transfer);
        edit.grips.push({ ...key, catchPin: transfer.id });
        edit.grips.sort((a, b) => a.time - b.time);
        const results: Residual[] = [];
        pose.compile(edit).pose(i, results);
        const test = results.find((r) => r.id === transfer.id);
        if (!test || test.mm > 2 || (test.degrees ?? 0) > 0.5)
          throw new SaidError(t("Bring both hands within reach before passing the sword, or hide it first."));
      } else {
        edit.grips.push(key);
        edit.grips.sort((a, b) => a.time - b.time);
      }
      break;
    }
    case "socket": {
      const key = edit.grips.filter((g) => g.time <= time).at(-1);
      if (!key || key.hand === "away") throw collide();
      if (a.value === "turn") key.turn = xyzw(fromDegrees(point!));
      else if (point) key.support = point;
      else delete key.support;
      break;
    }
    case "speed": case "ramp": case "hold": case "split": case "trim": case "resetTime": case "knot":
      return timing(pose, edit, op, i, value);
    case "correct": {
      if (!isEnd(pose.bone)) throw collide();
      const p = pose.selected(edit, i) ?? pose.addPin(edit, i);
      if (a.value === "floor") p.target[1] = 0;
      else {
        const distance = pose.program.distanceAt(time);
        const frame = pose.frame(i);
        const spot = pose.target(i, p.space);
        const aim = vector(spot.target);
        const upper = limbOf(p.bone).bones[0];
        if (p.space === "world") aim.lerp(frame.at.get(upper)!.clone().add(distance), 0.005);
        p.target = xyz(aim);
      }
      break;
    }
    default: throw collide();
  }
  return edit;
}

export function conflicts(edit: MotionEdit) {
  return edit.layers.filter((l) => l.from && !l.muted).some((l, i, active) =>
    active.slice(i + 1).some((r) => (inRange(l, r.start) || inRange(r, l.start)) &&
      (!l.mask.length || !r.mask.length || r.mask.some((b) => l.mask.includes(b)))));
}
