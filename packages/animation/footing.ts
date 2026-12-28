// The feet of a recorded motion on the shoes of another body. A foot that stood stands again on one spot: its shoe rolls over its
// own sole, whatever that is, and the way its file let it slide is taken out. In between it goes as it was recorded, and leaves
// and lands without a snap. The hips come down where a standing leg would not reach.
import * as T from "three";
import { carry, type Body, type Frame } from "./body";
import { ease, larger, round, smoothly, softly } from "./curve";
import { overFloor } from "./floor";
import { SIDES, type Human, type Side } from "./human";
import type { Span } from "./keys";
import { bringTo, legOf, piecesOf, tangled } from "./limb";
import { standsAt, type Recorded } from "./recorded";
import { toesOver } from "./shoe";
import { shoesOf, type Standing } from "./solve";
import { soleGives } from "./sole";
import { beltUnder, rolls, soleUnder } from "./told";

const RAD = Math.PI / 180,
  UP = new T.Vector3(0, 1, 0),
  NONE = new T.Quaternion();
/** Frames over which a foot goes from how it stands to how it flies, and over which the speed it was held at is let go. */
const SOFT = 8,
  LETS = 12;
/** So near the floor, metres on a leg of the texts, a foot is down in the last frame of a clip. */
const LANDS = 0.01;
/** A leg that stands is not quite straight. */
const LONG = 0.998;
/** How deep the hips may be pressed, metres on a leg of the texts: a step that is longer still is too long for this body. */
const DEEP = 0.25;

/** Puts the legs of a motion on their feet. `own`: the frames as they were recorded, `on`: the body in each of them, with the
 *  hips and the turns of the source. */
export function putDown(recorded: Recorded, body: Body, own: readonly Frame[], on: readonly Standing[]) {
  const n = own.length,
    hips = on.map((frame) => frame.at.get("hips")!.clone()),
    legs = on.map(({ turn }) => new Map(SIDES.flatMap((side) => legOf(side).bones.slice(0, 2)).map((bone) => [bone, turn.get(bone)!.clone()]))),
    feet = SIDES.map((side) => new Steps(recorded, body, own, on, side));
  /** Brings the legs to where the feet are, with the hips so much lower. */
  const settle = (deep: readonly number[]) =>
    on.forEach((frame, i) => {
      frame.at.clear();
      frame.at.set("hips", hips[i].clone().addScaledVector(UP, -deep[i]));
      for (const [bone, turn] of legs[i]) frame.turn.set(bone, turn.clone());
      for (const { side, way } of feet) bringTo(frame, legOf(side), way[i], 0.9995);
      for (const side of SIDES) frame.at.delete(`${side}Toes`);
    });
  // A sole of a careless file hangs on the shin as well: where it is has to be seen on the leg as it then stands. And only on
  // legs that stand is it seen whether one is in the other.
  const passes = soleGives(body) ? 3 : 1;
  let deep: number[] = [];
  for (let pass = 0, more = 3; pass < passes; pass++) {
    for (const foot of feet) foot.stand();
    const need = Array.from({ length: n }, (_, i) => Math.max(0, ...feet.map((foot) => foot.short(i, hips[i]))));
    deep = round(need, recorded.loop, (list) => softly(list));
    settle(deep);
    if (pass === passes - 1 && more && spread(body, on, feet)) more--, pass--;
  }
  // Knees and thighs are thicker or thinner here, and lie on the floor all the same.
  if (recorded.down?.length)
    for (let look = 0; look < 3; look++) {
      const by = overDown(recorded, body, on);
      settle((deep = deep.map((far, i) => far + by[i])));
    }
}
/** Frames from one look at how the body lies on the floor to the next, and those over which it comes down to it, before it is there
 *  and after. */
const LOOK = 6,
  COMES = 10,
  LIES = 2;
