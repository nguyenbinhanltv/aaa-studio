// Where what is laid on a clip begins on the clip that plays: on its own clip at its frame, and on one that is put together from
// others (Clip.parts, the chain of a set of moves) at that frame of each part that shows its clip. The effects
// (apps/studio/vfx/scene.ts), the sounds (apps/studio/sfx/player.ts) and their rows on the timeline ask the same here.
import type { Clip } from "../../../packages/project-api/scene";

/** In whole frames of the clip that plays: where it begins, and where the part it comes with ends. */
export interface Begin {
  frame: number;
  to: number;
}
/** What says which clip plays, how long it is and what it is put together from. */
export type Plays = Pick<Clip, "name" | "dur" | "parts">;

/** The starts of what is laid on `clip` from `frame` on (no clip: on every one), in the order they come; none where it is not
 *  shown. Seconds are made whole frames first: a part does not hold the frame it ends at, and seconds never meet exactly. */
export function beginsOn(plays: Plays, clip: string | undefined, frame: number, fps: number): Begin[] {
  const end = Math.round(plays.dur * fps);
  if (!clip || clip === plays.name) return [{ frame, to: end }];
  return (plays.parts ?? []).flatMap((part) => {
    const [from, to, at] = [part.from, Math.min(part.to, plays.dur), part.at].map((s) => Math.round(s * fps));
    // A move that begins between two frames is first seen a frame in: what lies on its first frame begins with it.
    const starts = from + (!frame && at === 1 ? 0 : frame - at);
    return part.clip === clip && starts >= from && starts < to ? [{ frame: starts, to }] : [];
  });
}
/** Whether it comes with a part of the clip that plays, and lies on another one. */
export const comesWith = (plays: Pick<Clip, "name">, clip: string | undefined) => !!clip && clip !== plays.name;

/** What comes with a part has a row on the timeline for each of its starts. */
export const rowAt = (id: string, begin: Begin) => `${id}@${begin.frame}`;
/** The id under which what a row stands for is kept. */
export const idOfRow = (row: string, kept: { has(id: string): boolean }) => (kept.has(row) ? row : row.replace(/@\d+$/, ""));
