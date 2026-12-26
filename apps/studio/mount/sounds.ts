// The sounds laid on the clips of the project's characters (apps/studio/sfx/placed.ts): what plays them (player.ts) and the
// project's sound library are asked for once the project has one on the item that stands there.
import { t } from "../lang";
import type { AudioCapability } from "../../../packages/project-api/audio";
import { beginsAt } from "../project/laid";
import { onlyLook } from "../project/shared";
import { placedSounds as store } from "../sfx/placed";
import type { SoundHost, SoundPlayer } from "../sfx/player";
import { soundStart, soundStep } from "../sfx/steps";
import type { Bar, BarHost } from "../ui/bars";
import { part, ways, why, withOwn } from "../ui/chunks";
import { commands } from "../ui/commands";
import { history } from "../ui/history";

const NONE: readonly Bar[] = [];
const playerChunk = part(() => import("../sfx/player"));

export function placedSounds(o: SoundHost & { audio: AudioCapability; own(cleanup: () => void): void }) {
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
    has: (id) => store.all().has(id),
    move(id, frame) {
      const p = store.all().get(id);
      if (p) soundStep(id, { ...p, ...beginsAt(p.item, frame) }, { label: t("When the sound plays"), mergeKey: soundStart(id) });
    },
    settled: () => history.seal(),
    open: (id) => void commands.run("time.soundOpen", id),
    remove(id) {
      const p = store.all().get(id);
      if (p) soundStep(id, null, { label: t("{label} taken off the clip", { label: player!.labelOf(p.sound) }) });
    },
    locked: () => onlyLook() ?? "",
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
