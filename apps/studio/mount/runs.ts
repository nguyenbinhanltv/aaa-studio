// Runs in fixed steps: the entries of the item (its moves and the player's scrubbable sources) played for the replay
// check, the baselines, the seed and the speed curve, and the pictures compared; taken out of apps/studio/studio.ts (U4.2).
import { studioCompare } from "../compare";
import type { ShellHost } from "../project/host";
import type { StudioState } from "../state";
import type { Now } from "../subject";
import type { Read } from "../ui/store";
import type { Task } from "../ui/tasks";
import { baselineSteps, effectSources, GROUP_NAMES, stepsOf, type SourceInfo } from "../vfx/sources";
import type { Cast } from "./cast";
import type { Moves } from "./moves";
import type { Panes } from "./panes";
import type { Player, Replay, Skill, Timeline } from "./parts";

export function effectRuns(o: {
  host: Pick<ShellHost, "clips">;
  cast: Pick<Cast, "isBoss" | "apart">;
  moves: Moves;
  replay: Replay;
  now(): Now;
  /** Set up after this: the bar, the effect player and the Kỹ năng tab. */
  tl(): Timeline | null;
  vfx(): Player | null;
  skill(): Skill | null;
  /** The fight loaded, when the item's moves run on it. */
  fight(): Promise<void>;
  /** The camera at the subject at once. */
  cut(): void;
}) {
  const { host, cast, moves, replay } = o;
  const { isBoss, apart } = cast;
  // ---- U2.2: the tools key on the source kind (apps/studio/vfx/sources.ts) ---------------------------------------------
  // So sánh, the speed curve, the seed's runs and Phát lại take every entry of the item: its game moves (live) and every
  // pure or resim source the player knows (HIYUKI's takes, the frame-contract sample, an open room's sources).
  /** The source a tool asked to run: its speed curve starts with it wherever it runs (a pick of the user's starts the
   *  curve only in Kỹ năng VFX, so a take played in Hoạt ảnh keeps its own speed). */
  let curveFor: string | null = null;
  const sources = effectSources({
    moves: () => moves.of(),
    sources: () => o.vfx()?.api.sources("all").filter((s) => s.scrub !== "live") ?? [],
    runMove(id) {
      const f = moves.find(id);
      moves.once();
      if (f) moves.fresh(f);
    },
    runSource(id) {
      moves.drop();
      curveFor = id;
      // A take goes through the timeline (its clip from frame 0), an own-clock source starts at frame 0: both at once,
      // unless a room has to close first.
      void o.vfx()?.api.pick(id);
      o.cut();
    },
    // Studio v3 B2: a move needs the fight; a source is warmed and put on the bar once, so a run starts on its first frame.
    ready: (e) => (e.kind === "live" ? o.fight() : o.vfx() && o.vfx()!.api.active()?.id !== e.id ? o.vfx()!.api.pick(e.id) : Promise.resolve()),
    scoutMove: (id) => plan(id),
    heldMove: (id) => (moves.last?.id === id ? replay.heldAt : null),
    stopped() {
      const a = o.vfx()?.api.active(),
        n = o.now();
      return a && a.scrub !== "live" && o.tl()?.stopped && n.t !== undefined ? { id: a.id, t: n.t } : null;
    },
  });
  /** Phát lại: the scrubbable source on the bar, else the move played last (U2.2). */
  function again(): string | null {
    const a = o.vfx()?.api.active();
    if (a && a.scrub !== "live") return a.id;
    return moves.last && moves.of().includes(moves.last) ? moves.last.id : null;
  }
  /** Play one entry twice in fixed steps and compare the pictures `frames` steps in; `t` (the Compare button's task)
   *  counts the two runs and can stop between them. */
  async function check(id: string, frames = 45, t?: Task) {
    moves.once();
    if (!(await sources.ready(id))) return null;
    const one = () => replay.capture(() => sources.run(id), frames);
    const a = await one();
    t?.step();
    if (t?.signal.aborted) return null;
    await new Promise((r) => setTimeout(r, 1500));
    const b = await one();
    t?.step();
    return { id, frames, runs: replay.compare(a.frame, b.frame), still: [a.still, b.still] };
  }
  /** For the tests: one fixed-step run of an entry of the item on stage, its picture `frames` steps in (the 16:9 frame at
   *  320x180, RGBA in base64) and the held frame's own change, so two pages can be compared with replay.ts's measure. */
  async function shot(id: string, frames = 45) {
    const f = moves.find(id);
    if (!f) return null;
    moves.once();
    await o.fight(); // Studio v3 B2
    const { frame, still } = await replay.capture(() => moves.fresh(f), frames);
    let bin = "";
    for (let i = 0; i < frame.data.length; i += 0x8000) bin += String.fromCharCode(...frame.data.subarray(i, i + 0x8000));
    return { width: frame.width, height: frame.height, data: btoa(bin), still };
  }
  /** A move's own steps for a baseline (apps/studio/compare.ts): it is scouted once in fixed steps, to its end; its
   *  clips' hits and marks are steps, and so are steps spaced evenly to the end (4 to 8, one about each half second). */
  async function plan(id: string) {
    const f = moves.find(id);
    if (!f) return [];
    moves.once();
    await o.fight(); // Studio v3 B2
    const book = () => (isBoss() || apart() ? [] : host.clips());
    const marks: number[] = [];
    let clip = "",
      end = 0,
      quiet = 0;
    await replay.scout(
      () => moves.fresh(f),
      (n) => {
        const c = o.now();
        if (c.t !== undefined && c.name !== clip) {
          clip = c.name;
          const at = n - Math.round(c.t * 60),
            info = book().find((x) => x.name === c.name);
          for (const s of [...(info?.hits ?? []), ...(info?.phases ?? []).map((p) => p[0])]) marks.push(at + Math.round(s * 60));
        }
        const over = moves.over();
        quiet = over ? quiet + 1 : 0;
        if (!over) end = n;
        return n < 8 || quiet < 6;
      },
    );
    return baselineSteps(end, marks);
  }
  /** A move played twice in fixed steps, one seed a run, and the pictures `frames` steps in compared. */
  async function seeds(id: string, frames: number, seeds: [number, number]) {
    moves.once();
    // U2.2: a move or any scrubbable source (apps/studio/vfx/sources.ts).
    if (!(await sources.ready(id))) return null;
    const was = replay.seed,
      out: Awaited<ReturnType<typeof replay.capture>>[] = [];
    try {
      for (const n of seeds) {
        replay.seed = n;
        out.push(await replay.capture(() => sources.run(id), frames));
        await new Promise((r) => setTimeout(r, 1500));
      }
    } finally {
      replay.seed = was;
    }
    return { id, frames, seeds, runs: replay.compare(out[0].frame, out[1].frame), still: out.map((o) => o.still) };
  }
  /** A move in fixed steps under the speed curve, held well past its end: the frames the curve took and the count
   *  worked out before (rampSteps), for its `steps` (the source's frames). */
  async function ramp(id: string) {
    // U2.2: a move (its steps from `lasts`) or any scrubbable source (its length in steps).
    const e = sources.find(id);
    const skill = o.skill();
    if (!e || !skill) return null;
    moves.once();
    const steps = e.steps,
      expected = skill.api.rampSteps(skill.api.ramp(), steps);
    await sources.ready(id);
    await replay.holdAt(() => sources.run(id), expected + 20);
    const frames = skill.api.lastFrames();
    replay.release();
    return { id, steps, expected, frames };
  }
  /** So sánh, on the entries of the item (apps/studio/compare.ts). `stage`: the item and its sources, as they change. */
  const compare = (c: { panes: Panes; stage: Read<string>; item(): string; read(): StudioState }) =>
    studioCompare(c.panes.lab("compare"), c.panes.shown("compare"), c.stage, replay, {
      entries: () => sources.entries().map((e) => ({ id: e.id, name: e.name, group: GROUP_NAMES[e.group] })),
      item: c.item,
      now: () => o.vfx()?.api.active()?.id.replace(/^game:[^:]+:/, ""),
      run: (id) => void sources.run(id),
      ready: (id) => sources.ready(id),
      twice: (id, t) => check(id, 45, t),
      plan: (id) => sources.plan(id),
      state: c.read,
      heldAt: (id) => sources.heldAt(id),
    });
  return {
    sources,
    compare,
    again,
    /** Phát lại of a source. */
    replay: (id: string) => sources.run(id),
    check,
    plan,
    shot,
    seeds,
    ramp,
    /** The player started a scrubbable source: its curve runs when a tool asked for it, or in Kỹ năng VFX (`here`). */
    began(s: SourceInfo, here: boolean) {
      if (curveFor === s.id || here) o.skill()?.start(stepsOf(s));
      if (curveFor === s.id) curveFor = null;
    },
  };
}
