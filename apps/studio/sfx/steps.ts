// A change of a sound on a clip (placed.ts), in the SFX library (onclip.ts) or on the timeline (apps/studio/mount/sounds.ts).
import { laidStep } from "../project/laidstep";
import { placedSounds } from "./placed";

export const soundStep = laidStep(placedSounds);
/** Its start, changed in the library's number box or by a drag on the timeline: one step while it goes on. */
export const soundStart = (id: string) => `sfx.start:${id}`;
