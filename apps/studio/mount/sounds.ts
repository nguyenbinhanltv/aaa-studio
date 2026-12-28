// The sounds laid on the clips of the project's characters (apps/studio/sfx/placed.ts): what plays them (player.ts) and the
// project's sound library are asked for once the project has one on the item that stands there.
import { t } from "../lang";
import type { AudioCapability } from "../../../packages/project-api/audio";
import { beginsAt } from "../project/laid";
import { onlyLook } from "../project/shared";
import { idOfRow } from "../project/starts";
import { placedSounds as store } from "../sfx/placed";
import type { SoundHost, SoundPlayer } from "../sfx/player";
import { soundStart, soundStep } from "../sfx/steps";
import { toast } from "../toast";
import type { Bar, BarHost } from "../ui/bars";
import { part, ways, why, withOwn } from "../ui/chunks";
import { commands } from "../ui/commands";
import { history } from "../ui/history";
import type { playback } from "./playback";

const NONE: readonly Bar[] = [];
const playerChunk = part(() => import("../sfx/player"));

export function placedSounds({ playback: plays, ...more }: Pick<SoundHost, "item" | "clip" | "on"> & { playback: Pick<ReturnType<typeof playback>, "now" | "rate" | "says">; audio: AudioCapability; own(cleanup: () => void): void }) {
  const o = { ...more, toast, now: () => plays.now(), rate: () => plays.rate(), clipSays: plays.says };
  let player: SoundPlayer | null = null,
    coming: Promise<void> | null = null,
    changed = true,
    item = "";
  o.own(store.on(() => (changed = true)));
  const load = () =>
    (coming ??= withOwn(playerChunk(), o.audio.sounds()).then(
      ([m, library]) => {
        player = m.soundPlayer(o, library);
        o.own(player.dispose);
      },
      (e) => {
        coming = null;
        o.toast(t("The sounds placed here could not be loaded: {why}", { why: why(e) }), { error: true, action: ways(e, () => (changed = true)) });
      },
    ));
  /** They on the timeline of the clip they are on (apps/studio/ui/bars.ts). */
  const rows: BarHost = {
    kind: "sound",
    list: () => player?.rows() ?? NONE,
    has: (row) => store.all().has(idOfRow(row, store.all())),
    move(id, frame) {
      const p = store.all().get(id);
      if (p) soundStep(id, { ...p, ...beginsAt(p.item, frame) }, { label: t("When the sound plays"), mergeKey: soundStart(id) });
    },
    settled: () => history.seal(),
    open: (row) => void commands.run("time.soundOpen", idOfRow(row, store.all())),
    remove(id) {
      const p = store.all().get(id);
      if (p) soundStep(id, null, { label: t("{label} taken off the clip", { label: player!.labelOf(p.sound) }) });
    },
    locked: () => onlyLook() ?? "",
    say: toast,
  };
  return {
    rows,
    tick() {
      if (player) return player.tick();
      if (coming || (!changed && item === o.item())) return;
      item = o.item();
      changed = false;
      if ([...store.all().values()].some((p) => p.item === item)) void load();
    },
    /** For a film, the tests and programs: a promise that settles once those on the clips of the item can sound. */
    async settled() {
      // Two frames, so that the item and the clip just chosen are known.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await coming;
      await player?.settled();
      return [...store.all()].map(([id, p]) => ({ id, ...p }));
    },
  };
}
export type PlacedSounds = ReturnType<typeof placedSounds>;
