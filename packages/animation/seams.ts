// Measure the solved path in metres, including displacement outside the mixer. Only a foot
// supporting weight at both ends of a step contributes to the support reading.
import { MathUtils } from "three";
import type { Motion } from "./clip";
import { tickAt, type MotionEdit } from "./edit";
import { activeLayers } from "./evaluate";
import { SIDES, type Human, type Side } from "./human";
import { travel } from "./pins";
import { FPS } from "./text";

export function seams(edit: MotionEdit, motion: Motion) {
  const { frames, stands } = motion, end = frames.length - 1;
  function measure(first: number, last: number, label: string) {
    const point = (bone: Human, i: number) => travel(motion, i / FPS).add(frames[i].at.get(bone)!);
    const velocity = (i: number) => point("hips", i).sub(point("hips", i - 1));
    const support = (s: Side, i: number) => stands[s].some(([a, b]) => a <= i && i <= b || b > end && i <= b - end);
    const peak = () => ({ at: first, value: 0 });
    const step = peak(), turn = peak(), speed = peak();
    const raise = (peak: { at: number; value: number }, at: number, value: number) => {
      if (value > peak.value) { peak.value = value; peak.at = at; }
    };
    let ankle: ReturnType<typeof peak> | undefined;
    let previous = first > 1 ? velocity(first - 1) : undefined;
    for (let i = Math.max(1, first); i <= last; i++) {
      const now = velocity(i), prev = frames[i - 1].turn.get("hips")!;
      raise(step, i, 1000 * now.length());
      raise(turn, i, MathUtils.RAD2DEG * prev.angleTo(frames[i].turn.get("hips")!));
      if (previous) raise(speed, i, FPS * now.distanceTo(previous));
      previous = now;
      for (const side of SIDES) {
        if (!support(side, i - 1) || !support(side, i)) continue;
        const bone = `${side}Foot` as const;
        raise(ankle ??= peak(), i, 1000 * point(bone, i).distanceTo(point(bone, i - 1)));
      }
    }
    if (motion.loop && last === end && previous && end > 0) raise(speed, end, FPS * previous.distanceTo(velocity(1)));
    return { label, first, last, step, turn, speed, ankle };
  }
  const rows = activeLayers(edit).filter((l) => l.weight > 0 && l.join && (!l.mask.length || l.mask.includes("hips"))).map((l) =>
    measure(Math.min(tickAt(l.start), end), Math.min(end, tickAt(Math.min(l.start + l.fade, l.end)) + 1), l.name));
  if (motion.loop && end) rows.push(measure(Math.max(0, end - 1), end, ""));
  return rows;
}
