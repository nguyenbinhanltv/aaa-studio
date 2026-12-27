// Clips read frame by frame by seeking, without the user seeing any of it: the measures of the feet (motion.ts), the check
// of the arms (faultcheck.ts) and the kept versions of a clip (versions/). The frames are read in stretches of SLICE ms, and
// after each the character stands again where the user has it, so the picture never shows another clip and no effect of one
// is ever drawn; nor is any of it heard: a rig plays a sound whenever its clip moves on by a frame.
import type { SubjectKind } from "./subject";
import { fpsOf, type Clip } from "./timeline";
import type { Task } from "./ui/tasks";

/** Who plays the clips: the item itself, or what plays one in front of it. */
export type Player = Pick<SubjectKind, "now" | "play" | "seek" | "inPlace" | "settle" | "keep">;
export interface PosedHost {
  /** The item on stage, by its id. */
  item(): string;
  /** Who plays the item's clips, behind the bar. */
  subject(): Player | null;
  /** "In place" is on: the character is held on the spot. It is read with its travel, whatever the user looks at. */
  still(): boolean;
  /** The bar stands still, and the project is silent, until what this gives back is called; then it goes on if it ran and
   *  nobody moved it. */
  hold(): () => void;
}

/** ms of reading between two pictures. */
const SLICE = 40;
export const framesOf = (c: Clip) => Math.round((c.dur - 1e-3) * fpsOf(c)) + 1;
/** The second its frame `f` stands at: the last one a hair before the end, where a loop would begin again. */
export const timeOf = (c: Clip, f: number) => Math.min(f / fpsOf(c), c.dur - 1e-3);

/** Where the character stands now; what this gives back puts it there again. */
export function standing(host: PosedHost, subject: Player) {
  const { name, t } = subject.now(),
    loose = subject.keep?.();
  return () => {
    subject.inPlace(host.still());
    if (name) {
      subject.play(name);
      if (t !== undefined) subject.seek(t);
    } else subject.settle();
    loose?.();
  };
}

/** The character on each frame of each of `clips` in turn, for `see` to read; `task` is asked for at the first pause. False
 *  when it was stopped or another item came on stage. */
export async function eachPose(host: PosedHost, clips: readonly Clip[], task: () => Task, see: (c: Clip, frame: number) => void, read?: (c: Clip) => void): Promise<boolean> {
  const item = host.item(),
    subject = host.subject()!,
    goOn = host.hold();
  let back: (() => void) | undefined = standing(host, subject),
    until = performance.now() + SLICE;
  try {
    for (const c of clips) {
      const frames = framesOf(c);
      let posed = false;
      for (let f = 0; f < frames; f++) {
        if (performance.now() >= until) {
          back?.();
          back = undefined;
          const { signal } = task();
          await new Promise((r) => requestAnimationFrame(r));
          if (signal.aborted || host.item() !== item) return false;
          back = standing(host, subject);
          posed = false;
          until = performance.now() + SLICE;
        }
        if (!posed) subject.inPlace(false), subject.play(c.name);
        // It is none for this body, as turns out now: there is nothing to see of it.
        if (c.written && subject.now().name !== c.name) break;
        posed = true;
        subject.seek(timeOf(c, f));
        see(c, f);
      }
      if (posed) read?.(c);
    }
  } finally {
    back?.();
    goOn();
  }
  return true;
}
