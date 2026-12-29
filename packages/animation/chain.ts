// What the machine of a set (playset.ts) does, written down frame by frame as one motion, so that the timeline shows and plays it like
// any other, with marks that say which motion lies where: an effect that belongs to a frame of a cut is found again in it. Two things
// are written down so: the chain, moves one after another when somebody presses at the first moment that counts, and a run, what
// somebody played with keys and mouse.
import { HERE, placedFrame, postureAt, turnedBy, type Place } from "./blend";
import type { Body, Frame } from "./body";
import type { Motion } from "./clip";
import { runs } from "./curve";
import type { Side } from "./human";
import type { Span } from "./keys";
import type { Moveset, Press } from "./moveset";
import { learning, Player, swingsOf, warm, type Laid, type Now, type Run, type Step } from "./playset";
import { FPS } from "./text";

/** A motion lies in the chain from that frame up to the one before `to`, and is in its own frame `at` where it begins. */
export interface Part {
  motion: string;
  /** By its name in the set; the stance, a walk and a run have none. */
  move: string | null;
  from: number;
  to: number;
  at: number;
  /** A loop has gone round and goes on: nothing begins here. Each round is a part, so what lies on a step of a walk is found at every
   *  such step. */
  again?: true;
}
export interface Chain {
  motion: Motion;
  parts: Part[];
  /** In frames of the chain: while the blade cuts, and from when each move may be left, or was broken off. The blows are the motion's
   *  own `hits`. */
  swings: Span[];
  leaves: number[];
}
/** So many frames in the stance before the first press and after all is over, and that a guard is held. It is a number and not "until
 *  only the stance is seen": then a chain is as long on every body, and a list can say so before one is worked out. The way back into
 *  the stance takes 17 frames. */
const RESTS = 24,
  HOLDS = 48;
/** Of a run its last frames are kept, a minute of them, and it is wound on to there by so many seconds at once. */
const LONGEST = 60 * FPS,
  WINDS = 0.25;

/** Which motion lies where in so many frames from the second `start` on, out of all that a machine has laid (`Player.laid`). A motion is
 *  moved to the nearest whole frame, so what lies on its first one is always found, and what lies on its blow where the chain says that
 *  it lands. One that was never seen for a frame is left out. */
export function partsOf(laid: readonly Laid[], start: number, frames: number, motionOf: (id: string) => Motion): Part[] {
  const begins = ({ at }: Laid) => Math.round((at - start) * FPS),
    parts = laid.flatMap(({ motion, move, frame }, i): Part[] => {
      const { loop, frames: own } = motionOf(motion),
        long = loop ? own.length - 1 : Infinity,
        first = begins(laid[i]),
        ends = Math.min(frames, i + 1 < laid.length ? begins(laid[i + 1]) : frames),
        rounds: Part[] = [];
      for (let from = first, at = frame; from < ends; from += long - at, at = 0)
        rounds.push({ motion, move, from, to: Math.min(ends, from + long - at), at, ...(from > first && { again: true }) });
      return rounds;
    }),
    [{ motion, move, from, to, at }, ...rest] = parts.filter(({ to }) => to > 0);
  // The first one plays from the first frame on, and may have begun long before.
  return [{ motion, move, from: 0, to, at: at + Math.max(0, -from) }, ...rest];
}
/** Lets a machine go on and writes down what it does. */
class Recorder {
  readonly player: Player;
  private readonly frames: Frame[] = [];
  private readonly stood: Now["stands"][] = [];
  private readonly hits: number[] = [];
  private back?: Place;
  constructor(
    set: Moveset,
    body: Body,
    private readonly motionOf: (id: string) => Motion,
    /** The second of its first frame. */
    private readonly start = 0,
  ) {
    this.player = new Player(set, body, motionOf, HERE);
  }
  goesTo(second: number): Step {
    const step = this.player.stepTo(second);
    for (const { at } of step.hits) this.hits.push(Math.round((at - this.start) * FPS));
    return step;
  }
  /** One more frame, at that second. */
  frame(second: number): Step & { now: Now } {
    const step = this.goesTo(second),
      { now } = this.player;
    this.back ??= this.home(now.at);
    this.frames.push(placedFrame(this.player.frame(), this.back));
    this.stood.push(now.stands);
    return { ...step, now };
  }
  /** What brings somebody who stands there back to where the stance stands, looking ahead. */
  private home({ x, z, yaw }: Place): Place {
    const { set, body } = this.player,
      { hips } = postureAt(body, this.motionOf(set.stance), 0),
      now = turnedBy({ x, z }, -yaw);
    return { x: hips.x - now.x, z: hips.z - now.z, yaw: -yaw };
  }
  chain(): Chain {
    const { frames, stood, motionOf } = this,
      { set, body, laid } = this.player,
      parts = partsOf(laid, this.start, frames.length, motionOf),
      moves = parts.filter(({ move }) => move !== null),
      none = () => ({ left: [], right: [] }),
      stands = (side: Side) => runs(stood, (on) => on[side]),
      within = ({ from, to }: Part, frame: number) => Math.max(from, Math.min(to, frame));
    return {
      motion: {
        frames, loop: false, speed: 0, stands: { left: stands("left"), right: stands("right") }, free: none(), rests: none(), sits: [], down: [], leans: [], sword: motionOf(set.stance).sword,
        hits: this.hits.filter((frame) => frame >= 0),
      },
      parts,
      swings: moves.flatMap((part) => swingsOf(body, motionOf(part.motion)).map(([from, to]): Span => [within(part, placeIn(part, from)), Math.min(part.to - 1, placeIn(part, to))]).filter(([from, to]) => from <= to)),
      leaves: moves
        .filter(({ again }) => !again)
        .map((part) => {
          const { leaves } = set.moves[part.move!],
            { loop, frames: own } = motionOf(part.motion),
            after = leaves !== undefined ? Math.round(leaves * FPS) : loop ? 0 : own.length - 1;
          // Of a loop it is counted from where it begins, as it is played: somebody who walks on guard begins in the middle of a step.
          return within(part, loop ? part.from + after : placeIn(part, after));
        }),
    };
  }
}

