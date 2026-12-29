// Deliberately small interchange. Neko v1 pins are in the scene, at the joint (not at the shoe).
// Raw rotation tracks depend on the original skeleton's rest basis and must arrive baked in GLB or FBX.
import { type End, type Pin, type Point, type Spin, firstTick, lastTick, tickAt, validEdit, type MotionEdit } from "./edit";
import { isJson } from "./glb";
import { FPS } from "./text";

const limbs = new Map<string, End>([["left-hand", "leftHand"], ["right-hand", "rightHand"], ["left-foot", "leftFoot"], ["right-foot", "rightFoot"]]);
const check = (v: unknown) => { if (!v) throw Error("Invalid interchange data"); };
const vec = (v: unknown, size: number) => Array.isArray(v) && v.length === size && v.every(Number.isFinite);
const text = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.length <= 120 && !/[\p{Cc}\p{Cf}]/u.test(s);

export function nekoPins(raw: unknown, edit: MotionEdit, scale: number, id: () => string) {
  if (!isJson(raw) || raw.format !== "neko-animation" || raw.version !== 1 || !Array.isArray(raw.clips) || raw.clips.length > 256)
    throw Error("Expected Neko Animation project.json v1");
  const clip = raw.clips.find((c) => isJson(c) && c.id === raw.active) ?? (raw.clips.length === 1 && raw.clips[0]);
  if (!isJson(clip) || !Array.isArray(clip.pins) || !isJson(clip.tracks) || typeof clip.fps !== "number" || typeof clip.length !== "number")
    throw Error("Missing active clip");
  const { fps, length } = clip;
  check(fps >= 1 && fps <= 240 && Number.isInteger(length) && length > 0 && length / fps <= 600 && scale >= 0.0001 && scale <= 10000);
  check(clip.pins.length + edit.pins.length <= 512 && lastTick(edit) / FPS + 1 / FPS >= length / fps);
  const pins: Pin[] = [];
  for (const p of clip.pins) {
    const bone = isJson(p) && typeof p.limb === "string" && limbs.get(p.limb);
    if (!bone || !isJson(p) || typeof p.start !== "number" || typeof p.ease !== "number" || !(p.end === null || typeof p.end === "number"))
      throw Error("Unsupported pin");
    const until = p.end ?? length + 1;
    check(Number.isInteger(p.start) && p.start >= 0 && p.start <= length && Number.isInteger(until) && until > p.start && until <= length + 1);
    check(vec(p.pos, 3) && vec(p.rot, 4) && typeof p.lockRot === "boolean" && p.ease >= 0 && p.ease <= fps * 600);
    check(firstTick(p.start / fps) < Math.min(lastTick(edit) + 1, firstTick(until / fps)));
    pins.push({ id: id(), bone, start: p.start / fps, end: Math.min((lastTick(edit) + 1) / FPS, until / fps),
      space: "world", target: (p.pos as Point).map((v) => v * scale) as Point, tip: [0, 0, 0], fade: 0,
      ...(p.ease > 0 && { outside: [p.ease / fps, p.ease / fps] as [number, number] }),
      ...(p.lockRot === true && { turn: (p.rot as Spin).slice() as Spin }) });
  }
  const next = { ...edit, pins: [...edit.pins, ...pins], scope: "private" as const };
  check(pins.length && validEdit(next));
  return { next, tracks: Object.keys(clip.tracks).length, pins: pins.length, fps };
}

export function spineEvents(raw: unknown) {
  if (!isJson(raw) || !isJson(raw.skeleton) || !/^4\.1(?:\.|$)/.test(String(raw.skeleton.spine)) || !isJson(raw.animations))
    throw Error("Expected Spine 4.1 JSON");
  const entries = Object.entries(raw.animations);
  check(entries.length <= 500);
  const out: { action: string; name: string; time: number; frame: number }[] = [];
  for (const [action, a] of entries) {
    if (!text(action) || !isJson(a)) throw Error("Malformed animation");
    if (a.events === undefined) continue;
    if (!Array.isArray(a.events) || out.length + a.events.length > 4096) throw Error("Too many events");
    for (const e of a.events) {
      if (!isJson(e) || !text(e.name)) throw Error("Malformed event");
      const time = e.time ?? 0;
      if (typeof time !== "number" || !(time >= 0 && time <= 600)) throw Error("Invalid time");
      out.push({ action, name: e.name, time, frame: tickAt(time) });
    }
  }
  return out;
}

/** Event timeline fragment for a Spine 4.1 project which already defines the event names. */
export function eventFragment(name: string, events: { name: string; time: number }[]) {
  check(text(name) && events.length <= 4096);
  const keys = events.map(({ name, time }) => {
    check(text(name) && time >= 0 && time <= 600);
    return { time, name };
  }).sort((a, b) => a.time - b.time);
  return { animations: { [name]: { events: keys } } };
}
