// The effects placed on the project's characters (docs/planning/agent-access.md, AX5): which effect, on which item, from
// which frame of which clip, where on the body and how large. Kept in this browser as the user goes and saved with the
// project ("vfx.placed", apps/studio/project/parts.ts), as the changed effects are (tweaks.ts); an agent places them by the
// same rules (apps/api/changes.ts). What shows them on the stage is scene.ts, loaded once there is one to show.
import { onKept, projectKey, tellKept } from "../project/storage";
import type { AnchorKind } from "./place";

export interface Placement {
  effect: string;
  /** The item on the stage, "hiyuki" or "model:<id>". */
  item: string;
  /** Left out: on every clip of the item, and where no clip plays. */
  clip?: string;
  /** The frame of the clip it begins at, at the clip's own rate; 0 without a clip. */
  frame: number;
  /** On a clip of a saved model: the frame is counted at the rate of its file. One that was placed before the Studio read
   *  that rate has no such mark, and is counted at 30 (startOf). */
  rated?: true;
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

const KEY = () => projectKey("effectPlacements");
/** Those on a model that is only on this page, opened from a file: they go with it. */
const passing = new Map<string, Placement>();
const isPassing = (item: string) => item.startsWith("local:");

const text = (v: unknown, most: number) => (typeof v === "string" && v && v.length <= most ? v : undefined);
const within = (v: unknown, min: number, max: number): v is number => typeof v === "number" && v >= min && v <= max;
/** Only what this build knows, inside its range: the project's document may come from another. */
function clean(v: unknown): Placement | null {
  if (!v || typeof v !== "object") return null;
  const p = v as Record<string, unknown>,
    effect = text(p.effect, 120),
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
    frame: clip && within(p.frame, 0, 1e6) ? Math.round(p.frame) : 0,
    ...(clip && p.rated === true && { rated: true as const }),
    ...(KINDS.includes(String(p.anchor)) && { anchor: p.anchor as AnchorKind }),
    ...(bone && { bone }),
    offset: [...offset] as Placement["offset"],
    scale,
  };
}

/** The frame it begins at, for a clip with `fps` frames a second. */
export const startOf = (p: Placement, fps: number) => (p.rated || !p.item.startsWith("model:") ? p.frame : Math.round((p.frame * fps) / 30));
/** What is written down for one that begins at `frame` of a clip, counted at the clip's own rate. */
export const beginsAt = (item: string, frame: number): Pick<Placement, "frame" | "rated"> => ({ frame, rated: frame && item.startsWith("model:") ? true : undefined });

/** What is kept, as text: read again only when it differs. Entries this build cannot read stay as they came. */
let read = { text: "", raw: {} as Record<string, unknown>, all: new Map<string, Placement>() };
function kept() {
  const now = localStorage.getItem(KEY()) ?? "";
  if (now !== read.text) {
    let v: unknown = null;
    try {
      v = JSON.parse(now || "{}");
    } catch {
      // Unreadable: nothing is placed.
    }
    const raw = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
    read = { text: now, raw, all: new Map(Object.entries(raw).flatMap(([id, x]) => ((p) => (p ? [[id, p] as const] : []))(clean(x)))) };
  }
  return read;
}

/** Every effect placed in the project, by id, in the order they were placed. */
export const placements = (): ReadonlyMap<string, Placement> => (passing.size ? new Map([...kept().all, ...passing]) : kept().all);
export const newId = () => crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, "0");

/** Keep `next` under the id, or take it out (null). Whoever shows them hears of it. */
export function keepPlacement(id: string, next: Placement | null) {
  const mine = next && clean(next);
  passing.delete(id);
  if (mine && isPassing(mine.item)) passing.set(id, mine);
  else {
    const raw = { ...kept().raw };
    if (mine) raw[id] = mine;
    else delete raw[id];
    if (Object.keys(raw).length) localStorage.setItem(KEY(), JSON.stringify(raw));
    else localStorage.removeItem(KEY());
  }
  tellKept("effectPlacements");
}
/** Called after each change of them, here or by a project that was opened or saved elsewhere. */
export const onPlacements = (fn: () => void) => onKept((name) => name === "effectPlacements" && fn());

/** Whether one more, `p`, is too many: on a clip it plays on, or for the project. `id`: itself, when it is there already. */
export function tooMany(p: Pick<Placement, "item" | "clip">, id?: string) {
  const all = [...placements()].filter(([k]) => k !== id);
  if (all.length >= PER_PROJECT) return true;
  const here = all.flatMap(([, x]) => (x.item === p.item ? [x.clip] : [])),
    always = here.filter((c) => !c).length,
    on = (clip: string) => here.filter((c) => c === clip).length;
  return always + (p.clip ? on(p.clip) : Math.max(0, ...here.map((c) => (c ? on(c) : 0)))) >= PER_CLIP;
}
