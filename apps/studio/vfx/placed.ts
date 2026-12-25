// The effects placed on the project's characters (docs/planning/agent-access.md, AX5): which effect, on which item, from
// which frame of which clip, where on the body and how large. Kept in this browser as the user goes and saved with the
// project ("vfx.placed", apps/studio/project/parts.ts), as the changed effects are (tweaks.ts); an agent places them by the
// same rules (apps/api/changes.ts). What shows them on the stage is scene.ts, loaded once there is one to show.
import { frameIn, laid, text, within, type Laid } from "../project/laid";
import type { AnchorKind } from "./place";

export interface Placement extends Laid {
  effect: string;
  /** Left out: on every clip of the item, and where no clip plays; it has no frame then. */
  clip?: string;
  /** Left out: the best place the item has for it (place.ts bestAnchor). */
  anchor?: AnchorKind;
  /** The bone, for "socket" and for what is thrown. */
  bone?: string;
  /** Metres. */
  offset: [number, number, number];
  scale: number;
}
/** How many play on one clip, and how many a project holds. */
export const PER_CLIP = 6,
  PER_PROJECT = 200;
export const SCALE = { min: 0.1, max: 3 },
  /** The farthest from its place, in metres. */
  REACH = 100;
const KINDS: readonly string[] = ["clip", "pos", "tip", "hilt", "socket"] satisfies AnchorKind[];

function clean(p: Record<string, unknown>): Placement | null {
  const effect = text(p.effect, 120),
    item = text(p.item, 200),
    clip = text(p.clip, 200),
    bone = text(p.bone, 200),
    offset = p.offset ?? [0, 0, 0],
    scale = p.scale ?? 1;
  if (!effect || !item || !within(scale, SCALE.min, SCALE.max)) return null;
  if (!Array.isArray(offset) || offset.length !== 3 || !offset.every((x) => within(x, -REACH, REACH))) return null;
  return {
    effect,
    item,
    ...(clip && { clip }),
    frame: clip ? frameIn(p.frame) : 0,
    ...(clip && p.rated === true && { rated: true as const }),
    ...(KINDS.includes(String(p.anchor)) && { anchor: p.anchor as AnchorKind }),
    ...(bone && { bone }),
    offset: [...offset] as Placement["offset"],
    scale,
  };
}

export const placed = laid("effectPlacements", clean);
export const placements = placed.all,
  onPlacements = placed.on;

/** Whether one more, `p`, is too many: on a clip it plays on, or for the project. `id`: itself, when it is there already. */
export function tooMany(p: Pick<Placement, "item" | "clip">, id?: string) {
  const all = [...placements()].filter(([k]) => k !== id);
  if (all.length >= PER_PROJECT) return true;
  const here = all.flatMap(([, x]) => (x.item === p.item ? [x.clip] : [])),
    always = here.filter((c) => !c).length,
    on = (clip: string) => here.filter((c) => c === clip).length;
  return always + (p.clip ? on(p.clip) : Math.max(0, ...here.map((c) => (c ? on(c) : 0)))) >= PER_CLIP;
}
