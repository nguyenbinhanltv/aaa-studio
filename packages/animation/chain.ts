// Moves one after another as one motion, so that the timeline shows and plays them like any other. It is what the machine of the set
// (playset.ts) does when somebody presses at the first moment that counts, written down frame by frame, with marks that say which
// motion lies where: an effect that belongs to a frame of a cut is found again in the chain.
import { HERE } from "./blend";
import type { Body, Frame } from "./body";
import type { Motion } from "./clip";
import { SIDES, type Side } from "./human";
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
  /** In frames of the chain: while the blade cuts, and from when each move may be left. The blows are the motion's own `hits`. */
  swings: Span[];
  leaves: number[];
}
/** Seconds in the stance before the first press, and after all is over. */
const RESTS = 0.4;
/** No chain is longer, seconds. */
const LONGEST = 60;

export function chainOf(set: Moveset, body: Body, motionOf: (id: string) => Motion, presses: readonly Press[]): Chain {
  const player = new Player(set, body, motionOf, HERE),
    frames: Frame[] = [player.frame()],
    stands: Record<Side, [number, number][]> = { left: [], right: [] },
    parts: Part[] = [{ motion: set.stance, move: null, from: 0, to: 1, at: 0 }],
    hits: number[] = [],
    rests = Math.round(RESTS * FPS),
    seen = (i: number) => {
      for (const side of SIDES) {
        if (!player.now.stands[side]) continue;
        const last = stands[side][stands[side].length - 1];
        if (last && last[1] === i - 1) last[1] = i;
        else stands[side].push([i, i]);
      }
    };
  let next = 0,
    since = 0,
    pressed = -1;
  seen(0);
  for (let i = 1; i <= LONGEST * FPS; i++) {
    const { does, move } = player.now,
      takes = move === null ? rests : Math.round((set.moves[move].takes ?? set.moves[move].leaves ?? 0) * FPS);
    // One press in every move, and the first one in the stance.
    if (next < presses.length && pressed !== since && (does === "move" || next === 0) && i - since >= takes) {
      player.press(presses[next++], i / FPS);
      pressed = since;
    }
    // Every frame at its own second, so that nothing adds up.
    const step = player.stepTo(i / FPS),
      now = player.now;
    if (step.began.length || now.does !== does) {
      parts[parts.length - 1].to = i;
      parts.push({ motion: now.motion, move: now.move, from: i, to: i + 1, at: Math.round(now.frame) });
      since = i;
    }
    frames.push(player.frame());
    seen(i);
    for (const { at } of step.hits) hits.push(Math.round(at * FPS));
    if (next === presses.length && now.does === "stance" && now.seen.length === 1 && i - since >= rests) break;
  }
  parts[parts.length - 1].to = frames.length;
  const none = () => ({ left: [], right: [] }),
    moves = parts.filter(({ move }) => move !== null);
  return {
    motion: { frames, loop: false, speed: 0, stands, free: none(), rests: none(), sits: [], down: [], leans: [], sword: motionOf(set.stance).sword, hits },
    parts,
    swings: moves.flatMap((part) => swingsOf(body, motionOf(part.motion)).map(([from, to]): Span => [placeIn(part, from), Math.min(part.to - 1, placeIn(part, to))]).filter(([from, to]) => from <= to)),
    leaves: moves.map((part) => placeIn(part, Math.round((set.moves[part.move!].leaves ?? 0) * FPS))),
  };
}
const placeIn = ({ from, at }: Part, frame: number) => from + frame - at;
/** Where that frame of a motion lies in the chain: once for each time the motion plays, and not where it was left before. */
export const inChain = (parts: readonly Part[], motion: string, frame: number): number[] =>
  parts.filter((part) => part.motion === motion && frame >= part.at && placeIn(part, frame) < part.to).map((part) => placeIn(part, frame));
