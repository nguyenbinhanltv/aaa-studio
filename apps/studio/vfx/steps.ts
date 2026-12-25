// A change of a placed effect (placed.ts), in the VFX library (library.ts) or on the timeline (apps/studio/mount/placed.ts).
import { laidStep } from "../project/laidstep";
import { placed } from "./placed";

export const placeStep = laidStep(placed);
/** Its start, changed in the library's number box or by a drag on the timeline: one step while it goes on. */
export const startStep = (id: string) => `lib.start:${id}`;
