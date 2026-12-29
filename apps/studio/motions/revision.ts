// A derived clip keeps the identity of each input. Only the editor loads this module's source motions into its working set.
import type { VRM } from "@pixiv/three-vrm";
import * as T from "three";
import type { Body } from "../../../packages/animation/body";
import type { Motion } from "../../../packages/animation/clip";
import type { MotionEdit, Origin } from "../../../packages/animation/edit";
import { compileEdit } from "../../../packages/animation/evaluate";
import { stricter, type Notes } from "../../../packages/animation/file";
import { revisionOf, rigOfEdit } from "../../../packages/animation/identity";
import { FPS, type Entry } from "../../../packages/animation/text";
import { sourceAt } from "../../../packages/animation/timing";
import { giving } from "../../../packages/animation/transfer";
import { inHand, noteOf } from "../../../packages/animation/weapon";
import { eyesOf } from "./eyes";
import { isOwn } from "./given";
import type { Laid } from "./onbody";
import { files } from "./shelf";

type Input = Entry | Laid;
export type Reader = (id: string) => Input | undefined;

export interface Revision {
  id: string;
  edit: MotionEdit;
  base: Input;
  inputs: Map<string, Input>;
}

function sameInputs(revision: Revision, read: Reader) {
  for (const [id, input] of revision.inputs) if (read(id) !== input) return false;
  return true;
}

function notesOf(body: Body, of: Input, motion: Motion): Notes {
  if ("recorded" in of) {
    const { rights } = of.notes, said = files.peek()?.find((x) => x.id === of.id)?.rights;
    return said ? { ...of.notes, rights: { scope: stricter(rights.scope, said.scope), author: said.author || rights.author,
      licence: said.licence || rights.licence, source: said.source || rights.source } } : of.notes;
  }
  const { author, source, licence } = of.from;
  return { rights: { author, source, licence, scope: isOwn(of.id) ? "private" : "redistributable" }, inPlace: false,
    ...(motion.sword && { sword: noteOf(body, inHand(body, motion.sword), motion.frames.length - 1) }) };
}

/** The same source in memory may have acquired more restrictive terms since the draft began. */
export function rightsNow(of: Revision, body: Body, motion: Motion) {
  const notes = notesOf(body, of.base, motion);
  const rights = { ...notes.rights, scope: stricter(of.edit.scope, notes.rights.scope) };
  for (const input of of.inputs.values()) {
    if (input === of.base) continue;
    const more = notesOf(body, input, motion).rights;
    rights.scope = stricter(rights.scope, more.scope);
    for (const field of ["author", "source", "licence"] as const) {
      if (more[field] && more[field] !== rights[field]) rights[field] = [rights[field], more[field]].filter(Boolean).join(" / ");
    }
  }
  return { ...notes, rights };
}

export function revisions(body: Body, written: (input: Entry) => Motion) {
  const cached = new Map<Input, Motion>(), origins = new WeakMap<Input, Origin>();
  function origin(of: Input): Origin {
    const old = origins.get(of);
    if (old) return old;
    const source = { clip: of.id, hash: "recorded" in of ? of.hash : revisionOf(JSON.stringify(of.is)) };
    origins.set(of, source);
    return source;
  }
  function* work(input: Input): Generator<undefined, Motion> {
    const had = cached.get(input);
    if (had) return had;
    const motion = "recorded" in input ? yield* giving(input.recorded, body) : written(input);
    cached.set(input, motion);
    let count = [...cached.values()].reduce((sum, m) => sum + m.frames.length, 0);
    while (cached.size > 1 && (cached.size > 5 || count > 5400)) {
      const first = cached.keys().next().value!;
      count -= cached.get(first)!.frames.length;
      cached.delete(first);
    }
    return motion;
  }
  function binding(edit: MotionEdit, read: Reader): Revision | undefined {
    const inputs = new Map<string, Input>();
    for (const from of [edit.source, ...edit.poseSources ?? [], ...edit.layers.flatMap((l) => l.from ?? [])]) {
      const of = read(from.clip);
      if (!of || origin(of).hash !== from.hash) return;
      inputs.set(from.clip, of);
    }
    return { id: edit.id, edit, inputs, base: inputs.get(edit.source.clip)! };
  }
  function* working(of: Revision) {
    const { edit, base, inputs } = of, motion = yield* work(base);
    const layers = new Map<string, Motion>();
    const playing = new Set(edit.layers.flatMap((l) => l.from ? [l.from.clip] : []));
    for (const [id, input] of inputs) {
      if (!playing.has(id)) continue;
      if (input === base) layers.set(id, motion);
      else {
        yield;
        layers.set(id, yield* work(input));
      }
    }
    return compileEdit(body, motion, edit, (from) => layers.get(from.clip));
  }
  function input(of: Input) {
    const steps = work(of);
    let step = steps.next();
    while (!step.done) step = steps.next();
    const motion = step.value;
    return { body, motion, rig: rigOfEdit(body), source: origin(of), fps: "recorded" in of ? of.fps : FPS, notes: notesOf(body, of, motion) };
  }
  return { binding, working, input, sameInputs, clear: () => cached.clear(), remove: (of: Input) => cached.delete(of) };
}

/** Preserve imported face and gaze channels in preview, even when the keys of the body are retimed. */
export function faceOfEdit(vrm: VRM, { edit, base }: Revision, program: ReturnType<typeof compileEdit>) {
  const source = "recorded" in base ? base.face : eyesOf(vrm, base);
  if (!edit.clock.length && !program.expressions.size) return source;
  const times = Float32Array.from({ length: program.end + 1 }, (_, i) => i / FPS);
  const names = new Map<string, string>();
  for (const expression of program.expressions) {
    const name = vrm.expressionManager?.getExpressionTrackName(expression);
    if (name) names.set(name, expression);
  }
  const result = source.map((track) => {
    const expression = names.get(track.name), size = track.getValueSize(), values = new Float32Array(times.length * size);
    names.delete(track.name);
    const sampler = track instanceof T.QuaternionKeyframeTrack
      ? new T.QuaternionLinearInterpolant(track.times, track.values, size)
      : new T.LinearInterpolant(track.times, track.values, size);
    times.forEach((t, i) => {
      const time = i === program.end && program.loop ? 0 : t;
      const v = sampler.evaluate(sourceAt(edit.clock, time));
      if (expression && size === 1) values[i] = program.valueAt(expression, time, v[0]);
      else values.set(v, i * size);
    });
    const out = track.clone();
    out.times = times;
    out.values = values;
    return out;
  });
  for (const [name, expression] of names) {
    const values = times.map((t, i) => program.valueAt(expression, i === program.end && program.loop ? 0 : t, 0));
    result.push(new T.NumberKeyframeTrack(name, times, values));
  }
  return result;
}
