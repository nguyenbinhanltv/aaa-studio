// Gameplay ticks for the studio timeline: where the next move may start (cancel) and how long each hit freezes
// the fight (hit-stop). Xiao's come from her clip meta, through the studio host (fight/studio-host.ts). Plan:
// STUDIO_PLAN.md, loop 5; Xiao's R beats, part B2.
import type { Clip } from "./timeline";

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

/** Xiao's R with its beats; other items' clips as they are (30 fps unless a clip says otherwise). */
export function withGameplay(item: string, clips: Clip[]): Clip[] {
  if (item === "qing") return clips.map((c) => (c.name === "Billows_Beneath_Heaven" ? { ...c, phases: heavenPhases(c) } : c));
  return clips;
}
