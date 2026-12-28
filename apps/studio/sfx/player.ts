// The placed sounds (placed.ts) while their clip plays, through the project's mixer, so its mute and its volumes hold. A
// sound is told to begin ahead of its frame, on the mixer's own clock: begun when the frame is there it would come late by as
// much as the picture does. Holding, seeking and another clip silence it; at half speed it begins when its frame does and
// sounds as it always does. When the clip begins again what sounds rings out, and stops where its own frame comes again. One
// on a cut sounds in a chain too, each time the cut comes (apps/studio/project/starts.ts).
import type { AudioVoiceHandle, SoundLibrary } from "../../../packages/project-api/audio";
import { t } from "../lang";
import { startOf } from "../project/laid";
import { beginsOn, comesWith, rowAt } from "../project/starts";
import type { Now } from "../subject";
import type { Actions } from "../toast";
import { fpsOf, type Clip } from "../timeline";
import { liesOn, type Bar } from "../ui/bars";
import { placedSounds, type SoundPlacement } from "./placed";
import { takeOf } from "./takes";

/** So far ahead a sound is told to begin, and so late it still may (seconds). */
const AHEAD = 0.045,
  LATE = 0.075;

export interface SoundHost {
  /** The item on the stage, what plays there, how fast (0: held), the clip on the bar, and what one of the item's is called. */
  item(): string;
  now(): Now;
  rate(): number;
  clip(): Clip | null;
  clipSays(name: string): string;
  /** The stage shows the clip, and time goes by itself there. */
  on(): boolean;
  toast(text: string, o?: { error?: boolean; action?: Actions }): void;
}

/** One start of a sound on the clip that plays: as its row on the timeline has it, and the second it begins at. */
interface Start {
  row: string;
  frame: number;
  at: number;
  p: SoundPlacement;
  /** It comes with a part of the clip. */
  comes: boolean;
}

export function soundPlayer(o: SoundHost, library: SoundLibrary) {
  const { output } = library,
    byId = new Map(library.catalogue().map((s) => [s.id, s]));
  const buffers = new Map<string, AudioBuffer>(),
    failed = new Set<string>(),
    coming = new Set<string>();
  const keyOf = (p: SoundPlacement) => `${p.sound}#${p.variant ?? 0}`;
  /** What was told to begin, by its row; `start` on the mixer's clock. */
  const voices = new Map<string, { handle: AudioVoiceHandle; start: number }>(),
    /** Those told since the clip began or went on. */
    told = new Set<string>();
  let item = "",
    clip = "",
    /** The clip on the bar when they were looked up. */
    bar: Clip | null = null,
    /** Those on the clip that plays, by row. */
    here: Start[] = [],
    rows: Bar[] | null = null,
    going = false,
    speed = 1,
    /** The second of the clip at the last frame; null before its first. */
    last: number | null = null,
    /** Those before this second were not passed since it went on. */
    since = -Infinity;

  /** Take back what has not begun. */
  function recall() {
    for (const [id, v] of voices)
      if (v.start > output.context().currentTime) {
        v.handle.stop(0);
        voices.delete(id);
        told.delete(id);
      }
  }
  function silence() {
    for (const v of voices.values()) v.handle.stop(0.015);
    voices.clear();
    told.clear();
  }
  async function load(p: SoundPlacement) {
    const key = keyOf(p),
      s = byId.get(p.sound);
    if (!s || buffers.has(key) || failed.has(key) || coming.has(key)) return;
    coming.add(key);
    try {
      buffers.set(key, await takeOf(library, s, p.variant));
      rows = null;
    } catch (e) {
      failed.add(key);
      o.toast(t("{label} is on a clip, but it could not be loaded: {why}", { label: s.label, why: e instanceof Error ? e.message : String(e) }));
    }
    coming.delete(key);
  }
  function look() {
    const its = [...placedSounds.all()].filter(([, p]) => p.item === item),
      fps = fpsOf(bar),
      plays = bar?.name === clip ? bar : { name: clip, dur: Infinity };
    here = its.flatMap(([id, p]) => {
      const comes = comesWith(plays, p.clip);
      return beginsOn(plays, p.clip, startOf(p, fps), fps).map((b): Start => ({ row: comes ? rowAt(id, b) : id, frame: b.frame, at: b.frame / fps, p, comes }));
    });
    rows = null;
    for (const [row, v] of voices) if (!here.some((s) => s.row === row)) v.handle.stop(0.03), voices.delete(row);
    // Those on its other clips too: one on the first frame of a clip is there when the clip begins.
    for (const p of [...here.map((s) => s.p), ...its.map(([, p]) => p)]) void load(p);
  }
  const forget = placedSounds.on(() => {
    failed.clear();
    look();
  });

  return {
    /** Each frame, once the clip has moved. */
    tick() {
      const { name, t: at } = o.now(),
        rate = o.rate(),
        on = o.item(),
        its = o.clip();
      // A clip that has run out is the last one still: what it began rings out.
      if (on !== item || (name && name !== clip)) {
        silence();
        [item, clip, bar, last, going] = [on, name, its, null, false];
        look();
      } else if (its !== bar) (bar = its), look();
      if (!here.length) return;
      if (!o.on() || !(rate > 0)) {
        if (going || voices.size) silence();
        going = false;
        if (name && at !== undefined) last = at;
        return;
      }
      if (!name || at === undefined) return recall();
      if (last === null || at < last - 1e-3) {
        // Its beginning, or its beginning again.
        recall();
        told.clear();
        since = -Infinity;
      } else if (!going) {
        told.clear();
        since = last - 0.5 / fpsOf(bar);
      } else if (rate !== speed) recall();
      [going, speed, last] = [true, rate, at];
      if (output.isMuted) return;
      const clock = output.context().currentTime;
      for (const { row, at: when, p } of here) {
        const ahead = (when - at) / rate,
          s = byId.get(p.sound),
          buffer = buffers.get(keyOf(p));
        if (told.has(row) || when < since || ahead > AHEAD || ahead < -LATE || !s || !buffer) continue;
        told.add(row);
        voices.get(row)?.handle.stop(0.015);
        const start = clock + Math.max(0, ahead);
        voices.set(row, { handle: output.play(buffer, (s.gain ?? 1) * p.level, { at: start, sound: s }), start });
      }
    },
    /** Those on the clip that plays, as rows of the timeline: a new list when one of them is another. */
    rows(): readonly Bar[] {
      return (rows ??= here.map(({ row: id, frame, p, comes }) => ({
        id,
        label: byId.get(p.sound)?.label ?? p.sound,
        frame,
        frames: Math.max(1, Math.round((buffers.get(keyOf(p))?.duration ?? 0) * fpsOf(bar))),
        fixed: comes ? liesOn(o.clipSays(p.clip)) : "",
        ...(comes && { comes }),
      })));
    },
    labelOf: (sound: string) => byId.get(sound)?.label ?? sound,
    /** Once the sounds on the clips of the item are there, or could not be made. */
    async settled() {
      while (coming.size) await new Promise((r) => setTimeout(r, 20));
    },
    dispose() {
      forget();
      silence();
    },
  };
}
export type SoundPlayer = ReturnType<typeof soundPlayer>;
