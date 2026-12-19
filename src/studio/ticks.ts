// Gameplay ticks for the studio timeline: where the next move may start (cancel) and how long each hit freezes
// the fight (hit-stop). Rin's come from her kit (src/rin04/kit.ts, frames at 60 fps, the clips' own rate);
// Xiao's from her clip meta, through the studio host (src/main.ts). Plan: STUDIO_PLAN.md, loop 5; Xiao's R beats, part B2.
import { KIT } from "../rin04/kit";
import type { Clip } from "./timeline";

const RIN_FPS = 60;

/** Xiao's R in four beats, read off the clip's effect cues (plan B2): the seal, the swords laid out, the dive, the impact. */
function heavenPhases(c: Clip): Clip["phases"] {
  const cues = c.cues ?? [];
  const first = (kind: string) => cues.find(([, k]) => k === kind)?.[0];
  const slashes = cues.filter(([, k]) => k === "slash").map(([t]) => t);
  const beats: [number | undefined, string][] = [
    [first("rune"), "Ra tay"],
    [first("volley"), "Dàn kiếm"],
    // The dive is the last slash, the heavy one, before the impact.
    [slashes.at(-1), "Lao xuống"],
    [first("impact"), "Va chạm"],
  ];
  return beats.filter((b): b is [number, string] => b[0] !== undefined);
}

/** Rin's clips at their own 60 fps (Studio v2 L5), with the kit's cancel frame and per-hit stop added; Xiao's R with its
 *  beats; other items' clips as they are (30 fps unless a clip says otherwise). */
export function withGameplay(item: string, clips: Clip[]): Clip[] {
  if (item === "qing") return clips.map((c) => (c.name === "Billows_Beneath_Heaven" ? { ...c, phases: heavenPhases(c) } : c));
  if (item !== "rin") return clips;
  const moves = Object.values(KIT);
  return clips.map((c) => {
    const k = moves.find((m) => m.clip === c.name);
    if (!k) return { ...c, fps: RIN_FPS };
    const hits = c.hits?.length ? c.hits : (k.at ?? []).map((f) => f / RIN_FPS);
    return {
      ...c,
      fps: RIN_FPS,
      cancel: k.next !== undefined ? Math.min(c.dur, k.next / RIN_FPS) : c.cancel,
      stops: hits.map((at, i) => [at, k.stops?.[i] ?? k.stop] as [number, number]).filter(([, s]) => s > 0),
    };
  });
}
