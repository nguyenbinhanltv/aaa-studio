// The machine that plays a set of moves (moveset.ts) on a body: what somebody presses and when, and out of that which motion stands at
// which frame, with which others it blends, where the body goes and when a blow lands. The chain on the timeline, keys and mouse and
// the tests are all this one. It has no time of its own and knows no stage: whoever plays says how much time has gone. What happens
// inside a step happens at its own time and not at the end of the step, so the same presses give the same fight at any frame rate.
import * as T from "three";
import { armsOver, counted, goingOver, HERE, momentOf, placed, placedFrame, postureAt, roundsTo, standing, staying, turnedBy, type Place, type Posture, type Rounds, type Stays } from "./blend";
import { carry, type Body, type Frame } from "./body";
import type { Motion } from "./clip";
import { ease, runs } from "./curve";
import { SIDES, type Side } from "./human";
import type { Span } from "./keys";
import type { Carries, Move, Moveset, Press } from "./moveset";
import { FPS } from "./text";
import type { GripTrack } from "./grips";
import { bladeOf, inHand } from "./weapon";

/** So many seconds before a move takes one a press is kept for it. An earlier one is forgotten. */
export const KEPT = 0.18;
/** Seconds in which one motion goes over into another where the set says nothing, into the stance, and into walking and running. */
const FADES = { move: 0.1, stance: 0.28, go: 0.2 };
/** Radians a second that somebody turns who walks or runs. */
const TURNS = 9;
/** How much the step of a foot, a hand and the tip of a blade may change from one frame to the next in a blend, metres on a leg of
 *  the texts: with less time than that needs the blend takes longer. But the body is all in its new motion so many frames before the
 *  blow of that. */
const EVEN = { foot: 0.09, hand: 0.075, tip: 0.24 },
  BEFORE = 3;
/** Whoever is hit is thrown out of what he does in so many seconds at most, even or not. */
const THROWN = 0.13;
/** A blend is looked at in so many steps before it is known how long it takes. */
const LOOKS = 8;
/** A body that is turned further than this against the way its new motion begins goes on from there. */
const ASTRAY = 1.3;
const TINY = 1e-9;

// ---- What the blade does --------------------------------------------------------------------------------------------------------
const swings = new WeakMap<Motion, Span[]>();
/** Round each blow the frames in which the tip of the blade is faster than a third of its best. A motion belongs to one body, so it is
 *  measured once. */
export function swingsOf(body: Body, motion: Motion): Span[] {
  const had = swings.get(motion);
  if (had) return had;
  const found = swingsIn(body, motion);
  swings.set(motion, found);
  return found;
}
function swingsIn(body: Body, { frames, hits = [], sword }: Motion): Span[] {
  if (!sword || !hits.length) return [];
  return swingRanges(bladeOf(inHand(body, sword), frames.map((frame) => carry(body, frame))).map(({ tip }) => tip), hits);
}

/** Do not register a new stroke simply because the blade appeared in the other hand. */
export function gripSwings(body: Body, { frames, hits = [] }: Motion, { held }: GripTrack): Span[] {
  if (!hits.length) return [];
  return held.flatMap(({ start, last, prop }) => {
    const here = hits.filter((f) => f >= start && f <= last);
    if (!here.length) return [];
    const tips = bladeOf(prop, frames.slice(start, last + 1).map((frame) => carry(body, frame))).map(({ tip }) => tip);
    return swingRanges(tips, here.map((f) => f - start)).map(([a, b]): Span => [start + a, start + b]);
  });
}
function swingRanges(tips: T.Vector3[], hits: readonly number[]): Span[] {
  const speed = tips.map((tip, i) => tip.distanceTo(tips[Math.max(0, i - 1)])),
    most = Math.max(...speed),
    fast = runs(speed, (is) => is > most / 3);
  return hits.map((hit) => {
    const [from, to] = fast.find(([a, b]) => hit >= a && hit <= b) ?? [hit, hit];
    return [Math.max(0, from - 1), to];
  });
}

// ---- Before somebody plays ----------------------------------------------------------------------------------------------------------
/** All that the machine reads of a motion, each part in a step of its own. */
export function* learning(body: Body, motionOf: () => Motion): Generator<undefined, void> {
  const motion = motionOf();
  yield;
  postureAt(body, motion, 0);
  yield;
  swingsOf(body, motion);
  yield;
}
/** Works out what a player needs of all motions of its set, for a page that draws pictures in the meantime. Without it the first press
 *  of each move is felt. */
