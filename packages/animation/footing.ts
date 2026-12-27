// The feet of a recorded motion on the shoes of another body. A foot that stood stands again on one spot: its shoe rolls over its
// own sole, whatever that is, and the way its file let it slide is taken out. In between it goes as it was recorded, and leaves
// and lands without a snap. The hips come down where a standing leg would not reach.
import * as T from "three";
import { moved, placeOf, type Body, type Frame } from "./body";
import { ease, larger, round, softly } from "./curve";
import { SIDES, type Human, type Side } from "./human";
import type { Span } from "./keys";
import { bringTo, legOf, piecesOf, tangled } from "./limb";
import { standsAt, type Recorded } from "./recorded";
import { toesOver } from "./shoe";
import { shoesOf, type Standing } from "./solve";
import { soleGives } from "./sole";
import { FPS } from "./text";

const RAD = Math.PI / 180,
  UP = new T.Vector3(0, 1, 0);
/** Frames over which a foot goes from how it stands to how it flies, and over which the speed it was held at is let go. */
const SOFT = 8,
  LETS = 12;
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
  for (let pass = 0, more = 3; pass < passes; pass++) {
    for (const foot of feet) foot.stand();
    const need = Array.from({ length: n }, (_, i) => Math.max(0, ...feet.map((foot) => foot.short(i, hips[i]))));
    settle(round(need, recorded.loop, (list) => softly(list)));
    if (pass === passes - 1 && more && spread(body, on, feet)) more--, pass--;
  }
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
  /** The same as it was recorded, by the length of the leg. */
  private readonly raw: T.Vector3[];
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
  private standing() {
    const much = new Array<number>(this.n).fill(0);
    for (const [from, to] of this.stands)
      for (let i = from - SOFT; i <= to + SOFT; i++) {
        const j = this.at(i);
        if (j in much) much[j] = Math.max(much[j], 1 - ease(Math.max(from - i, i - to, 0) / SOFT));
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
      seen = on.map(({ turn }) => new T.Euler().setFromQuaternion(turn.get(foot)!, "YXZ")),
      stands = this.standing(),
      // In many files a foot that stands flat is a little askew.
      askew = new Array<{ x: number; z: number } | null>(this.n).fill(null);
    for (const span of this.stands) {
      const list = this.frames(span),
        middle = (c: "x" | "z") => list.map((i) => seen[i][c]).sort((a, b) => a - b)[list.length >> 1],
        [x, z] = [middle("x"), middle("z")],
        flat = flatness(x, z);
      for (let i = span[0] - SOFT; i <= span[1] + SOFT; i++) if (this.at(i) in askew) askew[this.at(i)] ??= { x: x * flat, z: z * flat };
    }
    on.forEach((frame, i) => {
      const { x, y, z } = seen[i],
        by = askew[i] ?? { x: 0, z: 0 },
        level = stands[i] * flatness(x - by.x, z - by.z),
        // On a high heel the foot stands steeply already.
        pitch = softEnd((x - by.x * level) / RAD, steep),
        roll = z - by.z * level,
        over = toesOver(shoe, pitch);
      frame.set(foot, new T.Quaternion().setFromEuler(new T.Euler(pitch * RAD, y, roll, "YXZ")));
      if (!body.at.has(toes)) return;
      // Their joint was where the foot had it before.
      frame.at.delete(toes);
      // The toes of a shoe that stands lie on the floor, as those of a shoe do. In the air they do what was recorded.
      const lie = new T.Quaternion().setFromEuler(new T.Euler(over * RAD, y, pitch > 0 ? roll * (1 - ease(pitch / 25)) : roll, "YXZ")),
        fly = this.recorded.offset.has(toes) ? frame.turn.get(toes)! : frame.turn.get(foot)!;
      frame.set(toes, fly.clone().slerp(lie, stands[i]));
    });
  }

  // ---- Where it is
  /** The sole seen from the ankle, as foot, toes and shin are turned. */
  private under(i: number): T.Vector3[] {
    const { side, body } = this,
      frame = this.on[i],
      ankle = frame.place(`${side}Foot`),
      bones = (["LowerLeg", "Foot", "Toes"] as const).map((limb): Human => `${side}${limb}`).filter((bone) => body.at.has(bone));
    for (const bone of bones) frame.place(bone);
    const carried = moved(body, frame, bones);
    return body.soles[side].map((spot) => placeOf(spot, carried, new T.Vector3()).sub(ankle));
  }
  stand() {
    const { raw, stands, body, floor, n } = this,
      { k } = body,
      belt = (this.recorded.speed * k) / FPS,
      under = this.on.map((_, i) => this.under(i)),
      // How high the ankle is when the shoe just touches the floor.
      down = under.map((spots) => floor - Math.min(...spots.map(({ y }) => y))),
      way = raw.map((p, i) => p.clone().setY(Math.max(p.y, down[i] + 0.005 * k))),
      held = stands.map((span) => {
        const list = this.frames(span),
          goes = rolls(list.map((i) => under[i]), belt, k);
        // What stands all through a loop ends where it began.
        if (this.recorded.loop && span[1] - span[0] >= n) goes.forEach((p, u) => p.addScaledVector(goes[goes.length - 1], -u / goes.length));
        const off = list.reduce((sum, i, u) => sum.add(raw[i]).sub(goes[u]), new T.Vector3()).divideScalar(list.length);
        list.forEach((i, u) => (way[i] = goes[u].add(off).setY(down[i])));
        return { from: span[0], to: span[0] + list.length - 1 };
      });
    if (!(this.recorded.loop && held.some(({ from, to }) => to - from >= n - 1))) this.fly(way, down, held);
    this.way = way;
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
    // Read before anything is written: the end of one gap is beside the beginning of the next.
    const ends = gaps.map(({ from, to }) => ({
      from,
      to,
      long: from !== null && to !== null ? to - from : Infinity,
      a: from === null ? null : { off: off(from), lets: is(from).clone().sub(is(from - 1)).sub(was(from + 1 < n || loop ? from + 1 : from)).add(was(from)) },
      b: to === null ? null : { off: off(to), lets: is(to + 1).clone().sub(is(to)).sub(was(to)).add(was(to - 1 >= 0 || loop ? to - 1 : to)) },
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
          near = (frames: number) => 1 - Math.exp(-frames / 1.5),
          // Off the floor at once, and down at the last moment.
          clear = down[this.at(i)] + 0.012 * k * near(since) * near(until);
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
/** How flat a foot stands that is turned so far: 1 within 4 degrees, 0 from 12 on. */
const flatness = (x: number, z: number) => 1 - T.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(z)) / RAD, 4, 12);
/** Goes on as `x` and never over `most`. */
const softEnd = (x: number, most: number) => {
  const free = most - 20;
  return x < free ? x : free + 20 * Math.tanh((x - free) / 20);
};
/** The height of an ankle over the floor as the source rests. */
export const ankleOf = ({ offset }: Recorded, side: Side) => (["UpperLeg", "LowerLeg", "Foot"] as const).reduce((sum, limb) => sum + offset.get(`${side}${limb}`)!.y, offset.get("hips")!.y);

/** The way of an ankle over a shoe that rolls and does not slip: what lies lowest stays where it is. */
function rolls(under: readonly T.Vector3[][], belt: number, k: number): T.Vector3[] {
  const way = [new T.Vector3()];
  for (let u = 1; u < under.length; u++) {
    const a = under[u - 1],
      b = under[u],
      high = a.map(({ y }, s) => (y + b[s].y) / 2),
      low = Math.min(...high),
      by = new T.Vector3();
    let all = 0;
    high.forEach((y, s) => {
      const w = Math.exp((low - y) / (0.0015 * k));
      if (w < 0.01) return;
      all += w;
      by.addScaledVector(a[s], w).addScaledVector(b[s], -w);
    });
    way.push(way[u - 1].clone().addScaledVector(by, 1 / all).add(new T.Vector3(0, 0, -belt)));
  }
  return way;
}
