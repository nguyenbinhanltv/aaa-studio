// Hands of a recorded motion that touch something, on another body. The hand goes where it was beside the bone it lay on, by the
// length of the leg, and from there onto this body's own skin. What that takes is found at a few moments and goes over from one to
// the next, so a hand that lies still lies still and one that glides glides on.
import * as T from "three";
import { carry, type Body, type Frame } from "./body";
import { handTo, turnHand, whole } from "./armsover";
import { curlOf, nearOf } from "./contacts";
import { ease, smoothly } from "./curve";
import { fingersOf } from "./fingers";
import { SIDES, type Human, type Side } from "./human";
import type { Span } from "./keys";
import { wristIn } from "./limb";
import { standsAt, type Recorded } from "./recorded";
import { possible, wristTurn, type Standing } from "./solve";
import { other, type Part } from "./text";
import { feels, held, layOn } from "./touch";

/** The moments at which a hand is laid down, tried one list after another until the skin says it lies there in between too. */
const MOMENTS = [1, 2, 3, 5, 9, 17];
/** So well, metres on a leg of the texts, and so many looks. */
const GOOD = 0.005,
  LOOKS = 9;
/** Frames in which a hand comes from its recorded way to the skin, and one more for each centimetre. */
const COMES = [10, 26] as const;

type Contact = Recorded["rests"][Side][number];

/** Lays every hand down that lay on something. */
export function layHands(recorded: Recorded, body: Body, own: readonly Frame[], on: readonly Standing[]) {
  const work = new Laying(recorded, body, own, on);
  for (const span of recorded.hilts) work.together(span, "left");
  // What lies on the other arm comes after it, and if both do so, once more.
  const all = SIDES.flatMap((side) => recorded.rests[side].map((contact) => ({ side, contact }))),
    late = all.filter(({ contact }) => contact.on === "arm" || contact.on === "hand");
  for (const { side, contact } of all) if (!late.some((l) => l.contact === contact)) work.lay(side, contact);
  for (const { side, contact } of late) if (contact.on === "hand") work.together(contact.span, side);
  for (let round = late.length > 1 ? 2 : 1; round; round--) for (const { side, contact } of late) work.lay(side, contact);
}
/** When each hand is free: not while it lies on something, nor just before and after. */
export function freeOf({ rests, hilts, frames }: Recorded): Record<Side, Span[]> {
  const n = frames.length - 1;
  return Object.fromEntries(
    SIDES.map((side) => {
      const busy = [...rests[side].map(({ span }) => span), ...hilts].sort((a, b) => a[0] - b[0]),
        out: Span[] = [];
      let from = 0;
      for (const [a, b] of busy) {
        if (a - COMES[1] > from) out.push([from, a - COMES[1]]);
        from = Math.max(from, b + COMES[1]);
      }
      if (from < n) out.push([from, n]);
      return [side, out];
    }),
  ) as Record<Side, Span[]>;
}