export function* warm(player: Player): Generator<undefined, void> {
  const { set, body } = player,
    all = [set.stance, ...Object.values(set.moves).map(({ motion }) => motion), set.walk, set.run];
  for (const one of new Set(all)) yield* learning(body, () => player.motion(one));
}

// ---- What it is told, and what it says ---------------------------------------------------------------------------------------------
/** Where the keys point on the floor, 1 at most, and whether they ask to run. `to`: the way that whoever has a target looks, radians. */
export interface Goes {
  x: number;
  z: number;
  run?: boolean;
  to?: number;
}
/** Where keys point: so far to the right and so far ahead, seen by a camera that looks along `yaw`. The camera counts in whole degrees:
 *  while somebody looks round, not every picture is another way. */
export const wayOf = (right: number, ahead: number, yaw: number): { x: number; z: number } => {
  const looks = Math.round(yaw * T.MathUtils.RAD2DEG) * T.MathUtils.DEG2RAD;
  return { x: ahead * Math.sin(looks) - right * Math.cos(looks), z: ahead * Math.cos(looks) + right * Math.sin(looks) };
};
const same = (a: Goes, b: Goes) => a.x === b.x && a.z === b.z && !a.run === !b.run && a.to === b.to;
/** Something that the machine was told, and when, in seconds of its own time. */
export type Input = { at: number } & ({ press: Press } | { release: "guard" } | { goes: Goes });
/** What somebody played with a set, up to that second. It is all there is to keep: told the same at the same seconds, a machine does the
 *  same again, on this body or on another one (`replaying`, chain.ts). */
export interface Run {
  set: string;
  inputs: readonly Input[];
  to: number;
}
/** A move began, or its blow of that number landed: at so many seconds of the machine's time. */
export interface Began {
  move: string;
  motion: string;
  at: number;
}
export interface Hit extends Began {
  blow: number;
}
export interface Step {
  began: Began[];
  hits: Hit[];
}
/** A motion was laid over what played before, at that second and from its own frame `frame` on. The stance, a walk and a run are no
 *  moves. */
export interface Laid {
  motion: string;
  move: string | null;
  at: number;
  frame: number;
}
export interface Now {
  time: number;
  /** What plays: a move by its name in the set, or none. */
  does: "stance" | "walk" | "run" | "move";
  move: string | null;
  /** Its motion and the frame of that: there lies what was laid on it. */
  motion: string;
  frame: number;
  /** A press begins its move at once. Otherwise it does when this may be left, if it comes after `counts`. */
  open: boolean;
  counts: number;
  /** All that is seen of motions now, the newest last. The weights come to 1. */
  seen: { motion: string; frame: number; weight: number }[];
  /** The number of the blow whose swing is on. */
  swing: number | null;
  /** Under the hips, and the way the character looks. */
  at: Place;
  stands: Record<Side, boolean>;
}

/** A way over the floor from a second on, in parts, and so many metres a second fast. */
interface Path {
  since: number;
  speed: number;
  parts: Bend[];
}
/** So many seconds after that somebody is at this place, and from then on turns by so many radians a second round that spot. */
interface Bend extends Place {
  from: number;
  turns: number;
  round: { x: number; z: number };
}
interface Layer {
  does: Now["does"];
  move: string | null;
  id: string;
  motion: Motion;
  /** It begins at that frame, that second, and takes so many seconds to be all there is. */
  from: number;
  since: number;
  fade: number;
  path: Path;
  /** The way that it goes, turned by that against its text. */
  aside: number;
  rounds: Rounds;
  stays: Stays;
}
const NOBODY: Rounds = { yaw: 0, feet: { left: 0, right: 0 }, elbows: { left: 0, right: 0 } },
  NONE: Stays = { left: null, right: null };
