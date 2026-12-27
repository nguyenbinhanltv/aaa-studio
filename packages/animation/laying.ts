// Hands of a recorded motion that touch something, on another body. The hand goes where it was beside the bone it lay on, by the
// length of the leg, and from there onto this body's own skin. What that takes is found at a few moments and goes over from one to
// the next, so a hand that lies still lies still and one that glides glides on.
import * as T from "three";
import { carry, type Body, type Frame } from "./body";
import { easeWrist, handTo, turnHand, whole } from "./armsover";
import { curlOf, nearOf } from "./contacts";
import { ease, runs, smoothly } from "./curve";
import { fingersOf } from "./fingers";
import { SIDES, type Human, type Side } from "./human";
import type { Span } from "./keys";
import { standsAt, type Recorded } from "./recorded";
import type { Standing } from "./solve";
import { other, type Part } from "./text";
import { feels, held, layOn } from "./touch";

/** So well a hand should lie, and so well it has to, metres on a leg of the texts. Where it does not lie well it is laid down at
 *  one more moment, at most at so many and not nearer to each other than so many frames. */
const GOOD = 0.005,
  CLOSE = 0.01,
  MOMENTS = 24,
  APART = 4;
/** Frames in which a hand comes from its recorded way to the skin, and one more for each centimetre. */
const COMES = [10, 26] as const;

type Contact = Recorded["rests"][Side][number];

/** Lays every hand down that lay on something. The skin is asked many times: after each hand there is a rest. */
export function* layHands(recorded: Recorded, body: Body, own: readonly Frame[], on: readonly Standing[]): Generator<undefined, void> {
  const work = new Laying(recorded, body, own, on);
  for (const span of recorded.hilts) work.together(span, "left");
  // What lies on the other arm comes after it, and if both do so, once more.
  const all = SIDES.flatMap((side) => recorded.rests[side].map((contact) => ({ side, contact }))),
    late = all.filter(({ contact }) => contact.on === "arm" || contact.on === "hand");
  const lay = function* (list: typeof all) {
    for (const { side, contact } of list) yield void work.lay(side, contact);
  };
  yield* lay(all.filter(({ contact }) => !late.some((l) => l.contact === contact)));
  for (const { side, contact } of late) if (contact.on === "hand") work.together(contact.span, side);
  for (let round = late.length > 1 ? 2 : 1; round; round--) yield* lay(late);
}
/** Does a hand lie on something or hold something then? */
export const busy = ({ rests, hilts }: Recorded, i: number, side: Side) => [...rests[side].map(({ span }) => span), ...hilts].some(([from, to]) => i >= from && i <= to);
/** When each hand hangs or swings beside the clothes: not while it lies on something, nor just before and after, and not in a crouch,
 *  where a hand between the knees is in nothing. */
