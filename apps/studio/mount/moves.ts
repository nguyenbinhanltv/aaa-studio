// The moves of the item on stage (its entries of the project's effects capability): playing one, again and again, and what
// each still has to do on the game's clock; taken out of apps/studio/studio.ts (U4.2).
import type { Fx, FxHost } from "../../../packages/project-api/effects";
import type { ShellHost } from "../project/host";
import type { Now } from "../subject";
import type { Cast } from "./cast";
import type { Item, Player, Skill, Timeline } from "./parts";

export type Moves = ReturnType<typeof moveRunner>;

export function moveRunner(o: {
  /** The project's moves by item. */
  moves: Record<string, Fx[]>;
  host: Pick<ShellHost, "items" | "boss" | "stance" | "settle">;
  cast: Pick<Cast, "item" | "isBoss" | "weaponOf" | "apart">;
  dummy: { readonly wanted: boolean; set(on: boolean): void };
  now(): Now;
  /** Set up after the runner: the bar, the effect player and the Kỹ năng tab. */
  tl(): Timeline | null;
  vfx(): Player | null;
  skill(): Skill | null;
  /** The Phòng tập put the item away: a loop waits. */
  room(): boolean;
  /** Leave Xưởng nhân vật, where the stage rests. */
  toStage(): void;
  /** The fight loaded, when the item's moves run on it. */
  fight(): Promise<void>;
  /** Measure until `over()`, under `label` (apps/studio/perf.ts begin). `again`: one more round of a loop. */
  measure(label: string, over: () => boolean, again: boolean): Promise<unknown>;
  /** The rows of the list follow. */
  draw(): void;
  /** The camera at the subject at once. */
  cut(): void;
}) {
  const { host, cast, dummy } = o;
  const { isBoss, weaponOf, apart } = cast;
  const fxOf = (it: Item = cast.item): Fx[] => o.moves[it.id] ?? [];
  let lastFx: Fx | null = null,
    // The entry that plays again and again.
    looped: Fx | null = null;
  // What an entry still has to do, on the game's clock: pausing or slowing it holds these too.
  let queue: { left: number; run: () => void }[] = [],
    ran = 0,
    rest = 0;
  const drop = () => {
    queue = [];
    looped = null;
  };
  /** The move is over: nothing queued, no clip of its own. */
  const over = () => !queue.length && (isBoss() ? !host.boss!.busy() : o.now().t === undefined);
  /** Each frame of the game. */
  function perform(raw: number) {
    if (!raw) return;
    for (const q of queue) q.left -= raw;
    const due = queue.filter((q) => q.left <= 0);
    queue = queue.filter((q) => q.left > 0);
    for (const q of due) q.run();
    if (!looped || looped !== lastFx || o.room()) return;
    // Again once the move is over and a short rest has passed.
    ran += raw;
    rest = over() ? rest + raw : 0;
    if (ran > (looped.lasts ?? 1.6) && rest > 0.6) runFx(looped, true);
  }
  // What an entry may do (packages/project-api/effects.ts FxHost): start one of the item's clips.
  const fxHost: FxHost = {
    play(clip: string) {
      // Through the timeline, so its bar follows the clip: one round, or the move would never be over.
      const keep = looped;
      o.tl()?.pick(clip, true);
      looped = keep;
    },
  };
  function runFx(f: Fx, round = false): Promise<unknown> {
    // Studio v3 F1: the stage rests in Xưởng nhân vật, so a move asked for there (R, the palette) never ended and its
    // measure ran into the 15 s cap: back to the stage in Nhân vật first, as choosing an item does.
    o.toStage();
    // Studio v3 B2: on a page without the fight, it loads first (behind the cover) and the move plays then.
    if (!apart() && !host.items.fight) return o.fight().then(() => (host.items.fight ? runFx(f, round) : undefined));
    if (o.vfx()?.api.room()) void o.vfx()!.api.close();
    const again = looped === f;
    drop();
    if (again) looped = f;
    lastFx = f;
    o.skill()?.start(Math.round((f.lasts ?? 1.6) * 60)); // Studio v2 A4: the speed curve runs over the move's source frames
    ran = rest = 0;
    // Every entry starts from the same stance, whatever was played before it.
    if (!isBoss() && !weaponOf()) {
      host.stance();
      host.settle();
      dummy.set(dummy.wanted || !!f.target);
    }
    // The move plays on its own: no clip held or looped over it.
    o.tl()?.reset();
    for (const [at, run] of f.steps)
      if (at) queue.push({ left: at, run: () => run(fxHost) });
      else run(fxHost);
    // The drawer's live source after the strike started: the timeline's play() of the strike's clip drops the active source.
    o.vfx()?.ran(f);
    document.documentElement.dataset.studioFx = f.id;
    o.draw();
    // Measured until the move is over: nothing queued, no clip of its own.
    return o.measure(`${cast.item.name} · ${f.name}`, over, round);
  }
  /** A run for the replay check and the baselines: the camera cuts to its framing, so no run inherits the last one's. */
  function fresh(f: Fx) {
    void runFx(f);
    o.cut();
  }
  return {
    /** The moves of an item (the one on stage). */
    of: fxOf,
    find: (id: unknown) => fxOf().find((f) => f.id === id),
    /** The move played last on this item. */
    get last() {
      return lastFx;
    },
    get looped() {
      return looped;
    },
    run: runFx,
    fresh,
    over,
    frame: perform,
    /** Nothing plays again and again from here (what plays goes on). */
    once() {
      looped = null;
    },
    /** `f` is the move that plays again and again; run() starts it. */
    loop(f: Fx) {
      looped = f;
      o.draw();
    },
    /** A clip picked on the bar ends the move playing again and again. */
    unloop() {
      if (!looped) return;
      looped = null;
      o.draw();
    },
    /** What was still to come goes with the item it belonged to. */
    drop,
    /** Another item: no move of it played yet. */
    forget() {
      lastFx = null;
    },
    /** The loop a Phòng tập run goes back to (null: none). */
    resume(id: string | null) {
      const f = id ? fxOf().find((x) => x.id === id) : undefined;
      drop();
      if (f) {
        looped = lastFx = f;
        // Put away in the Phòng tập, it goes on once the item is back.
        if (o.room()) o.draw();
        else runFx(f);
      } else o.draw();
    },
  };
}