const wrapped = (angle: number) => angle - Math.round(angle / (2 * Math.PI)) * 2 * Math.PI;
const ahead = (yaw: number) => ({ x: Math.sin(yaw), z: Math.cos(yaw) });
/** Where somebody is after so many seconds. */
function along({ speed, parts }: Path, seconds: number): Place {
  const { x, z, yaw, from, turns, round } = parts.filter((part) => part.from <= seconds).pop() ?? parts[0],
    [by, goes] = [turns * (seconds - from), speed * (seconds - from)];
  // The way that a foot is left behind on, and that turned round the foot.
  return { ...turnedBy({ x: x + goes * Math.sin(yaw), z: z + goes * Math.cos(yaw) }, by, round), yaw: yaw + by };
}
/** Which way a motion goes by itself, up to its blow or to where it is furthest from its beginning. Null: it stays about where it is. */
function travels({ k }: Body, { frames, loop, hits }: Motion): { x: number; z: number } | null {
  if (loop) return null;
  const place = (frame: Frame) => frame.at.get("hips")!,
    first = place(frames[0]),
    goes = (frame: Frame) => ({ x: place(frame).x - first.x, z: place(frame).z - first.z }),
    far = ({ x, z }: { x: number; z: number }) => Math.hypot(x, z),
    { x, z } = hits?.length ? goes(frames[hits[0]]) : frames.map(goes).reduce((a, b) => (far(b) > far(a) ? b : a)),
    long = Math.hypot(x, z);
  return long > 0.1 * k ? { x: x / long, z: z / long } : null;
}
/** The same motion on a way that is turned: whoever jumps back can jump to any side and look where he looked. Each foot leaves the
 *  floor and comes down again, and what stands stays. */
function turnedAside(now: Posture, first: Posture, by: number): Posture {
  const hips = turnedBy(now.hips, by, first.hips),
    foot = (side: Side) => ({ ...now.feet[side], ...turnedBy(now.feet[side], by, first.feet[side]) });
  return { ...now, hips: new T.Vector3(hips.x, now.hips.y, hips.z), feet: { left: foot("left"), right: foot("right") } };
}
const weight = ({ since, fade }: Layer, t: number) => (fade ? ease((t - since) / fade) : 1);

// ---- The machine ---------------------------------------------------------------------------------------------------------------
/** A set in somebody's hands. `motionOf`: a motion of the library solved on this body, by its id. */
export class Player {
  private t = 0;
  private layers: Layer[];
  private inputs: Input[] = [];
  /** Presses that came before they could count, the oldest first. */
  private waiting: { press: Press; at: number }[] = [];
  private goes: Goes = { x: 0, z: 0 };
  private guards = false;
  /** The move may be left. */
  private open = true;
  /** What may follow the last move, and until when: whoever walks on out of a cut can still go on with the next one. What is held can
   *  be followed until its key is let go. */
  private follows: { next?: Move["next"]; closes?: number } = {};
  private told: Step = { began: [], hits: [] };
  private readonly heard: Input[] = [];
  /** All that it has laid so far, the stance first. */
  readonly laid: Laid[];
  private readonly motions = new Map<string | Carries, Motion>();
  constructor(
    readonly set: Moveset,
    readonly body: Body,
    private readonly motionOf: (id: string) => Motion,
    at: Place = HERE,
  ) {
    this.layers = [{ does: "stance", move: null, id: set.stance, motion: this.motion(set.stance), from: 0, since: 0, fade: 0, path: { since: 0, speed: 0, parts: [{ ...at, from: 0, turns: 0, round: at }] }, aside: 0, rounds: NOBODY, stays: NONE }];
    this.laid = [{ motion: set.stance, move: null, at: 0, frame: 0 }];
  }