class Laying {
  constructor(
    private readonly recorded: Recorded,
    private readonly body: Body,
    private readonly own: readonly Frame[],
    private readonly on: readonly Standing[],
  ) {}
  /** The frame of the list for one that may be the end of a loop. */
  private at(i: number) {
    return i % this.on.length;
  }
  /** Where a hand was beside a bone, on this body. */
  private goal(i: number, side: Side, bone: Human | null) {
    const { own, on, body } = this,
      hand: Human = `${side}Hand`,
      was = own[this.at(i)],
      is = whole(on[this.at(i)]);
    if (!bone || !body.at.has(bone)) return { ends: was.at.get(hand)!.clone().multiplyScalar(body.k).add(new T.Vector3(0, standsAt(body), 0)), turn: was.turn.get(hand)!.clone(), carries: new T.Quaternion() };
    const carries = is.turn.get(bone)!.clone(),
      by = carries.clone().multiply(was.turn.get(bone)!.clone().invert());
    return { ends: was.at.get(hand)!.clone().sub(was.at.get(bone)!).multiplyScalar(body.k).applyQuaternion(by).add(is.at.get(bone)!), turn: by.multiply(was.turn.get(hand)!), carries };
  }
  /** Brings a hand somewhere, and lets it come from its own way and go back to it. */
  private put(side: Side, [from, to]: Span, where: (i: number) => { ends: T.Vector3; turn?: T.Quaternion; fingers?: Map<Human, T.Quaternion> }) {
    const { on, body } = this,
      n = on.length,
      hand: Human = `${side}Hand`,
      free = (i: number) => (this.recorded.loop ? to - from < n - 1 : i >= 0 && i < n),
      edge = (i: number) => {
        const frame = whole(on[this.at(i)]),
          { ends, turn, fingers } = where(i),
          chest = frame.turn.get(frame.chest)!.clone().invert();
        return {
          move: ends.clone().sub(frame.at.get(hand)!).applyQuaternion(chest),
          by: turn ? frame.turn.get(hand)!.clone().invert().multiply(turn) : new T.Quaternion(),
          fingers: fingers && new Map([...fingers].map(([bone, q]) => [bone, frame.turn.get(hand)!.clone().invert().multiply(frame.turn.get(bone)!).invert().multiply(q)])),
        };
      },
      ends = [edge(from), edge(to)],
      inside = Array.from({ length: Math.min(to - from, n - 1) + 1 }, (_, u) => ({ i: this.at(from + u), ...where(from + u) }));
    for (const [e, { move, by, fingers }] of ends.entries()) {
      const long = Math.min(COMES[1], COMES[0] + (move.length() / body.k) * 100);
      for (let u = 1; u < long; u++) {
        const i = e ? to + u : from - u;
        if (!free(i)) break;
        const j = (i + n) % n;
        if (inside.some((is) => is.i === j)) break;
        const frame = whole(on[j]),
          much = 1 - ease(u / long),
          turn = frame.turn.get(hand)!.clone().multiply(new T.Quaternion().slerp(by, much));
        handTo(frame, side, frame.at.get(hand)!.clone().add(move.clone().multiplyScalar(much).applyQuaternion(frame.turn.get(frame.chest)!)));
        turnHand(frame, side, turn);
        for (const [bone, q] of fingers ?? []) frame.turn.get(bone)!.multiply(new T.Quaternion().slerp(q, much));
        for (const bone of fingers?.keys() ?? []) frame.at.delete(bone);
      }
    }
    for (const { i, ends, turn, fingers } of inside) this.set(i, side, ends, turn, fingers);
  }
  private set(i: number, side: Side, ends: T.Vector3, turn?: T.Quaternion, fingers?: Map<Human, T.Quaternion>) {
    const frame = whole(this.on[i]);
    handTo(frame, side, ends);
    if (turn) turnHand(frame, side, turn);
    for (const [bone, q] of fingers ?? []) frame.turn.set(bone, frame.turn.get(`${side}Hand`)!.clone().multiply(q));
    for (const bone of fingers?.keys() ?? []) frame.at.delete(bone);
  }

  /** Two hands that hold one thing, or each other: as they were to each other. Each arm gives way by half. */
  together(span: Span, side: Side) {
    const base = other(side),
      goals = (i: number) => {
        const { ends } = this.goal(i, side, `${base}Hand`),
          frame = whole(this.on[this.at(i)]);
        return frame.at.get(`${base}Hand`)!.clone().add(frame.at.get(`${side}Hand`)!.clone().sub(ends).multiplyScalar(0.5));
      };
    const at = new Map<number, T.Vector3>();
    for (let i = span[0]; i <= span[1]; i++) at.set(i, goals(i));
    this.put(base, span, (i) => ({ ends: at.get(i)!.clone() }));
    this.put(side, span, (i) => this.goal(i, side, `${base}Hand`));
  }

