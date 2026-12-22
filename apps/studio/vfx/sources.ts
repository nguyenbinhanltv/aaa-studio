// U2.2: the VFX tools key on the source kind, not on the item kind (research D-X3, Kỹ năng L1, So sánh L1, Hồ sơ L3).
// An effect source scrubs one of three ways (packages/project-api/effects.ts Scrub): pure (the picture is a function of
// the frame: HIYUKI's takes, the frame-contract sample, most room sources), resim (going back resets and steps forward)
// or live (the fight holds the clock: the game's own moves). So sánh, the Kỹ năng tab's speed curve and seed and step 20
// of Hồ sơ ask this module what a source is and how to play it again from its first frame, instead of branching on
// `apart()`, `avatarOn()` or `fxOf()`; a tool a kind cannot take says why in one place (`refusal`).
//
// Later, a project's effects capability (round 5's `effects` in packages/project-api) supplies the sources: the host's
// `moves()` and `sources()` read what the project declares (its moves, takes and rooms) and nothing here changes.
import { t } from "../lang";
import type { EffectSource, Scrub } from "./source";

export type SourceKind = Scrub;
/** The tools that play a source again by themselves. */
export type SourceTool = "compare" | "curve" | "seed" | "perf" | "goto";

const EVERY: readonly SourceKind[] = ["pure", "resim", "live"];
/** Which kinds each tool takes: So sánh, the curve and the seed take every kind; step 20 plays a source frame by frame,
 *  which a live move cannot; "Về khung N" is how a live move is held, the others scrub on the bar. */
const TAKES: Record<SourceTool, readonly SourceKind[]> = {
  compare: EVERY,
  curve: EVERY,
  seed: EVERY,
  perf: ["pure", "resim"],
  goto: ["live"],
};
const WHY: Partial<Record<SourceTool, string>> = {
  perf: t("This source runs in the fight: measure it with Measure all in the Performance panel."),
  goto: t("This source scrubs: drag the time bar to the frame you want."),
};

/** Why `tool` cannot take a source of `kind` (null: it can). */
export function refusal(tool: SourceTool, kind: SourceKind | null | undefined): string | null {
  if (!kind) return t("No effect source is chosen.");
  return TAKES[tool].includes(kind) ? null : (WHY[tool] ?? t("This source does not work here."));
}

/** Fixed steps a second (apps/studio/replay.ts STEP). */
export const STEPS = 60;
/** A source's length in fixed 1/60 s steps. */
export const stepsOf = (s: { frames: number; fps: number }) => Math.max(1, Math.round((s.frames / s.fps) * STEPS));

/** What the player says of a source (player.ts describe()). */
export type SourceInfo = Pick<EffectSource, "id" | "name" | "scrub" | "fps" | "frames" | "markers">;

export type SourceGroup = "move" | "clip" | "test";
export const GROUP_NAMES: Record<SourceGroup, string> = { move: t("Fight move"), clip: t("Clip with effects"), test: t("Test source") };

export interface SourceEntry {
  /** A game move keeps its entry's id ("parry"): So sánh's baselines are keyed by it. Every other source, its own id. */
  id: string;
  name: string;
  kind: SourceKind;
  /** move: a game move; clip: a take on its clip's time (clip:…); test: the frame-contract sample, a room's source. */
  group: SourceGroup;
  /** Its length in fixed steps (a live move: the entry's own guess, `lasts`). */
  steps: number;
  /** Its hits and marks, in steps from its first frame. */
  marks: number[];
}

export function entryOf(s: SourceInfo): SourceEntry {
  return {
    id: s.id,
    name: s.name,
    kind: s.scrub,
    group: s.id.startsWith("clip:") ? "clip" : "test",
    steps: stepsOf(s),
    marks: s.markers.map((m) => Math.round((m.frame / s.fps) * STEPS)),
  };
}

/** The steps a baseline keeps for a run that lasts `end` steps: its marks (one per 4 steps at most), then 4 to 8 steps
 *  spaced evenly to the end (one about each half second), at most 14 in all. */
export function baselineSteps(end: number, marks: readonly number[]): number[] {
  end = Math.max(end, 15);
  const steps: number[] = [],
    near = (s: number) => steps.some((x) => Math.abs(x - s) < 4);
  for (const m of [...marks].sort((a, b) => a - b)) if (m >= 1 && m <= end && !near(m)) steps.push(m);
  const even = Math.min(8, Math.max(4, Math.ceil(end / 30)));
  for (let k = 1; k <= even; k++) {
    const s = Math.round((end * k) / even);
    if (!near(s)) steps.push(s);
  }
  return steps.sort((a, b) => a - b).slice(0, 14);
}

export interface SourceHost {
  /** The item's game moves (live). */
  moves(): readonly { id: string; name: string; lasts?: number }[];
  /** Every other source the player knows: the item's takes, the frame-contract sample, an open room's sources. */
  sources(): readonly SourceInfo[];
  /** Play a game move from the stance every move starts from, the camera cut to its framing. */
  runMove(id: string): void;
  /** Play a source from its first frame, the camera cut to its framing. */
  runSource(id: string): void;
  /** Before a run: the fight loaded (a move), the source warmed and on the bar (a source). */
  ready(entry: SourceEntry): Promise<unknown>;
  /** A move scouted once in fixed steps: the steps a baseline keeps (apps/studio/mount/runs.ts plan). */
  scoutMove(id: string): Promise<number[]>;
  /** The step a move is held at by "Về khung N", or null. */
  heldMove(id: string): number | null;
  /** The scrubbable source on the bar and the seconds it stands at while the bar is stopped; null while it plays. */
  stopped(): { id: string; t: number } | null;
}

export function effectSources(host: SourceHost) {
  const entries = (): SourceEntry[] => [
    ...host.moves().map((m): SourceEntry => ({ id: m.id, name: m.name, kind: "live", group: "move", steps: Math.round((m.lasts ?? 1.6) * STEPS), marks: [] })),
    ...host.sources().filter((s) => s.scrub !== "live").map(entryOf),
  ];
  const find = (id: string) => entries().find((e) => e.id === id) ?? null;
  return {
    entries,
    find,
    /** Play `id` from its first frame; false when the item has no such entry. */
    run(id: string) {
      const e = find(id);
      if (!e) return false;
      if (e.kind === "live") host.runMove(id);
      else host.runSource(id);
      return true;
    },
    async ready(id: string) {
      const e = find(id);
      if (e) await host.ready(e);
      return !!e;
    },
    /** The steps a baseline of `id` keeps: a move is scouted, a scrubbable source has its length and marks already. */
    async plan(id: string): Promise<number[]> {
      const e = find(id);
      if (!e) return [];
      return e.kind === "live" ? host.scoutMove(id) : baselineSteps(e.steps, e.marks);
    },
    /** The step `id` stands at now: a move held by "Về khung N", a scrubbable source on the stopped bar; else null. */
    heldAt(id: string): number | null {
      const e = find(id);
      if (!e) return null;
      if (e.kind === "live") return host.heldMove(id);
      const s = host.stopped();
      return s && s.id === id ? Math.round(s.t * STEPS) : null;
    },
  };
}