  // ---- What it is told. `at`: when, in its own seconds; a time that is over counts as now.
  press(press: Press, at = this.t) {
    this.input({ press, at });
  }
  release(release: "guard", at = this.t) {
    this.input({ release, at });
  }
  go({ x, z, run, to }: Goes, at = this.t) {
    // A copy, since a page keeps its keys in one object. A stick that says nothing sensible says nothing.
    this.input({ goes: { x: x || 0, z: z || 0, run, to: Number.isFinite(to) ? to : undefined }, at });
  }
  private input(input: Input) {
    // What happened by itself up to now came before it. That little later it comes after that once more when the run is played again.
    // A time that is no number counts as now, too: a step would never come to its end.
    input.at = input.at > this.t + TINY ? input.at : this.t + TINY;
    let i = this.inputs.length;
    while (i > 0 && this.inputs[i - 1].at > input.at) i--;
    this.inputs.splice(i, 0, input);
  }
  /** What was played with it so far. */
  get run(): Run {
    return { set: this.set.id, inputs: [...this.heard], to: this.t };
  }
  step(seconds: number): Step {
    return this.stepTo(this.t + seconds);
  }
  /** Lets time go on to that second, and says what happened after the one before. */
  stepTo(until: number): Step {
    this.told = { began: [], hits: [] };
    // The first picture of a page has no time before it.
    if (!Number.isFinite(until)) return this.told;
    for (;;) {
      const [input] = this.inputs,
        due = this.due();
      // Sixtieths do not add up to the last bit: what falls on the end of this step belongs to it.
      if (Math.min(input?.at ?? Infinity, due) > until + TINY) break;
      if (input && input.at <= due) {
        this.inputs.shift();
        this.passes(input.at);
        this.takes(input);
      } else {
        this.passes(due);
        this.open = true;
        this.goesOn(this.held || due >= this.ends() - TINY);
      }
    }
    this.passes(until);
    return this.told;
  }

  // ---- What happens
  private get top() {
    return this.layers[this.layers.length - 1];
  }
  /** What the set says of the move that plays. */
  private get move(): Move | null {
    const { move } = this.top;
    return move === null ? null : this.set.moves[move];
  }
  /** It lasts as long as its key is held. */
  private get held() {
    return this.top.does === "move" && this.top.motion.loop;
  }
  /** When the move that plays is over. */
  private ends() {
    return this.top.does !== "move" || this.held || this.move!.stays ? Infinity : this.when();
  }
  /** A time of the set, in whole frames; without one the end of the motion. */
  private when(seconds?: number) {
    const { since, motion } = this.top;
    return since + (seconds !== undefined ? Math.round(seconds * FPS) : motion.loop ? 0 : motion.frames.length - 1) / FPS;
  }
  /** From when a press counts. */
  private get counts() {
    return this.open ? this.t : this.when(this.move!.takes ?? this.move!.leaves);
  }
  /** When something happens by itself. */
  private due() {
    return this.open ? this.ends() : this.when(this.move!.leaves);
  }
  /** The move that a press leads to now. */
  private leadsTo(press: Press) {
    const { next, closes = Infinity } = this.follows;
    return (this.t <= closes + TINY && next?.[press]) || this.set.begins[press];
  }
  /** Blows that land up to that moment, each once: after the last one, and at this one still. */
  private passes(until: number) {
    const { move, id, motion, since, from } = this.top;
    if (move !== null)
      motion.hits?.forEach((hit, blow) => {
        const at = since + (hit - from) / FPS;
        if (at > this.t && at <= until) this.told.hits.push({ move, motion: id, blow, at });
      });
    this.t = Math.max(this.t, until);
    // What a newer motion covers whole is no more seen. It goes at once: in a long step they would pile up, and each new one looks at all.
    while (this.layers.slice(1).some(({ since, fade }) => since + fade <= this.t)) this.layers.shift();
  }
  private takes(input: Input) {
    // A page says in every picture where its keys point.
    if ("goes" in input && same(input.goes, this.goes)) return;
    this.heard.push(input);
    if ("goes" in input) {
      this.goes = input.goes;
      if (this.open && !this.held) this.walks();
      return;
    }
    if ("release" in input) {
      this.guards = false;
      if (this.open && this.held) this.goesOn();
      return;
    }
    const { press, at } = input;
    if (press === "guard") {
      this.guards = true;
      // It is held: a move that plays goes over into it when it may.
      if (this.open && !this.held) this.begins(press);
      return;
    }
    if (!this.leadsTo(press)) return;
    // Nobody waits to be hit.
    if (press === "hurt" || press === "win" || this.open) return void this.begins(press);
    if (this.counts - at > KEPT + TINY) return;
    // Somebody who changes his mind gets what he pressed last. The same again waits behind the first one.
    if (this.waiting.length && this.waiting[0].press !== press) this.waiting = [];
    this.waiting.push({ press, at });
  }
  /** The move may be left now, or it is `over`. */
  private goesOn(over = this.held) {
    const [first, ...later] = this.waiting;
    this.waiting = [];
    if (this.held && !this.guards) this.follows.closes ??= this.t;
    if (first && this.begins(first.press)) this.waiting = later.filter(({ at }) => this.counts - at <= KEPT + TINY);
    else if (this.guards && (this.held || this.begins("guard"))) return;
    else if (this.goes.x || this.goes.z) this.walks();
    else if (over) this.stands();
  }
  /** Whether the press leads anywhere. */
  private begins(press: Press) {
    const name = this.leadsTo(press);
    if (name === undefined) return false;
    this.waiting = [];
    const { motion, aims, next, closes, fade = FADES.move } = this.set.moves[name],
      { x, z, to } = this.goes,
      keys = x || z ? Math.atan2(x, z) : undefined;
    this.lay({ does: "move", move: name, id: motion, fade, yaw: aims === "body" ? (to ?? keys) : undefined, way: aims === "way" ? keys : undefined, sudden: press === "hurt" });
    this.told.began.push({ move: name, motion, at: this.t });
    // A blow on its first frame lands as it begins; `passes` says those that come later.
    this.top.motion.hits?.forEach((hit, blow) => hit === this.top.from && this.told.hits.push({ move: name, motion, blow, at: this.t }));
    this.open = false;
    this.follows = { next, closes: this.held && closes === undefined ? undefined : this.when(closes) };
    return true;
  }
  private stands() {
    if (this.top.does !== "stance") this.lay({ does: "stance", move: null, id: this.set.stance, fade: FADES.stance });
    this.open = true;
  }
  /** Goes where the keys point, or stops. */
  private walks() {
    const { x, z, run } = this.goes,
      does = !x && !z ? "stance" : run ? "run" : "walk";
    // A move that may be left goes on by itself as long as no key asks for more.
    if (does === "stance") return void (this.top.does !== "move" && this.stands());
    const { path } = this.top,
      now = along(path, this.t - path.since),
      yaw = Math.atan2(x, z);
    if (this.top.does === does) this.top.path = this.way(this.top.motion, this.frameOf(this.top), now, yaw);
    else this.lay({ does, move: null, id: this.set[does].legs, fade: FADES.go, turns: yaw });
    this.open = true;
  }