  /** One hand on one part. */
  lay(side: Side, { span, on: part }: Contact) {
    const [from, to] = span,
      { body } = this,
      middle = Math.round((from + to) / 2),
      { bone } = nearOf(this.own[this.at(middle)], side, part, 1),
      looks = [...new Set(Array.from({ length: LOOKS }, (_, s) => Math.round(from + ((to - from) * s) / (LOOKS - 1))))],
      kept = looks.map((i) => this.arm(this.at(i), side));
    let best = { worst: Infinity, where: (i: number): ReturnType<ReturnType<Laying["over"]>> => this.over([middle], side, part, bone)(i, false) };
    for (const count of MOMENTS) {
      if (count > 2 && (to - from) / (count - 1) < 3) break;
      const moments = count === 1 ? [middle] : Array.from({ length: count }, (_, s) => Math.round(from + ((to - from) * s) / (count - 1))),
        goes = this.over(moments, side, part, bone);
      for (const closes of [false, true]) {
        const where = (i: number) => goes(i, closes);
        let worst = 0;
        for (const i of looks) {
          const { ends, turn, fingers } = where(i);
          this.set(this.at(i), side, ends, turn, fingers);
          const felt = feels(body, carry(body, whole(this.on[this.at(i)])), side, part);
          worst = Math.max(worst, felt ? Math.max(felt.over, felt.deep) : 1);
        }
        looks.forEach((i, s) => this.back(this.at(i), kept[s]));
        if (worst < best.worst - 5e-4 * body.k) best = { worst, where };
      }
      if (best.worst < GOOD * body.k) break;
    }
    this.put(side, span, best.where);
  }
  /** What brings the hand from beside the bone onto the skin, found at some moments and smooth between them. */
  private over(moments: readonly number[], side: Side, part: Part, bone: Human | null) {
    const found = moments.map((i) => {
      const j = this.at(i),
        frame = whole(this.on[j]),
        goal = this.goal(i, side, bone),
        curl = curlOf(this.own[j], side) ?? 0.15,
        before = this.arm(j, side);
      let grip = layOn(this.body, frame, side, part, goal.ends, goal.turn, curl),
        at = held(frame, grip);
      this.set(j, side, at.ends, at.turn);
      // The wrist says how far the hand may lean.
      const { fore, wrist } = wristIn(side, (["UpperArm", "LowerArm", "Hand"] as const).map((limb) => whole(frame).at.get(`${side}${limb}`)!), (b) => frame.turn.get(b)!),
        lies = fore.multiply(wristTurn(possible(wrist), side));
      if (lies.angleTo(at.turn) > 0.02) (grip = layOn(this.body, frame, side, part, at.ends, lies, curl, false)), (at = held(frame, grip));
      this.back(j, before);
      const by = goal.turn.clone().invert().multiply(at.turn);
      if (by.w < 0) by.set(-by.x, -by.y, -by.z, -by.w);
      const much = 2 * Math.acos(Math.min(1, by.w)),
        axis = new T.Vector3(by.x, by.y, by.z).normalize().multiplyScalar(much),
        move = at.ends.sub(goal.ends).applyQuaternion(goal.carries.clone().invert());
      return [...move.toArray(), ...axis.toArray(), grip.curl];
    });
    const curves = found[0].map((_, c) => (moments.length > 1 ? smoothly(moments, found.map((numbers) => numbers[c])) : () => found[0][c]));
    return (i: number, closes: boolean) => {
      const { ends, turn, carries } = this.goal(i, side, bone),
        [x, y, z, a, b, c, curl] = curves.map((curve) => curve(i)),
        axis = new T.Vector3(a, b, c),
        much = axis.length();
      return {
        ends: ends.add(new T.Vector3(x, y, z).applyQuaternion(carries)),
        turn: turn.multiply(new T.Quaternion().setFromAxisAngle(much ? axis.divideScalar(much) : axis.set(1, 0, 0), much)),
        fingers: closes ? new Map(fingersOf(side, curl).filter(([bone]) => this.body.at.has(bone))) : undefined,
      };
    };
  }
  /** An arm as it is, to be put back. */
  private arm(i: number, side: Side) {
    const frame = whole(this.on[i]);
    return [...frame.turn].filter(([bone]) => bone.startsWith(side) && /Arm|Hand|Thumb|Index|Middle|Ring|Little/.test(bone)).map(([bone, turn]) => ({ bone, turn: turn.clone(), at: frame.at.get(bone)!.clone() }));
  }
  private back(i: number, arm: ReturnType<Laying["arm"]>) {
    for (const { bone, turn, at } of arm) this.on[i].turn.set(bone, turn.clone()), this.on[i].at.set(bone, at.clone());
  }
}
