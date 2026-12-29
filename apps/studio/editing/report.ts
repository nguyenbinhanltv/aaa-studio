// A bounded motion report for permitted items. No file names, project rights, reference images or key data.
import type { Motion } from "../../../packages/animation/clip";
import { revisionOf } from "../../../packages/animation/identity";
import type { Residual } from "../../../packages/animation/pins";
import { FPS } from "../../../packages/animation/text";
import type { Clip } from "../../../packages/project-api/scene";
import { entryOf, isOwn, motionsOf } from "../motions/given";
import { lastSaved } from "../project/session";
import { activeProject } from "../project/storage";
import { FIGURE_ITEM } from "../workspaces";
import { suggestions } from "./beats";
import type { Input, Stand } from "./pose";

export function allowedSource(item: string, id: string) {
  if (item !== FIGURE_ITEM) {
    if (!item.startsWith("model:")) return false;
    const scope = lastSaved()?.modelRights?.[item.slice(6)]?.scope;
    if (scope !== "local-test" && scope !== "redistributable") return false;
  }
  const row = motionsOf(item).find((m) => m.id === id);
  return !!row && !row.set && !row.moveset && !!(entryOf(id) || (isOwn(id) && row.entry));
}

export const versionOf = (item: string, input: Input) =>
  revisionOf(JSON.stringify([activeProject(), item, input.rig, input.source.clip, input.source.hash, input.fps]));

export function facts(input: Input, motion: Motion, clip: Pick<Clip, "swings" | "blade">, residuals: Residual[] = []) {
  const worst = residuals.filter((r) => r.weight >= 0.999).sort((a, b) => b.mm - a.mm)[0];
  const contacts = (["left", "right"] as const).flatMap((side) => motion.stands[side].slice(0, 4)
    .map(([first, last]) => ({ side, first, last })));
  return { fps: FPS, frames: motion.frames.length, loop: motion.loop, contacts,
    maxError: worst ? { bone: worst.bone, frame: worst.frame, mm: +worst.mm.toFixed(3), degrees: worst.degrees } : null,
    cues: suggestions(input.body, motion, clip).slice(0, 6),
    hits: motion.hits?.slice(0, 8) ?? [], export: "Humanoid VRMA and local edit JSON. GLB needs a compatible source model." };
}

export function reviewSource(who: Stand, item: string, clip: Clip) {
  if (!allowedSource(item, clip.name)) return;
  const input = who.editInput(clip.name);
  if (!input || input.motion.frames.length > 3601) return;
  return { project: activeProject(), item, clip: clip.name, revision: versionOf(item, input),
    rig: "humanoid", ...facts(input, input.motion, clip) };
}