  // ---- Where the next motion lies
  /** Lays a motion over what plays now, so that the body goes on from where it is. `yaw`: the way it has to look from the beginning,
   *  `turns`: the way it turns to as it goes, `way`: where it has to go. */
  private lay({ does, move, id, fade, yaw, turns, way, sudden }: Pick<Layer, "does" | "move" | "id" | "fade"> & { yaw?: number; turns?: number; way?: number; sudden?: boolean }) {
    const { body, t } = this,
      { k } = body,
      motion = this.motion(does === "walk" || does === "run" ? this.set[does] : id),
      now = this.posture(),
      { path } = this.top,
      { yaw: looks } = along(path, t - path.since),
      first = postureAt(body, motion, 0),
      // Somebody caught half way round goes on from there.
      off = wrapped(now.yaw - first.yaw - looks),
      faces = yaw === undefined ? (Math.abs(off) > ASTRAY ? looks + off : looks) : looks + wrapped(yaw - looks),
      speed = this.top.motion.speed,
      goes = travels(body, motion),
      aside = way === undefined || !goes ? 0 : wrapped(way - faces - Math.atan2(goes.x, goes.z)),
      // Under way the hips do not stop at once.
      runs = { x: ahead(looks).x * speed * fade * 0.6, z: ahead(looks).z * speed * fade * 0.6 };
    const from = motion.speed ? this.phase(motion, now, faces) : 0,
      next = placed(postureAt(body, motion, from), { x: 0, z: 0, yaw: faces }),
      // The foot stays that makes the other one step where the motion goes.
      want = goes ? { x: runs.x + 0.3 * goes.x * k, z: runs.z + 0.3 * goes.z * k } : runs,
      hips = { x: now.hips.x - next.hips.x, z: now.hips.z - next.hips.z },
      places = [
        ...SIDES.filter((side) => now.feet[side].stands && next.feet[side].stands).map((side) => ({ x: now.feet[side].x - next.feet[side].x, z: now.feet[side].z - next.feet[side].z, more: 0 })),
        { x: hips.x + runs.x, z: hips.z + runs.z, more: 0.12 * k },
      ],
      cost = ({ x, z, more }: (typeof places)[number]) => Math.hypot(x - hips.x - want.x, z - hips.z - want.z) + more,
      { x, z } = places.reduce((a, b) => (cost(b) < cost(a) - TINY ? b : a)),
      there = placed(postureAt(body, motion, from), { x, z, yaw: faces }),
      layer: Layer = {
        does, move, id, motion, from, since: t, fade,
        path: this.way(motion, from, { x, z, yaw: faces }, turns ?? faces), aside, rounds: NOBODY, stays: staying(body, now, there),
      },
      // Both motions go on in the meantime: how long it takes hangs on how long it takes. Somebody who turns about goes round the way
      // that needs less, which is the one that a cut goes too.
      { rounds, needs } = roundsTo(now, there)
        .map((rounds) => ({ rounds, needs: this.needs({ ...layer, rounds }, this.needs({ ...layer, rounds }, LOOKS / FPS)) }))
        .reduce((a, b) => (b.needs < a.needs ? b : a)),
      most = sudden ? THROWN : motion.hits?.length ? (motion.hits[0] - BEFORE) / FPS : Infinity;
    this.layers.push({ ...layer, rounds, fade: Math.max(0, Math.min(most, Math.max(fade, needs))) });
    this.laid.push({ motion: layer.id, move, at: t, frame: from });
  }
  /** How many seconds a motion takes at least to be laid over what plays now, for feet, hands and blade to stay even. An arm goes round
   *  its shoulder and a body that turns round its middle: such a step changes its way too, so it is measured and not reckoned. */
  private needs(layer: Layer, about: number): number {
    // Nothing changes at all, and a share of no time is no number.
    if (!about) return 0;
    const { body } = this,
      { k } = body,
      sword = this.top.motion.sword,
      { stays } = layer,
      step = (about * FPS) / LOOKS,
      on = Array.from({ length: LOOKS + 1 }, (_, i) => {
        const at = this.t + (about * i) / LOOKS;
        return i === LOOKS ? this.at(layer, at) : goingOver(body, this.posture(at), this.at(layer, at), { since: i * step, left: (LOOKS - i) * step, stays, sword: layer.motion.sword });
      }),
      carried = on.map((p) => carry(body, standing(body, p))),
      /** With twice the time a step changes a quarter as much. */
      takes = (spots: readonly T.Vector3[], even: number) =>
        LOOKS * Math.sqrt(Math.max(...spots.slice(1, -1).map((spot, i) => spots[i].clone().add(spots[i + 2]).addScaledVector(spot, -2).length())) / (even * k)),
      hand = (side: Side) => carried.map((bones) => body.at.get(`${side}Hand`)!.clone().applyMatrix4(bones.get(`${side}Hand`)!));
    return (
      Math.max(
        ...SIDES.map((side) => (stays[side] ? 0 : takes(on.map(({ feet }) => new T.Vector3(feet[side].x, 0, feet[side].z)), EVEN.foot))),
        ...SIDES.map((side) => takes(hand(side), EVEN.hand)),
        sword ? takes(bladeOf(inHand(body, sword), carried).map(({ tip }) => tip), EVEN.tip) : 0,
      ) / FPS
    );
  }
  /** The way of a motion that is at that frame and that place now and turns to `yaw`: round the foot that stands. */
  private way(motion: Motion, frame: number, at: Place, yaw: number): Path {
    const all = wrapped(yaw - at.yaw),
      path: Path = { since: this.t, speed: motion.speed, parts: [] };
    let [now, from, left] = [at, 0, Math.abs(all)];
    // From one whole frame of it to the next, since a foot begins to stand at one.
    while (left > TINY) {
      const { feet } = placed(postureAt(this.body, motion, frame + from * FPS), now),
        [foot, other] = SIDES.filter((side) => feet[side].stands),
        // Nobody turns with both feet on the floor, unless they never leave it.
        waits = !!other && from * FPS < motion.frames.length,
        next = (Math.floor(frame + from * FPS + 1e-6) + 1 - frame) / FPS,
        until = waits ? next : Math.min(next, from + left / TURNS),
        { x, z } = foot ? feet[foot] : now;
      path.parts.push({ ...now, from, turns: waits ? 0 : Math.sign(all) * TURNS, round: { x, z } });
      if (!waits) left -= TURNS * (until - from);
      from = until;
      now = along(path, from);
    }
    path.parts.push({ ...now, yaw: at.yaw + all, from, turns: 0, round: now });
    return path;
  }
  /** The frame of a walk or a run whose feet are nearest to where they are now. */
  private phase(motion: Motion, now: Posture, yaw: number) {
    let best = 0,
      least = Infinity;
    for (let i = 0; i < motion.frames.length - 1; i++) {
      const next = placed(postureAt(this.body, motion, i), { x: 0, z: 0, yaw }),
        off = SIDES.reduce((sum, side) => {
          const [a, b] = [now, next].map(({ feet, hips }) => ({ x: feet[side].x - hips.x, z: feet[side].z - hips.z, stands: feet[side].stands }));
          return sum + Math.hypot(a.x - b.x, a.z - b.z) + (a.stands === b.stands ? 0 : 0.12 * this.body.k);
        }, 0);
      if (off < least - TINY) (least = off), (best = i);
    }
    return best;
  }
  /** A motion by its id, or the legs of one with the arms of another. */
  motion(of: string | Carries): Motion {
    let is = this.motions.get(of);
    if (!is) {
      is = typeof of === "string" ? this.motionOf(of) : armsOver(this.body, this.motionOf(of.legs), this.motionOf(of.arms), { free: of.free });
      this.motions.set(of, is);
    }
    return is;
  }

