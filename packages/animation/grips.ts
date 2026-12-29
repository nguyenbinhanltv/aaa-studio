// A grip belongs to a particular take and its local clock. Changes on the draft override the take until
// the next key. A VRMA sword note can describe one socket, with as many drawn intervals as it needs.
import * as T from "three";
import { moved, type Body, type Frame } from "./body";
import type { Pin } from "./edit";
import type { compileEdit } from "./evaluate";
import type { Notes } from "./file";
import type { Human } from "./human";
import { xyz, xyzw } from "./pins";
import { FPS } from "./text";
import { inHand, noteOf, type InHand } from "./weapon";

type Held = { start: number; last: number; prop: InHand };
export type GripTrack = ReturnType<typeof gripTrack>;
export function gripTrack(body: Body, program: ReturnType<typeof compileEdit>, read: (id: string) => Notes["sword"]) {
  const held: Held[] = [], sources = new Map<string, InHand | undefined>();
  let common = true;
  const frames: (InHand | undefined)[] = [];
  for (let i = 0; i <= program.end; i++) {
    const key = program.gripAt(i / FPS);
    let prop = key?.prop;
    if (!key) {
      const { id, motion, frame } = program.sampleAt(i);
      if (!sources.has(id)) {
        const entry = read(id), side = entry?.hand ?? motion.sword;
        sources.set(id, side && inHand(body, side, entry));
      }
      const found = sources.get(id);
      // The renderer asks drawn() in output time. Visibility has already been resolved in source time here.
      if (found?.drawn(Math.round(frame))) prop = found;
    }
    if (!prop) {
      frames.push(undefined);
      continue;
    }
    const last = held.at(-1), first = held[0]?.prop;
    const same = (one: InHand) => one.hand === prop.hand && one.rest.equals(prop.rest);
    if (first && !same(first)) common = false;
    if (last && last.last === i - 1 && same(last.prop)) last.last++;
    else held.push({ start: i, last: i, prop: { ...prop, drawn: () => true } });
    frames.push(held.at(-1)!.prop);
  }
  const first = held[0]?.prop;
  const note = common && first && held.length <= 2000 ? noteOf(body, first, program.end) : undefined;
  if (note) note.drawn = held.map(({ start, last }) => [start, last]);
  const at = (seconds: number) => frames[Math.max(0, Math.min(program.end, Math.round(seconds * FPS)))];
  return { held, at, note, first };
}

/** Match the new hand to the old socket in the same sample, including the rest orientation of an A-pose.
 * The resulting editable pin fades over the approach and the release. A pin owning the same limb is a conflict. */
export function passPin(body: Body, pose: Frame, distance: T.Vector3, from: InHand, to: InHand, frame: number, end: number, id: string): Pin {
  const hand: Human = `${from.hand}Hand`, bone = `${to.hand}Hand` as const;
  const world = moved(body, pose, [hand]).get(hand)!.multiply(from.rest);
  const transform = world.multiply(to.rest.clone().invert());
  const target = body.at.get(bone)!.clone().applyMatrix4(transform).add(distance);
  const q = new T.Quaternion().setFromRotationMatrix(transform).multiply(body.tpose.get(bone)!.clone().invert()).normalize();
  const width = Math.min(frame, 6, end - frame);
  if (width < 1 || from.hand === to.hand) throw Error("Choose a handover inside the take");
  return { id, bone, space: "world", start: (frame - width) / FPS, end: (frame + width) / FPS,
    fade: width / FPS, target: xyz(target), turn: xyzw(q), tip: [0, 0, 0] };
}
