// Hands of a recorded motion that touch something, on another body. The hand goes where it was beside the bone it lay on, by the
// length of the leg, and from there onto this body's own skin. What that takes is found at a few moments and goes over from one to
// the next, so a hand that lies still lies still and one that glides glides on.
import * as T from "three";
import { carry, type Body, type Frame } from "./body";
import { easeWrist, handTo, turnHand, whole } from "./armsover";
import { curlOf, nearOf } from "./contacts";
import { ease, runs, smoothly } from "./curve";
import { alike, fingersOf } from "./fingers";
import { SIDES, type Human, type Side } from "./human";
import type { Span } from "./keys";
import { standsAt, type Recorded } from "./recorded";
import type { Standing } from "./solve";
import { other, type Part } from "./text";
import { feels, held, layOn } from "./touch";
import { LOOSE } from "./turns";

/** So well a hand should lie, and so well it has to, metres on a leg of the texts. Where it does not lie well it is laid down at
 *  one more moment, at most at so many and not nearer to each other than so many frames. */
const GOOD = 0.005,
  CLOSE = 0.01,
  MOMENTS = 24,
  APART = 4;
/** Frames in which a hand comes from its recorded way to the skin, and one more for each centimetre. */
const COMES = [10, 26] as const;

type Contact = Recorded["rests"][Side][number];
/** Where a hand goes, and how it is turned and closed. */
type Way = (i: number) => { ends: T.Vector3; turn?: T.Quaternion; fingers?: Map<Human, T.Quaternion> };
/** What brings a hand onto the skin at some moments: a way, a turn, and how far the fingers close. */
type Numbers = ReadonlyMap<number, number[]>;
/** A hand laid down all the way through, and how badly it lies at each look. */
interface Laid {
  numbers: Numbers;
  closes: boolean;
  way: Way;
  felt: number[];
  worst: number;
}
const worstOf = (looks: readonly number[], felt: readonly number[]) => looks.map((i, s) => ({ i, felt: felt[s] })).sort((a, b) => b.felt - a.felt);
/** A curve through one more place is another one only between the second place before it and the second after. */
function besides(moments: number[], i: number): Span {
  const all = [...new Set(moments)].sort((a, b) => a - b),
    at = all.indexOf(i);
  return [all[at - 2] ?? -Infinity, all[at + 2] ?? Infinity];
}

