// The turns of a recorded motion on another skeleton. What both have goes over as it is. A back, a neck or a hand with other
// bones shares out the same way between them.
import * as T from "three";
import type { Body, Frame } from "./body";
import { alike, fingersOf } from "./fingers";
import { FINGERS, HUMANS, JOINTS, SIDES, THUMB, type Human } from "./human";
import type { Recorded } from "./recorded";

/** How much of the way from the hips to the chest, and from there to the head, the texts give each bone (solve.ts). */
const BACK = [["spine", 0.3], ["chest", 0.35], ["upperChest", 0.35]] as const,
  NECK = [["neck", 0.4], ["head", 0.6]] as const;
const NONE = new T.Quaternion();
/** How far the fingers of a hand are closed about which the source says nothing. */
export const LOOSE = 0.28;

/** Reads a frame: the turn of a bone away from the T-pose, for one that hangs where it hangs on this body. */
export type Turns = (frame: Frame) => (bone: Human) => T.Quaternion;
export function turnsFor({ offset }: Pick<Recorded, "offset">, body: Body): Turns {
  const had = (bone: Human) => offset.has(bone),
    has = (bone: Human) => body.at.has(bone),
    shares = [...shared(BACK, "hips", had, has), ...shared(NECK, last(BACK, had) ?? "hips", had, has)],
    along = new Map(shares.map((share) => [share.bone, share])),
    straight = new Map([...pointing(offset, body), ...SIDES.flatMap((side) => fingersOf(side, alike(LOOSE))).filter(([bone]) => !had(bone.replace(/(Proximal|Intermediate|Distal)$/, "Proximal") as Human))]),
    // What the source does not have goes with the bone it hangs on.
    stands = (bone: Human): Human => {
      if (had(bone)) return bone;
      if (bone.endsWith("Shoulder")) return last(BACK, had) ?? "hips";
      if (bone.endsWith("Toes")) return bone.replace("Toes", "Foot") as Human;
      const joint = [...JOINTS].reverse().find((j) => !bone.endsWith(j) && had(bone.replace(/(Proximal|Intermediate|Distal)$/, j) as Human));
      return bone.replace(joint ? /(Proximal|Intermediate|Distal)$/ : /(Thumb|Index|Middle|Ring|Little).*/, joint ?? "Hand") as Human;
    },
    from = new Map(HUMANS.filter(has).map((bone) => [bone, along.has(bone) ? null : stands(bone)]));
  return ({ turn }) =>
    (bone) => {
      const share = along.get(bone);
      if (share) return turn.get(share.from)!.clone().slerp(turn.get(share.to)!, share.at);
      const q = turn.get(from.get(bone)!)!.clone(),
        by = straight.get(bone);
      return by ? q.multiply(by) : q;
    };
}
type Row = readonly (readonly [Human, number])[];
const last = (row: Row, had: (bone: Human) => boolean) => row.map(([bone]) => bone).filter(had).at(-1);
/** For each bone of a row that the body has: between which two of the source it lies, and how far. */
function shared(row: Row, first: Human, had: (bone: Human) => boolean, has: (bone: Human) => boolean) {
  const places = (own: (bone: Human) => boolean) => {
    const there = row.filter(([bone]) => own(bone)),
      whole = there.reduce((sum, [, share]) => sum + share, 0);
    let at = 0;
    return there.map(([bone, share]) => ({ bone, at: (at += share / whole) }));
  };
  const source = [{ bone: first, at: 0 }, ...places(had)];
  return places(has).map(({ bone, at }) => {
    const i = Math.max(1, source.findIndex((s) => s.at > at - 1e-6)),
      [a, b] = [source[Math.min(i, source.length - 1) - 1] ?? source[0], source[Math.min(i, source.length - 1)]];
    return { bone, from: a.bone, to: b.bone, at: b.at > a.at ? (at - a.at) / (b.at - a.at) : 1 };
  });
}

/** One hand rests with its fingers a little closed, another with a thumb that stands off further. So a finger is read by where it
 *  points: by this turn first, one that points as the source's did. */
function* pointing(offset: ReadonlyMap<Human, T.Vector3>, body: Body): Generator<[Human, T.Quaternion]> {
  for (const side of SIDES)
    for (const [finger, joints] of [["Thumb", THUMB], ...FINGERS.map((f) => [f, JOINTS] as const)] as const) {
      let before = NONE;
      for (const [i, joint] of joints.entries()) {
        const bone = `${side}${finger}${joint}` as Human,
          next = `${side}${finger}${joints[i + 1]}` as Human,
          here = body.offset.get(next),
          there = offset.get(next);
        // The last joint goes on as the one before it.
        if (here && there && offset.has(bone) && here.lengthSq() && there.lengthSq()) before = new T.Quaternion().setFromUnitVectors(here.clone().normalize(), there.clone().normalize());
        if (offset.has(bone)) yield [bone, before];
      }
    }
}
