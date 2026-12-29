// A recorded motion on another body. The turns of the bones are those of the source; the hips go by the length of the leg; and
// what touched the floor touches it again, on the shoes this body wears.
import * as T from "three";
import { clearArms, easeWrists, handTo, whole } from "./armsover";
import type { Body, Frame } from "./body";
import type { Motion } from "./clip";
import { ankleOf, putDown } from "./footing";
import { HUMANS, SIDES } from "./human";
import { busy, freeOf, layHands } from "./laying";
import { rigOfEdit } from "./identity";
import { standsAt, type Recorded } from "./recorded";
import { Standing } from "./solve";
import { turnsFor } from "./turns";

const UP = new T.Vector3(0, 1, 0);

/** The motion on that body, as a written one is on it (clip.ts). */
export function givenTo(recorded: Recorded, body: Body): Motion {
  const work = giving(recorded, body);
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}
/** The same with rests between its parts, for a page that has a picture to draw. */
export function* giving(recorded: Recorded, body: Body): Generator<undefined, Motion> {
  const { frames, loop, speed, aside, stands, baked } = recorded;
  if (baked && baked.rig === rigOfEdit(body) && [...body.at.keys()].every((bone) => recorded.offset.has(bone))) {
    // A second automatic foot/hand pass would move a hand the author deliberately lifted off a surface.
    const floor = standsAt(body), out: Frame[] = [];
    for (let i = 0; i < frames.length - Number(loop); i++) {
      const frame = frames[i], on = new Standing(body);
      on.at.set("hips", frame.at.get("hips")!.clone().multiplyScalar(body.k).addScaledVector(UP, floor));
      for (const bone of HUMANS) if (body.at.has(bone)) on.set(bone, frame.turn.get(bone)!);
      out.push({ at: on.at, turn: on.turn });
      if (i % 32 === 31) yield;
    }
    if (loop) out.push(out[0]);
    return { frames: out, loop, speed: speed * body.k, ...(aside && { aside: aside * body.k }), stands, rests: recorded.rests,
      free: freeOf(recorded), down: recorded.down ?? [], sits: [], leans: [], hits: baked.hits, way: baked.way };
  }
  const
    // The first frame of a loop comes once more at its end, and is solved once.
    own = loop ? frames.slice(0, -1) : frames,
    turns = turnsFor(recorded, body),
    hips = hipsOf(recorded, body);
  const on = own.map((frame) => {
    const standing = new Standing(body),
      turn = turns(frame);
    standing.at.set("hips", hips(frame, turn("hips")));
    for (const bone of HUMANS) if (body.at.has(bone)) standing.set(bone, turn(bone));
    return standing;
  });
  putDown(recorded, body, own, on);
  yield;
  for (const frame of on) for (const side of SIDES) handTo(whole(frame), side, frame.place(`${side}Hand`));
  const free = freeOf(recorded);
  clearArms(body, on, free, (i, side) => busy(recorded, i, side), loop);
  yield;
  yield* layHands(recorded, body, own, on);
  easeWrists(on);
  const out: Frame[] = on.map((standing) => {
    const { turn, at } = whole(standing);
    return { turn, at };
  });
  if (loop) out.push(out[0]);
  return { frames: out, loop, speed: speed * body.k, ...(aside && { aside: aside * body.k }), stands, free, rests: recorded.rests, sits: [], down: recorded.down ?? [], leans: [] };
}
/** Where the hips are: the middle between the legs is as high over the ankles as it was, by the length of the leg. */
function hipsOf(recorded: Recorded, body: Body) {
  const middle = (of: ReadonlyMap<string, T.Vector3>) => of.get("leftUpperLeg")!.clone().add(of.get("rightUpperLeg")!).multiplyScalar(0.5),
    there = middle(recorded.offset),
    here = middle(body.offset),
    ankle = body.at.get("leftFoot")!.y,
    was = ankleOf(recorded, "left");
  return ({ turn, at }: Frame, now: T.Quaternion) => {
    const legs = there.clone().applyQuaternion(turn.get("hips")!).add(at.get("hips")!);
    legs.y -= was;
    return legs.multiplyScalar(body.k).addScaledVector(UP, ankle).sub(here.clone().applyQuaternion(now));
  };
}