export function freeOf(recorded: Recorded): Record<Side, Span[]> {
  const { frames, rests, hilts } = recorded,
    down = new T.Vector3(0, -1, 0),
    crouches = frames.map(({ turn }) => SIDES.some((side) => down.clone().applyQuaternion(turn.get("hips")!).angleTo(down.clone().applyQuaternion(turn.get(`${side}UpperLeg`)!)) > CROUCH * T.MathUtils.DEG2RAD)),
    free = (side: Side) => runs(frames, (_, i) => !crouches[i] && ![...rests[side].map(({ span }) => span), ...hilts].some(([from, to]) => i > from - COMES[1] && i < to + COMES[1]));
  return { left: free("left"), right: free("right") };
}
/** So far, in degrees, a thigh is bent there. */
const CROUCH = 50;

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
    if (turn) turnHand(frame, side, turn), easeWrist(whole(frame), side);
    for (const [bone, q] of fingers ?? []) frame.turn.set(bone, frame.turn.get(`${side}Hand`)!.clone().multiply(q));
    for (const bone of fingers?.keys() ?? []) frame.at.delete(bone);
    whole(frame);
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
      middle = Math.round((from + to) / 2),
      { bone } = nearOf(this.own[this.at(middle)], side, part, 1),
      count = Math.max(2, Math.min(30, Math.ceil((to - from) / APART) + 1)),
      looks = Array.from({ length: count }, (_, s) => Math.round(from + ((to - from) * s) / (count - 1))),
      found = new Map<number, number[]>(),
      way = (moments: readonly number[], closes: boolean) => {
        for (const i of moments) if (!found.has(i)) found.set(i, this.fall(i, side, part, bone));
        return this.over(moments, moments.map((i) => found.get(i)!), side, bone, closes);
      },
      kept = looks.map((i) => this.arm(this.at(i), side)),
      /** How badly it lies there. */
      feel = (i: number, where: ReturnType<typeof way>) => {
        const { ends, turn, fingers } = where(i);
        this.set(this.at(i), side, ends, turn, fingers);
        const felt = feels(this.body, carry(this.body, whole(this.on[this.at(i)])), side, part);
        this.back(this.at(i), kept[looks.indexOf(i)]);
        return felt ? Math.max(felt.over, felt.deep) : 1;
      };
    // On a body like the one it was made for it may lie there already.
    if (Math.max(...looks.map((i) => feel(i, way([], false)))) < CLOSE * this.body.k) return this.put(side, span, way([], false));
    let best = { worst: Infinity, moments: [middle], closes: false };
    // First with the fingers as they were recorded, then closed as far as the part asks for.
    for (const closes of [false, true]) {
      let moments = [middle],
        least = Infinity,
        tries = 0,
        felt = looks.map((i) => feel(i, way(moments, closes)));
      for (;;) {
        const worst = Math.max(...felt);
        if (worst < best.worst - 5e-4 * this.body.k) best = { worst, moments, closes };
        tries = worst < least - 5e-4 * this.body.k ? 0 : tries + 1;
        least = Math.min(least, worst);
        if (worst < GOOD * this.body.k || moments.length >= MOMENTS || tries > 4) break;
        // Beside the look where it lies worst, as far as one more moment has room there.
        const more = moments.length === 1 ? [from, to].filter((i) => Math.abs(i - middle) >= APART) : looks.filter((i) => moments.every((m) => Math.abs(m - i) >= APART)).sort((a, b) => felt[looks.indexOf(b)] - felt[looks.indexOf(a)]).slice(0, 1);
        if (!more.length || (moments.length > 1 && felt[looks.indexOf(more[0])] < GOOD * this.body.k)) break;
        const now = [...moments, ...more].sort((a, b) => a - b),
          where = way(now, closes),
          // A curve through more places is another one only near the new place.
          [low, high] = moments.length < 5 ? [from, to] : [now[Math.max(0, now.indexOf(more[0]) - 2)], now[Math.min(now.length - 1, now.indexOf(more[0]) + 2)]];
        felt = felt.map((was, s) => (looks[s] >= low && looks[s] <= high ? feel(looks[s], where) : was));
        moments = now;
      }
      if (best.worst < GOOD * this.body.k) break;
    }
    this.put(side, span, way(best.moments, best.closes));
  }
  /** What brings the hand at one moment from beside the bone onto the skin: a way, a turn, and how far the fingers close. */
  private fall(i: number, side: Side, part: Part, bone: Human | null) {
    const j = this.at(i),
      hand: Human = `${side}Hand`,
      frame = whole(this.on[j]),
      goal = this.goal(i, side, bone),
      curl = curlOf(this.own[j], side) ?? 0.15,
      before = this.arm(j, side);
    let grip = layOn(this.body, frame, side, part, goal.ends, goal.turn, curl),
      at = held(frame, grip);
    // The wrist says how far the hand may lean, and the arm how far it reaches: then it lies down again from where it came to.
    for (let again = 3; again; again--) {
      this.set(j, side, at.ends, at.turn);
      const ends = frame.at.get(hand)!.clone(),
        lies = frame.turn.get(hand)!.clone();
      if (lies.angleTo(at.turn) < 0.02 && ends.distanceTo(at.ends) < 0.002 * this.body.k) break;
      grip = layOn(this.body, frame, side, part, ends, lies, curl, false);
      at = held(frame, grip);
    }
    this.back(j, before);
    const by = goal.turn.clone().invert().multiply(at.turn);
    if (by.w < 0) by.set(-by.x, -by.y, -by.z, -by.w);
    const axis = new T.Vector3(by.x, by.y, by.z).normalize().multiplyScalar(2 * Math.acos(Math.min(1, by.w))),
      move = at.ends.sub(goal.ends).applyQuaternion(goal.carries.clone().invert());
    return [...move.toArray(), ...axis.toArray(), grip.curl];
  }
  /** The same all the way through, smooth from moment to moment. */
  private over(moments: readonly number[], found: readonly number[][], side: Side, bone: Human | null, closes: boolean) {
    const curves = [0, 1, 2, 3, 4, 5, 6].map((c) => (moments.length > 1 ? smoothly(moments, found.map((numbers) => numbers[c])) : () => found[0]?.[c] ?? 0));
    return (i: number) => {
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
