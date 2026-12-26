// Kiểm thử in the shell (Studio v2 A5, apps/studio/qa.ts): what its frame runs, checks and bundles take of the Studio;
// taken out of apps/studio/studio.ts (U4.2).
import type { PracticeCapability } from "../../../packages/project-api/practice";
import type { studioPerf } from "../perf";
import type { ShellHost } from "../project/host";
import { studioQa } from "../qa";
import type { StudioState } from "../state";
import type { Now } from "../subject";
import type { Cast } from "./cast";
import type { Moves } from "./moves";
import type { Camera, Player, Replay, Shell, Skill, Timeline } from "./parts";

export function stageChecks(o: {
  sh: Pick<Shell, "tabs">;
  host: ShellHost;
  cast: Pick<Cast, "item">;
  cam: Pick<Camera, "seen" | "cut">;
  tl: Pick<Timeline, "clip" | "fps" | "pick" | "reset">;
  vfx: Pick<Player, "canvas">;
  skill: Pick<Skill, "current" | "open">;
  moves: Pick<Moves, "once" | "last" | "of" | "fresh">;
  replay: Replay;
  perf: ReturnType<typeof studioPerf>;
  practice: PracticeCapability | undefined;
  /** The project put the target dummy out itself. */
  dummy: { placed(): void };
  now(): Now;
  read(): StudioState;
  restore(s: Partial<StudioState>): Promise<unknown>;
  giveBack(): void;
  /** The fight loaded, when the item's moves run on it. */
  fight(): Promise<void>;
  /** The move head, where Hit-stop and Rung go. */
  beside: HTMLElement;
}) {
  const { sh, host, cast, cam, tl, vfx, skill, moves, replay, perf, dummy } = o;
  return studioQa({
    host,
    perf,
    replay,
    canvas: () => vfx.canvas() ?? host.canvas,
    item: () => cast.item.id,
    now: o.now,
    fps: () => (tl.clip === o.now().name ? tl.fps : 30),
    snapshot: o.read,
    restore: o.restore,
    start: () => {
      moves.once();
      if (moves.last && moves.of().includes(moves.last)) moves.fresh(moves.last);
      else if (tl.clip) tl.pick(tl.clip);
    },
    attack: () => void o.fight().then(() => {
      moves.once();
      // The project's own probe move (practice.probe): its stance, its target, its attack.
      const probe = o.practice?.probe?.();
      if (probe?.target) dummy.placed();
      tl.reset();
      cam.cut();
    }),
    eye: () => cam.seen.eye.toArray(),
    giveBack: o.giveBack,
    stops: (clip) => host.clips().find((c) => c.name === clip)?.stops ?? [],
    pane: sh.tabs.inspector.pane("checks"),
    beside: o.beside,
    // Studio v2 A4: the bundle carries the Kỹ năng tab's preset of now and puts it back on.
    presets: () => [skill.current()],
    loadPresets: (p) => void skill.open(JSON.stringify(p[0])),
  });
}