  // ---- The body
  private frameOf({ from, since }: Layer, t = this.t) {
    const at = from + (t - since) * FPS,
      whole = Math.round(at);
    // Not 11.9999999: a swing would begin a frame late.
    return Math.abs(at - whole) < 1e-6 ? whole : at;
  }
  private at(layer: Layer, t: number): Posture {
    const { motion, path, aside, rounds, from } = layer,
      own = postureAt(this.body, motion, this.frameOf(layer, t));
    return counted(placed(aside ? turnedAside(own, postureAt(this.body, motion, from), aside) : own, along(path, t - path.since)), rounds);
  }
  private posture(t = this.t): Posture {
    let now = this.at(this.layers[0], t);
    for (const layer of this.layers.slice(1)) {
      const next = this.at(layer, t),
        since = (t - layer.since) * FPS,
        left = layer.fade * FPS - since;
      now = left <= TINY ? next : goingOver(this.body, now, next, { since, left, stays: layer.stays, sword: layer.motion.sword });
    }
    return now;
  }
  /** The body as it stands now, in the axes of the floor. This and `now` each work the posture out: together a tenth of a millisecond
   *  in a blend, a fiftieth without one, so they share nothing. A step that lays a motion takes some milliseconds, once. */
  frame(): Frame {
    const [only, more] = this.layers,
      frame = this.frameOf(only);
    // Alone and on a whole frame it is the frame of the motion itself.
    if (!more && !only.aside && Number.isInteger(frame)) return placedFrame(only.motion.frames[momentOf(only.motion, frame)], along(only.path, this.t - only.path.since));
    return standing(this.body, this.posture());
  }
  get now(): Now {
    const { top, t } = this,
      { does, move, id, motion } = top,
      { hips, feet } = this.posture(),
      { yaw } = along(top.path, t - top.path.since),
      moment = (layer: Layer) => momentOf(layer.motion, this.frameOf(layer)),
      frame = moment(top);
    let rest = 1;
    const seen = [...this.layers].reverse().flatMap((layer, i, all) => {
      const share = i === all.length - 1 ? 1 : weight(layer, t),
        is = { motion: layer.id, frame: moment(layer), weight: rest * share };
      rest *= 1 - share;
      return is.weight > 0 ? [is] : [];
    });
    const swing = does === "move" ? swingsOf(this.body, motion).findIndex(([from, to]) => frame >= from && frame <= to) : -1;
    return { time: t, does, move, motion: id, frame, open: this.open, counts: this.counts, seen: seen.reverse(), swing: swing < 0 ? null : swing, at: { x: hips.x, z: hips.z, yaw }, stands: { left: feet.left.stands, right: feet.right.stands } };
  }
}
