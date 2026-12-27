// The stage is not drawn while something else lies over all of it: the page of a library, or an open effect room, which
// draws with a renderer of its own. Under a library what stands there goes on, its clip and its clock; a room holds them
// still, drawn or not. The renderer keeps the two facts (packages/renderer/covered.ts); whoever needs a drawn frame
// meanwhile says so there.
import { coverPicture, pictureRests } from "../../../packages/renderer/covered";
import type { studioPerf } from "../perf";
import { signal, type Read } from "../ui/store";
import type { Cast } from "./cast";
import type { Player, Shell, Stage } from "./parts";

/** So many frames are drawn with nothing new on the stage before it rests: a stage and what stands on it build their shader
 *  programs by being drawn, and none is to be left for the moment the user comes back. */
const STEADY = 30;

export function stageCover(o: {
  sh: Pick<Shell, "mainNow">;
  vfx(): Player | null;
  wizard?(): boolean;
  stage: Pick<Stage, "key" | "book">;
  cast: Pick<Cast, "item" | "own" | "missing">;
  perf(): Pick<ReturnType<typeof studioPerf>, "device" | "gap">;
}) {
  const { sh, stage, cast } = o,
    rests = signal(false);
  let begun = false,
    left = STEADY,
    item = "",
    key = "",
    programs = -1,
    awake = 0;
  /** Whether it stands there as it will be looked at: everything loaded, and drawn long enough. */
  function steady() {
    const now = o.perf().device?.gl.info.programs?.length ?? 0,
      who = cast.own();
    if (cast.item.id !== item || stage.key !== key || now !== programs || (who && !who.ready && !cast.missing())) {
      item = cast.item.id;
      key = stage.key;
      programs = now;
      left = STEADY;
    }
    return begun && stage.book.warmed && left <= 0;
  }
  return {
    /** The stage is not drawn, and no room is in its place: there is no frame rate to tell. */
    rests: rests as Read<boolean>,
    /** The first item is on the stage and the address is applied. */
    begin: () => void (begun = true),
    /** Once a frame, before the stage is drawn. */
    tick() {
      const room = !!o.vfx()?.canvas();
      // Asked in every frame, also with nothing over it: what is new is noticed when it comes.
      const still = steady();
      const over = still && (room || sh.mainNow.peek() !== null || !!o.wizard?.());
      coverPicture(over);
      if (pictureRests()) {
        awake = 0;
        o.perf().gap();
      } else {
        awake++;
        left--;
      }
      // The two frames of a picture do not change the words.
      rests.set(over && !room && awake < STEADY);
    },
  };
}
