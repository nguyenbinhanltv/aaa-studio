// What a film shows and for how long (record.ts), and what sounds in it (sound.ts).
import { fpsOf, type Clip } from "../timeline";
import { RATE } from "./codec";

/** A clip from its frame `from` to `to`, both in it, in its own rate. */
export interface Take {
  clip: Clip;
  from: number;
  to: number;
}
export interface Reel {
  /** One after another; in a turn, again and again until it is round. */
  takes: Take[];
  /** The camera goes once round the character in so many seconds: the film's length. */
  turn?: number;
}

/** The last frame a clip has. */
export const lastFrame = (c: Clip) => Math.round(c.dur * fpsOf(c));
/** The film's frames of a take. */
export const lengthOf = ({ clip, from, to }: Take) => Math.round(((to - from) * RATE) / fpsOf(clip)) + 1;
/** The film's frames. */
export const framesOf = ({ takes, turn }: Reel) => (turn ? turn * RATE : takes.reduce((n, take) => n + lengthOf(take), 0));
/** What the film shows in its frame `k`: the clip, the second in it, and whether the clip begins there. */
export function shownIn({ takes }: Reel) {
  const lengths = takes.map(lengthOf),
    all = lengths.reduce((a, b) => a + b);
  return (k: number) => {
    let own = k % all,
      i = 0;
    while (own >= lengths[i]) own -= lengths[i++];
    const { clip, from } = takes[i];
    // Never the very end, where a clip starts again.
    return { clip, t: Math.min(from / fpsOf(clip) + own / RATE, clip.dur - 1e-3), begins: own === 0 };
  };
}