/** Lays every hand down that lay on something. The skin is asked many times: after each hand there is a rest. */
export function* layHands(recorded: Recorded, body: Body, own: readonly Frame[], on: readonly Standing[]): Generator<undefined, void> {
  const work = new Laying(recorded, body, own, on);
  for (const span of recorded.hilts) work.together(span, "left");
  // What lies on the other arm comes after it, and if both do so, once more.
  const all = SIDES.flatMap((side) => recorded.rests[side].map((contact) => ({ side, contact }))),
    late = all.filter(({ contact }) => contact.on === "arm" || contact.on === "hand"),
    /** Does it lie on the body itself then? */
    lies = (side: Side, [from, to]: Span) => all.some((l) => l.side === side && !late.includes(l) && l.contact.span[0] <= to && l.contact.span[1] >= from);
  const lay = function* (list: typeof all) {
    for (const { side, contact } of list) yield void work.lay(side, contact);
  };
  yield* lay(all.filter(({ contact }) => !late.some((l) => l.contact === contact)));
  for (const { side, contact } of late) if (contact.on === "hand") work.together(contact.span, side, lies(other(side), contact.span));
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
  private put(side: Side, [from, to]: Span, where: Way) {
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

  /** Two hands that hold one thing, or each other: as they were to each other. Each arm gives way by half, unless the other hand `stays`
   *  where it lies. */
  together(span: Span, side: Side, stays = false) {
    if (stays) return this.put(side, span, (i) => this.goal(i, side, `${other(side)}Hand`));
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
      { k } = this.body,
      middle = Math.round((from + to) / 2),
      { bone } = nearOf(this.own[this.at(middle)], side, part, 1),
      // As close to each other as the gate looks (gate/rules.ts).
      step = Math.max(3, Math.ceil((to - from) / 40)),
      looks = [...Array.from({ length: Math.ceil((to - from) / step) }, (_, s) => from + s * step), to],
      kept = looks.map((i) => this.arm(this.at(i), side)),
      lies = new Map<number, number[]>(),
      fall = (i: number) => lies.get(i) ?? (lies.set(i, this.fall(i, side, part, bone)), lies.get(i)!),
      /** How badly it lies there. */
      feel = (i: number, where: Way) => {
        const { ends, turn, fingers } = where(i);
        this.set(this.at(i), side, ends, turn, fingers);
        const felt = feels(this.body, carry(this.body, whole(this.on[this.at(i)])), side, part);
        this.back(this.at(i), kept[looks.indexOf(i)]);
        return felt ? Math.max(felt.over, felt.deep) : 1;
      },
      as = (numbers: Numbers, closes: boolean, was?: number[], [low, high]: Span = span): Laid => {
        const way = this.over(numbers, side, bone, closes),
          felt = looks.map((i, s) => (was && (i < low || i > high) ? was[s] : feel(i, way)));
        return { numbers, closes, way, felt, worst: Math.max(...felt) };
      };
    // On a body like the one it was made for it may lie there already.
    const there = as(new Map(), false);
    if (there.worst < CLOSE * k) return this.put(side, span, there.way);
    let best = { ...there, worst: Infinity };
    // First with the fingers as they were recorded, then closed as far as the part asks for.
    for (const closes of [false, true]) {
      let now = as(new Map([[middle, fall(middle)]]), closes),
        least = Infinity;
      for (let tries = 0; ; ) {
        if (now.worst < best.worst - 5e-4 * k) best = now;
        tries = now.worst < least - 5e-4 * k ? 0 : tries + 1;
        least = Math.min(least, now.worst);
        const moments = [...now.numbers.keys()];
        if (now.worst < GOOD * k || moments.length >= MOMENTS || tries > 4) break;
        // Where it lies worst, as far as one more moment has room there.
        const more = moments.length === 1 ? [from, to].filter((i) => Math.abs(i - middle) >= APART) : worstOf(looks, now.felt).filter(({ i, felt }) => felt >= GOOD * k && moments.every((m) => Math.abs(m - i) >= APART)).slice(0, 1).map(({ i }) => i);
        if (!more.length) break;
        now = as(new Map([...now.numbers, ...more.map((i) => [i, fall(i)] as const)]), closes, now.felt, moments.length < 5 ? span : besides([...moments, ...more], more[0]));
      }
      if (best.worst < GOOD * k) break;
    }
    // Over an edge of the clothes no way lies well on both sides. One half way between does well enough.
    for (let tries = 0; tries < 8 && best.worst > 0.8 * CLOSE * k; tries++) {
      const [{ i }] = worstOf(looks, best.felt),
        is = this.numbersOf(best.numbers)(i),
        numbers = new Map([...best.numbers].filter(([m]) => Math.abs(m - i) >= APART / 2 || m === i)).set(i, fall(i).map((x, c) => (x + is[c]) / 2)),
        now = as(numbers, best.closes, best.felt, besides([...best.numbers.keys(), i], i));
      if (now.worst >= best.worst) break;
      best = now;
    }
    this.put(side, span, best.way);
  }
  /** What brings the hand at one moment from beside the bone onto the skin: a way, a turn, and how far the fingers close. */
  private fall(i: number, side: Side, part: Part, bone: Human | null) {
    const j = this.at(i),
      hand: Human = `${side}Hand`,
      frame = whole(this.on[j]),
      goal = this.goal(i, side, bone),
      curl = curlOf(this.own[j], side) ?? LOOSE,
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
  private numbersOf(numbers: Numbers): (i: number) => number[] {
    const moments = [...numbers.keys()].sort((a, b) => a - b),
      found = moments.map((i) => numbers.get(i)!);
    if (moments.length < 2) return () => found[0] ?? [0, 0, 0, 0, 0, 0, 0];
    const curves = found[0].map((_, c) => smoothly(moments, found.map((list) => list[c])));
    return (i) => curves.map((curve) => curve(i));
  }
  private over(numbers: Numbers, side: Side, bone: Human | null, closes: boolean): Way {
    const at = this.numbersOf(numbers);
    return (i) => {
      const { ends, turn, carries } = this.goal(i, side, bone),
        [x, y, z, a, b, c, curl] = at(i),
        axis = new T.Vector3(a, b, c),
        much = axis.length();
      return {
        ends: ends.add(new T.Vector3(x, y, z).applyQuaternion(carries)),
        turn: turn.multiply(new T.Quaternion().setFromAxisAngle(much ? axis.divideScalar(much) : axis.set(1, 0, 0), much)),
        fingers: closes ? new Map(fingersOf(side, alike(curl)).filter(([bone]) => this.body.at.has(bone))) : undefined,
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