/** How far trunk and legs are over the floor in each frame that has them lie there, and less and less of it before and after. */
function overDown({ down = [], loop }: Recorded, body: Body, on: readonly Standing[]): number[] {
  const n = on.length,
    /** The last frame of a loop is its first one again, and is not in the list. */
    at = (i: number) => (loop ? ((i % n) + n) % n : i),
    [first, last] = [down[0], down[down.length - 1]],
    spans = loop && down.length > 1 && first[0] === 0 && last[1] === n ? [...down.slice(1, -1), [last[0], n + first[1]] as const] : down,
    floor = standsAt(body),
    out = new Array<number>(n).fill(0),
    much = new Array<number>(n).fill(0);
  for (const [from, to] of spans) {
    const parts = Math.max(1, Math.ceil((to - from) / LOOK)),
      frames = [...new Set(Array.from({ length: parts + 1 }, (_, s) => Math.round(from + ((to - from) * s) / parts)))],
      over = frames.map((i) => {
        const frame = on[at(i)];
        for (const bone of body.at.keys()) frame.place(bone);
        return (overFloor(body, carry(body, frame)) ?? floor) - floor;
      }),
      by = frames.length > 1 ? smoothly(frames, over) : () => over[0],
      // Whoever is down as a clip begins or ends, or all through a loop, was down before and stays there.
      [comes, goes] = loop ? [to - from < n - 1, to - from < n - 1] : [from > 0, to < n - 1];
    for (let i = comes ? from - COMES : from; i <= (goes ? to + COMES : to); i++) {
      const j = at(i),
        share = 1 - ease(Math.max(comes ? from + LIES - i : 0, goes ? i - to + LIES : 0, 0) / (COMES + LIES));
      if (share > much[j]) (much[j] = share), (out[j] = share * by(Math.max(from, Math.min(to, i))));
    }
  }
  return out;
}
/** Wide shoes on short legs go wider: each foot gives way by half. False when none has to. */
function spread(body: Body, on: readonly Standing[], feet: readonly Steps[]) {
  const [left, right] = feet.map(({ side }) =>
      on.map((frame) => {
        const ankle = frame.place(`${side}Foot`),
          ball = body.ball[side].clone().sub(body.at.get(`${side}Foot`)!).applyQuaternion(frame.turn.get(`${side}Foot`)!).add(ankle);
        return piecesOf(body.thick, frame.place(`${side}LowerLeg`), ankle, ball);
      }),
    ),
    ways = on.map((frame, i) => {
      const { deep, way } = tangled(left[i], right[i]),
        hips = new T.Vector3(1, 0, 0).applyQuaternion(frame.turn.get("hips")!).setY(0).normalize();
      // One right over the other goes to its own side.
      return deep > 0 ? way.setY(0).normalize().add(hips).setLength(deep + 0.003 * body.k) : null;
    });
  if (!ways.some((way) => way)) return false;
  for (const [f, foot] of feet.entries()) foot.goAside(ways.map((way) => way?.clone().multiplyScalar(f ? -0.5 : 0.5) ?? new T.Vector3()));
  return true;
}
/** One foot through all of the motion. */
class Steps {
  /** Where the ankle goes, frame by frame. */
  way: T.Vector3[];
  /** The same as it was recorded, by the length of the leg, and where the toes began there. */
  private readonly raw: T.Vector3[];
  private readonly balls: T.Vector3[] | null;
  private readonly stands: readonly Span[];
  private readonly floor: number;
  private readonly n: number;
  constructor(
    private readonly recorded: Recorded,
    private readonly body: Body,
    own: readonly Frame[],
    private readonly on: readonly Standing[],
    readonly side: Side,
  ) {
    this.n = own.length;
    this.stands = recorded.stands[side];
    this.floor = standsAt(body);
    const { k } = body,
      foot: Human = `${side}Foot`,
      wide = body.offset.get(`${side}UpperLeg`)!.x - recorded.offset.get(`${side}UpperLeg`)!.x * k,
      ankle = body.at.get(foot)!.y - ankleOf(recorded, side) * k,
      about = new T.Vector3();
    // Wider hips stand wider, whichever way they are turned.
    this.raw = own.map(({ at }, i) => at.get(foot)!.clone().multiplyScalar(k).add(about.set(wide, 0, 0).applyQuaternion(on[i].turn.get("hips")!).setY(ankle)));
    this.balls = recorded.offset.has(`${side}Toes`) ? own.map(({ at }, i) => at.get(`${side}Toes`)!.clone().multiplyScalar(k).add(about.set(wide, 0, 0).applyQuaternion(on[i].turn.get("hips")!))) : null;
    this.way = this.raw;
    this.turn();
  }
  /** The frame of the list for one that may lie after the end of a loop. */
  private at(i: number) {
    return this.recorded.loop ? ((i % this.n) + this.n) % this.n : i;
  }
  /** Every stance by its frames. */
  private frames([from, to]: Span) {
    return Array.from({ length: Math.min(to - from, this.n - 1) + 1 }, (_, u) => this.at(from + u));
  }
  /** How much a foot stands: 1 on the floor, less and less in the frames before and after. */
  private standing(soft = SOFT) {
    const much = new Array<number>(this.n).fill(0);
    for (const [from, to] of this.stands)
      for (let i = from - soft; i <= to + soft; i++) {
        const j = this.at(i);
        if (j in much) much[j] = Math.max(much[j], 1 - ease(Math.max(from - i, i - to, 0) / soft));
      }
    return much;
  }

