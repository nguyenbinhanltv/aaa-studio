// The sounds of the project's library laid on frames of its characters' clips (docs/planning/studio-next.md, TL3): which
// sound and take, on which clip of which item, from which frame and how loud. Kept in this browser as the user goes and
// saved with the project ("sfx.placed", apps/studio/project/parts.ts), as the placed effects are. What sounds them is
// player.ts, loaded once the project has one on the item on the stage.
import { frameIn, laid, text, within, type Laid } from "../project/laid";

export interface SoundPlacement extends Laid {
  /** The sound's id in the project's library. */
  sound: string;
  /** Its take, from 0; left out: the first. */
  variant?: number;
  clip: string;
  /** 1: as loud as the library plays it. */
  level: number;
}
/** How many lie on one clip, and how many a project holds. */
export const PER_CLIP = 24,
  PER_PROJECT = 400;
export const LOUDEST = 2;

function clean(p: Record<string, unknown>): SoundPlacement | null {
  const sound = text(p.sound, 200),
    item = text(p.item, 200),
    clip = text(p.clip, 200),
    level = p.level ?? 1;
  if (!sound || !item || !clip || !within(level, 0, LOUDEST)) return null;
  return {
    sound,
    ...(within(p.variant, 1, 99) && Number.isInteger(p.variant) && { variant: p.variant }),
    item,
    clip,
    frame: frameIn(p.frame),
    ...(p.rated === true && { rated: true as const }),
    level,
  };
}
export const placedSounds = laid("soundPlacements", clean);

/** Whether one more on the clip is too many, for it or for the project. */
export function tooMany(p: Pick<SoundPlacement, "item" | "clip">) {
  const all = [...placedSounds.all().values()];
  return all.length >= PER_PROJECT || all.filter((x) => x.item === p.item && x.clip === p.clip).length >= PER_CLIP;
}