export function chainOf(set: Moveset, body: Body, motionOf: (id: string) => Motion, presses: readonly Press[]): Chain {
  const steps = chaining(set, body, motionOf, presses, Infinity);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}
/** The same in steps, for a page that draws pictures in the meantime: first the motions that are needed, one after another, then at
 *  most so many frames of the chain at once. */
export function* chaining(set: Moveset, body: Body, motionOf: (id: string) => Motion, presses: readonly Press[], most: number): Generator<undefined, Chain> {
  for (const id of new Set([set.stance, ...reached(set, presses).map((move) => set.moves[move].motion)])) yield* learning(body, () => motionOf(id));
  const recorder = new Recorder(set, body, motionOf),
    { player } = recorder;
  let next = 0,
    asked = 0,
    since = 0;
  /** The next press, at that second. Whoever holds a guard lets go of it then. */
  const press = (at: number) => {
    player.release("guard", at);
    if (next < presses.length) player.press(presses[next++], at);
    asked = at;
  };
  recorder.frame(0);
  press(RESTS / FPS);
  for (let i = 1; ; i++) {
    const laid = player.laid.length,
      // Every frame at its own second, so that nothing adds up.
      { began, now } = recorder.frame(i / FPS),
      { loop, frames: own } = motionOf(now.motion);
    if (player.laid.length > laid) since = i;
    if (began.length) press(Math.max(now.counts, loop ? (i + HOLDS) / FPS : 0));
    // The last one led nowhere.
    else if (next < presses.length && now.open && i / FPS >= asked) press((i + 1) / FPS);
    else if (i - since >= RESTS + (now.move === null ? 0 : set.moves[now.move].stays ? own.length : Infinity)) break;
    // Where a move begins, its blend was measured.
    if (began.length || i % most === 0) yield;
  }
  return recorder.chain();
}
/** What somebody played, or the last minute of it, brought back to where its first frame stands: in steps too, at most so many frames at
 *  once. Its last frame is what was seen last, so a run ends where it ended, and one that is shorter than a frame is one frame long. */
export function* replaying({ inputs, to }: Run, set: Moveset, body: Body, motionOf: (id: string) => Motion, most: number): Generator<undefined, Chain> {
  const last = Math.max(1, Math.min(LONGEST, Math.ceil(to * FPS - 1e-6))),
    start = to - last / FPS,
    recorder = new Recorder(set, body, motionOf, start),
    { player } = recorder;
  yield* warm(player);
  let next = 0;
  /** It hears what was pressed when it comes to it: whoever steers with the mouse says something in every picture, and all of an hour
   *  before the first step would be dear to keep in order. */
  function hears(second: number) {
    const from = next;
    for (; next < inputs.length && inputs[next].at <= second + 1 / FPS; next++) {
      const input = inputs[next];
      if ("goes" in input) player.go(input.goes, input.at);
      else if ("press" in input) player.press(input.press, input.at);
      else player.release(input.release, input.at);
    }
    return next > from;
  }
  for (let second = 0; second < start; ) {
    const laid = player.laid.length,
      heard = hears((second = Math.min(start, second + WINDS)));
    recorder.goesTo(second);
    // Only then there is something to work out.
    if (heard || player.laid.length > laid) yield;
  }
  for (let i = 0; i <= last; i++) {
    const laid = player.laid.length,
      // Nobody plays before the first second.
      second = Math.max(0, to - (last - i) / FPS);
    hears(second);
    recorder.frame(second);
    if (player.laid.length > laid || i % most === 0) yield;
  }
  return recorder.chain();
}
/** The moves that such presses can lead to, one out of another. */
function reached({ begins, moves }: Moveset, presses: readonly Press[]): string[] {
  const names = new Set<string>(),
    leads = (by: Moveset["begins"] = {}) =>
      presses.forEach((press) => {
        const name = by[press];
        if (name === undefined || names.has(name)) return;
        names.add(name);
        leads(moves[name].next);
      });
  leads(begins);
  return [...names];
}
const placeIn = ({ from, at }: Part, frame: number) => from + frame - at;
/** Where that frame of a motion lies in the chain: once for each time the motion plays, and not where it was left before. */
export const inChain = (parts: readonly Part[], motion: string, frame: number): number[] =>
  parts.filter((part) => part.motion === motion && frame >= part.at && placeIn(part, frame) < part.to).map((part) => placeIn(part, frame));