  /** Takes the foot so far to the side in each frame. While it stands it goes as far as it has to at most. */
  goAside(ways: readonly T.Vector3[]) {
    const { raw, n } = this,
      far = ways.map((way) => way.length()),
      by = ways.map((way) => way.clone());
    for (const span of this.stands) {
      const list = this.frames(span),
        most = list.reduce((a, b) => (far[b] > far[a] ? b : a));
      for (const i of list) if (far[most] > by[i].length()) by[i].copy(ways[most]);
    }
    // In the air it goes there and back again in its time.
    const much = round(by.map((way) => way.length()), this.recorded.loop, (list) => softly(list, SOFT));
    let last = by.find((way) => way.lengthSq()) ?? new T.Vector3();
    for (let i = 0; i < n; i++) {
      if (by[i].lengthSq()) last = by[i];
      if (much[i]) raw[i].add(last.clone().setLength(much[i]));
    }
  }

  // ---- How foot and toes are turned
  private turn() {
    const { on, side, body } = this,
      foot: Human = `${side}Foot`,
      toes: Human = `${side}Toes`,
      shoe = shoesOf(body).shoes[side],
      steep = 88 - shoe.heeled,
      seen = on.map(({ turn }) => leaning(turn.get(foot)!)),
      stands = this.standing(),
      // In many files a foot that stands flat is a little askew.
      askew = new Array<{ x: number; z: number } | null>(this.n).fill(null);
    for (const span of this.stands) {
      const list = this.frames(span),
        [x, z] = (["x", "z"] as const).map((c) => mostly(list.map((i) => seen[i][c]))),
        flat = flatness(x, z);
      for (let i = span[0] - SOFT; i <= span[1] + SOFT; i++) if (this.at(i) in askew) askew[this.at(i)] ??= { x: x * flat, z: z * flat };
    }
    /** The turn that lays the toes of a shoe on the floor, seen from the one they were recorded with. */
    const laid = on.map((frame, i) => {
      const { x, y, z } = seen[i],
        by = askew[i] ?? { x: 0, z: 0 },
        level = stands[i] * flatness(x - by.x, z - by.z),
        flat = (x - by.x * level) / RAD,
        // On a high heel the foot stands steeply already. In the air nothing holds it.
        pitch = flat + (softEnd(flat, steep) - flat) * stands[i],
        roll = z - by.z * level,
        // A foot that points straight down leans to no side that anybody could say.
        leans = z * (1 - T.MathUtils.smoothstep(x / RAD, 60, 80));
      const own = this.recorded.offset.has(toes) ? frame.turn.get(toes) : undefined,
        was = frame.turn.get(foot)!.clone();
      frame.set(foot, was.clone().multiply(about("z", -leans)).multiply(about("x", pitch * RAD - x)).multiply(about("z", leans + roll - z)));
      if (!body.at.has(toes)) return NONE;
      // Their joint was where the foot had it before.
      frame.at.delete(toes);
      const goes = own ? frame.turn.get(foot)!.clone().multiply(was.invert()).multiply(own) : frame.turn.get(foot)!.clone(),
        lie = new T.Quaternion().setFromEuler(new T.Euler(toesOver(shoe, pitch) * RAD, y, pitch > 0 ? roll * (1 - ease(pitch / 25)) : roll, "YXZ"));
      frame.set(toes, goes);
      return goes.clone().invert().multiply(lie);
    });
    if (!body.at.has(toes)) return;
    // While the shoe stands they lie on the floor as those of a shoe do. In the air they do what was recorded, and what they were
    // laid differently goes over within some frames.
    const down = this.stands.map((span) => this.frames(span));
    on.forEach((frame, i) => {
      if (!stands[i]) return;
      const near = down.map((list) => (list.includes(i) ? i : [list[0], list[list.length - 1]].reduce((a, b) => (this.apart(a, i) <= this.apart(b, i) ? a : b)))).reduce((a, b) => (this.apart(a, i) <= this.apart(b, i) ? a : b));
      frame.turn.get(toes)!.multiply(new T.Quaternion().slerp(laid[near], stands[i]));
    });
  }
  /** Frames from one to another, over the end of a loop where that is shorter. */
  private apart(a: number, b: number) {
    const far = Math.abs(a - b);
    return this.recorded.loop ? Math.min(far, this.n - far) : far;
  }

