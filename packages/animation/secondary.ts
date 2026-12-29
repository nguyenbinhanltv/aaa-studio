// The VRM manager remains the only solver. A clip samples it on the motion lattice, including after a seek.
import * as T from "three";
import type { VRMSpringBoneManager } from "@pixiv/three-vrm";
import { FPS } from "./text";

interface Tail {
  bone: T.Object3D;
  _currentTail: T.Vector3;
  _prevTail: T.Vector3;
}
const BYTES = 8 * 1024 * 1024;
const STRIDE = 10;
const STEP = 1 / FPS;

export function springClock(springs: VRMSpringBoneManager, pose: (time: number, delta: number) => void) {
  // As in hanging(), both tails matter. Here the raw centre-space coordinates must be restored verbatim.
  const list = [...springs.joints] as unknown as Tail[];
  if (!list.length || list.length > 2048 || new Set(list.map((j) => j.bone)).size !== list.length ||
      !list.every((j) => j._currentTail?.isVector3 && j._prevTail?.isVector3)) return;
  const capacity = Math.min(96, Math.floor(BYTES / (STRIDE * list.length * Float64Array.BYTES_PER_ELEMENT)));
  const saved = new Map<number, Float64Array>();
  let step = 0;
  function read() {
    const data = new Float64Array(list.length * STRIDE);
    for (let i = 0; i < list.length; i++) {
      const j = list[i], at = i * STRIDE;
      j.bone.quaternion.toArray(data, at);
      j._currentTail.toArray(data, at + 4);
      j._prevTail.toArray(data, at + 7);
    }
    return data;
  }
  function put(frame: number, data: Float64Array) {
    pose(frame * STEP, 0);
    for (let i = 0; i < list.length; i++) {
      const j = list[i], at = i * STRIDE;
      j.bone.quaternion.fromArray(data, at);
      j.bone.updateMatrix();
      j._currentTail.fromArray(data, at + 4);
      j._prevTail.fromArray(data, at + 7);
    }
    step = frame;
    springs.update(0);
  }
  function restart() {
    pose(0, 0);
    springs.reset();
    step = 0;
    saved.clear();
    saved.set(0, read());
  }
  function at(time: number) {
    if (!Number.isFinite(time) || time < 0 || time > 600.1) throw RangeError("Time outside the editable clip");
    const target = Math.floor(time * FPS + 1e-7);
    if (target < step || target - step > FPS) {
      let nearest = step <= target ? step : 0;
      for (const frame of saved.keys()) if (frame <= target && frame > nearest) nearest = frame;
      if (nearest !== step) put(nearest, saved.get(nearest)!);
    }
    const was = step;
    while (step < target) {
      pose(++step * STEP, STEP);
      if (step % FPS === 0 && !saved.has(step)) {
        if (saved.size >= capacity) {
          const frames = saved.keys();
          frames.next(); // frame zero is the origin
          saved.delete(frames.next().value!);
        }
        saved.set(step, read());
      }
    }
    // Interpolate the body at the presentation time, without advancing the springs a fraction of a tick.
    if (step === was || Math.abs(step * STEP - time) > 1e-8) pose(time, 0);
  }
  const withinBudget = (count: number) => Number.isInteger(count) && count >= 2 && count <= 36_001 && count * list.length <= 2_000_000;
  /** Work in short batches. Between batches the actual stage can keep playing or close the editor. */
  async function walk(count: number, keep: () => () => void, valid: () => boolean, each: (i: number) => void) {
    if (!withinBudget(count)) return false;
    let i = 0, next = () => put(0, saved.get(0)!);
    while (i < count) {
      if (!valid()) return false;
      const restore = keep(), entry = step, start = performance.now();
      try {
        next();
        do {
          at(i / FPS);
          each(i);
          i++;
        } while (i < count && performance.now() - start < 10);
        const frame = step, data = read();
        next = () => put(frame, data);
      } finally {
        step = entry;
        restore();
      }
      if (i < count) await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    return valid();
  }
  restart();
  return {
    at, restart, walk,
    bones: list.map((j) => j.bone),
    hold() {
      const data = read(), frame = step;
      return () => put(frame, data);
    },
    async sample(count: number, keep: () => () => void, valid: () => boolean) {
      if (!withinBudget(count)) return;
      const tracks = list.map(() => new Float32Array(count * 4));
      const done = await walk(count, keep, valid, (i) => {
        for (let k = 0; k < list.length; k++) list[k].bone.quaternion.toArray(tracks[k], i * 4);
      });
      if (done) return tracks;
    },
  };
}
