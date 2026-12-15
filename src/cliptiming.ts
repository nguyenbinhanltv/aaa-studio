// When each clip's last hit lands and the windows in which its blade cuts, read once from the clip
// events (actors.ts clipInfo). Moved out of src/main.ts on 2026-12-16 (cleanup stage 7) so the split
// modules share one copy.
import { clipInfo, type Pose } from "./actors";
import { live as rinLive } from "./rinblend";

// Per clip: when the last hit lands (skills may cancel after it) and the
// windows in which the blade is cutting (the trail ribbon follows them).
export const lastHit: Partial<Record<Pose, number>> = {};
export const swings: Partial<Record<Pose, [number, number][]>> = {};
for (const [name, info] of Object.entries(clipInfo)) {
  const windows: [number, number][] = [];
  let open = -1;
  for (const e of info.events) {
    if (e.name === "hit") lastHit[name as Pose] = e.t;
    if (e.name === "swing") open = e.t;
    if (e.name === "swingEnd" && open >= 0) {
      windows.push([open, e.t]);
      open = -1;
    }
  }
  swings[name as Pose] = windows;
}
// rin C2: a buffered next stage of a light chain leaves the current stage at its
// last swingEnd, not at the clip's cancel point; anything else waits for cancel.
const CHAIN_STAGE = /^(Katana_)?Combo_\d$|^Sov_Combo_\d$/;
/** Set by main.ts around a buffered press (flush): the chain leaves early only then. */
export const chainLeave = { viaBuffer: false };
export function leave(s: Pose) {
  const cancel = clipInfo[s].cancel ?? 1,
    w = swings[s];
  return rinLive && chainLeave.viaBuffer && CHAIN_STAGE.test(s) && w && w.length
    ? Math.min(cancel, w[w.length - 1][1])
    : cancel;
}
