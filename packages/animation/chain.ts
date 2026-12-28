// Moves one after another as one motion, so that the timeline shows and plays them like any other. It is what the machine of the set
// (playset.ts) does when somebody presses at the first moment that counts, written down frame by frame, with marks that say which
// motion lies where: an effect that belongs to a frame of a cut is found again in the chain.
import { HERE } from "./blend";
import type { Body, Frame } from "./body";
import type { Motion } from "./clip";
import { runs } from "./curve";
import type { Side } from "./human";
import type { Span } from "./keys";
import type { Moveset, Press } from "./moveset";
import { Player, swingsOf } from "./playset";
import { FPS } from "./text";

/** A motion lies in the chain from that frame up to the one before `to`, and is in its own frame `at` where it begins. */
export interface Part {
  motion: string;
  /** By its name in the set; the stance has none. */
  move: string | null;
  from: number;
  to: number;
  at: number;
}
export interface Chain {
  motion: Motion;
  parts: Part[];
  /** In frames of the chain: while the blade cuts, and from when each move may be left, or was broken off. The blows are the motion's
   *  own `hits`. */
  swings: Span[];
  leaves: number[];
}
/** So many frames in the stance before the first press and after all is over, and that a guard is held. */
const RESTS = 24,
  HOLDS = 48;

/** The same in steps of at most so many frames, for a page that draws pictures in the meantime. */
export function* chaining(set: Moveset, body: Body, motionOf: (id: string) => Motion, presses: readonly Press[], _most: number): Generator<undefined, Chain> {
  return chainOf(set, body, motionOf, presses);
}
export function chainOf(set: Moveset, body: Body, motionOf: (id: string) => Motion, presses: readonly Press[]): Chain {
  const player = new Player(set, body, motionOf, HERE),
    frames: Frame[] = [player.frame()],
    stood = [player.now.stands],
    parts: Part[] = [{ motion: set.stance, move: null, from: 0, to: 1, at: 0 }],
    hits: number[] = [];
  let next = 0,
    asked = 0,
    since = 0;
  /** The next press, at that second. Whoever holds a guard lets go of it then. */
  const press = (at: number) => {
    player.release("guard", at);
    if (next < presses.length) player.press(presses[next++], at);
    asked = at;
  };
  press(RESTS / FPS);
  for (let i = 1; ; i++) {
    // Every frame at its own second, so that nothing adds up.
    const { began, hits: blows } = player.stepTo(i / FPS),
      now = player.now,
      { loop, frames: own } = motionOf(now.motion),
      last = parts[parts.length - 1];
    if (now.move !== last.move || began.length) {
      last.to = since = i;
      parts.push({ motion: now.motion, move: now.move, from: i, to: i + 1, at: Math.round(now.frame) });
    }
    frames.push(player.frame());
    stood.push(now.stands);
    for (const { at } of blows) hits.push(Math.round(at * FPS));
    if (began.length) press(Math.max(now.counts, loop ? (i + HOLDS) / FPS : 0));
    // The last one led nowhere.
    else if (next < presses.length && now.open && i / FPS >= asked) press((i + 1) / FPS);
    else if (now.seen.length === 1 && i - since >= RESTS + (now.move === null ? 0 : set.moves[now.move].stays ? own.length : Infinity)) break;
  }
  parts[parts.length - 1].to = frames.length;
  const none = () => ({ left: [], right: [] }),
    stands = (side: Side) => runs(stood, (on) => on[side]),
    moves = parts.filter(({ move }) => move !== null);
  return {
    motion: { frames, loop: false, speed: 0, stands: { left: stands("left"), right: stands("right") }, free: none(), rests: none(), sits: [], down: [], leans: [], sword: motionOf(set.stance).sword, hits },
    parts,
    swings: moves.flatMap((part) => swingsOf(body, motionOf(part.motion)).map(([from, to]): Span => [placeIn(part, from), Math.min(part.to - 1, placeIn(part, to))]).filter(([from, to]) => from <= to)),
    leaves: moves.map((part) => {
      const { leaves } = set.moves[part.move!],
        { loop, frames: own } = motionOf(part.motion);
      // Counted from where it begins, as it is played: somebody who walks on guard begins in the middle of a step.
      return Math.min(part.to, part.from + (leaves !== undefined ? Math.round(leaves * FPS) : loop ? 0 : own.length - 1));
    }),
  };
}
const placeIn = ({ from, at }: Part, frame: number) => from + frame - at;
/** Where that frame of a motion lies in the chain: once for each time the motion plays, and not where it was left before. */
export const inChain = (parts: readonly Part[], motion: string, frame: number): number[] =>
  parts.filter((part) => part.motion === motion && frame >= part.at && placeIn(part, frame) < part.to).map((part) => placeIn(part, frame));
