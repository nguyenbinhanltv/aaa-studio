// Gameplay ticks for the studio timeline: where the next move may start (cancel) and how long each hit freezes
// the fight (hit-stop). Rin's come from her kit (src/rin04/kit.ts, frames at 60 fps, the clips' own rate);
// Xiao's from her clip meta, through the studio host (src/main.ts). Plan: STUDIO_PLAN.md, loop 5.
import { KIT } from "../rin04/kit";
import type { Clip } from "./timeline";

const RIN_FPS = 60;

/** Rin's clips with the kit's cancel frame and per-hit stop added; other items' clips as they are. */
export function withGameplay(item: string, clips: Clip[]): Clip[] {
  if (item !== "rin") return clips;
  const moves = Object.values(KIT);
  return clips.map((c) => {
    const k = moves.find((m) => m.clip === c.name);
    if (!k) return c;
    const hits = c.hits?.length ? c.hits : (k.at ?? []).map((f) => f / RIN_FPS);
    return {
      ...c,
      cancel: k.next !== undefined ? Math.min(c.dur, k.next / RIN_FPS) : c.cancel,
      stops: hits.map((at, i) => [at, k.stops?.[i] ?? k.stop] as [number, number]).filter(([, s]) => s > 0),
    };
  });
}