  // ---- Where it is
  stand() {
    const { raw, stands, body, floor, n } = this,
      { k } = body,
      { speed, aside = 0 } = this.recorded,
      belt = beltUnder(speed * k, aside * k),
      under = this.on.map((frame) => {
        for (const limb of ["LowerLeg", "Foot", "Toes"] as const) if (body.at.has(`${this.side}${limb}`)) frame.place(`${this.side}${limb}`);
        return soleUnder(body, frame, this.side);
      }),
      // How high the ankle is when the shoe just touches the floor.
      down = under.map((spots) => floor - Math.min(...spots.map(({ y }) => y))),
      way = raw.map((p, i) => p.clone().setY(Math.max(p.y, down[i] + 0.005 * k))),
      held = stands.map((span) => {
        const list = this.frames(span),
          goes = rolls(list.map((i) => under[i]), belt, k);
        // What stands all through a loop ends where it began.
        if (this.recorded.loop && span[1] - span[0] >= n) goes.forEach((p, u) => p.addScaledVector(goes[goes.length - 1], -u / goes.length));
        const off = list.reduce((sum, i, u) => sum.add(raw[i]).sub(goes[u]), new T.Vector3()).divideScalar(list.length);
        off.add(this.onBall(list, goes, off));
        list.forEach((i, u) => (way[i] = goes[u].add(off).setY(down[i])));
        return { from: span[0], to: span[0] + list.length - 1 };
      });
    if (!(this.recorded.loop && held.some(({ from, to }) => to - from >= n - 1))) this.fly(way, down, held);
    this.way = way;
  }
  /** Whoever kneels on his toes has the heel up all the time. Then the ball of the foot is where it was, and not the ankle, which a
   *  high heel has further ahead over it. By how much the foot goes there. */
  private onBall(list: readonly number[], goes: readonly T.Vector3[], off: T.Vector3) {
    const toes: Human = `${this.side}Toes`,
      { on, balls } = this,
      steep = Math.min(...list.map((i) => leaning(on[i].turn.get(`${this.side}Foot`)!).x)) / RAD,
      much = T.MathUtils.smoothstep(steep, 30, 45),
      by = new T.Vector3();
    if (!much || !balls || !this.body.at.has(toes)) return by;
    list.forEach((i, u) => by.add(balls[i]).sub(goes[u]).sub(off).sub(on[i].place(toes)).add(on[i].place(`${this.side}Foot`)));
    return by.multiplyScalar(much / list.length).setY(0);
  }
  /** The frames between two stances. */
  private fly(way: T.Vector3[], down: readonly number[], held: readonly { from: number; to: number }[]) {
    const { raw, n, body } = this,
      { loop } = this.recorded,
      { k } = body,
      was = (i: number) => raw[this.at(i)],
      is = (i: number) => way[this.at(i)],
      off = (i: number) => is(i).clone().sub(was(i)),
      gaps = held.map(({ to }, j) => ({ from: to as number | null, to: j + 1 < held.length ? held[j + 1].from : loop ? held[0].from + n : null }));
    if (!loop && held.length) gaps.unshift({ from: null, to: held[0].from });
    // A clip may end in the moment a foot comes down, as one does that leads into a walk: too short for a stance, and yet it lands.
    const last = n - 1,
      lands = !loop && held.length > 0 && gaps[gaps.length - 1].from! < last - 1 && raw[last].y - down[last] < LANDS * k;
    if (lands) {
      gaps[gaps.length - 1].to = last;
      way[last].setY(down[last]);
    }
    // Read before anything is written: the end of one gap is beside the beginning of the next. Nothing comes before a clip or after it.
    const slid = (i: number) => (loop || (i > 0 && i <= last) ? off(i).sub(off(i - 1)) : new T.Vector3()),
      ends = gaps.map(({ from, to }) => ({
        from,
        to,
        long: from !== null && to !== null ? to - from : Infinity,
        // What was taken from the way a foot slid goes on for a while, so nothing jerks but what jerked before.
        a: from === null ? null : { off: off(from), lets: slid(from) },
        b: to === null ? null : { off: off(to), lets: slid(to + 1) },
      }));
    for (const { from, to, long, a, b } of ends) {
      const lets = Math.min(LETS, long / 2);
      for (let i = from === null ? 0 : from + 1; i < (to ?? n); i++) {
        const since = from === null ? Infinity : i - from,
          until = to === null ? Infinity : to - i,
          over = a && b ? a.off.clone().lerp(b.off, ease(since / long)) : (a ?? b)!.off.clone();
        if (a && since < lets) over.addScaledVector(a.lets, since * (1 - since / lets) ** 2);
        if (b && until < lets) over.addScaledVector(b.lets, -until * (1 - until / lets) ** 2);
        const goes = was(i).clone().add(over),
          near = (frames: number) => 1 - Math.exp(-frames / 2.5),
          // Off the floor at once, and down at the last moment.
          clear = down[this.at(i)] + 0.012 * Math.max(1, k) * near(since) * near(until);
        goes.y = larger(goes.y, clear, 0.01 * k * ease(since / SOFT) * ease(until / SOFT));
        way[this.at(i)] = goes;
      }
    }
  }
  /** By how much the hips are too high for this leg. */
  short(i: number, hips: T.Vector3) {
    const { body, side, way, on } = this,
      joint = body.offset.get(`${side}UpperLeg`)!.clone().applyQuaternion(on[i].turn.get("hips")!).add(hips),
      long = (on[i].length(`${side}LowerLeg`) + on[i].length(`${side}Foot`)) * LONG,
      { x, y, z } = way[i],
      aside = (x - joint.x) ** 2 + (z - joint.z) ** 2,
      far = joint.y - y - Math.sqrt(Math.max(0, long ** 2 - aside));
    return Math.min(DEEP * body.k, Math.max(0, far)) * (this.near ??= this.standing())[i];
  }
  private near?: number[];
}
const about = (axis: "x" | "z", by: number) => new T.Quaternion().setFromAxisAngle(new T.Vector3(+(axis === "x"), 0, +(axis === "z")), by);
/** A foot turned by `y`, then its heel up by `x`, also past straight up, and then to its side by `z`. */
export function leaning(turn: T.Quaternion) {
  const [side, up, front] = [new T.Vector3(1, 0, 0), UP.clone(), new T.Vector3(0, 0, 1)].map((way) => way.applyQuaternion(turn)),
    over = up.y < 0 ? -1 : 1;
  return { x: Math.atan2(-front.y, over * Math.hypot(up.y, side.y)), y: Math.atan2(over * front.x, over * front.z), z: Math.atan2(over * side.y, over * up.y) };
}
/** What a list says most of the time: the middle of the half of it that lies closest together. A foot that soon rolls on is flat
 *  for a part of its stance only. */
function mostly(list: number[]) {
  const sorted = list.sort((a, b) => a - b),
    half = sorted.length >> 1,
    from = sorted.slice(0, sorted.length - half).reduce((best, x, i) => (sorted[i + half] - x < sorted[best + half] - sorted[best] ? i : best), 0);
  return sorted[from + (half >> 1)];
}
/** How flat a foot stands that is turned so far: 1 within 4 degrees, 0 from 12 on. */
const flatness = (x: number, z: number) => 1 - T.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(z)) / RAD, 4, 12);
/** Goes on as `x` and never over `most`. */
const softEnd = (x: number, most: number) => {
  const free = most - 8;
  return x < free ? x : free + 8 * Math.tanh((x - free) / 8);
};
/** The height of an ankle over the floor as the source rests. */
export const ankleOf = ({ offset }: Recorded, side: Side) => (["UpperLeg", "LowerLeg", "Foot"] as const).reduce((sum, limb) => sum + offset.get(`${side}${limb}`)!.y, offset.get("hips")!.y);
