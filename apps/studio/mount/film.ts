// "Record video" (docs/planning/studio-next.md, VD1): the clip on the bar as an MP4. Here only where it is offered and why it
// is not; its window and the recorder come with the first film (apps/studio/video/film.ts). An agent takes one without the
// window, in a browser of its own (apps/studio/agent/act.ts).
import { hands } from "../arenas/hands";
import { t } from "../lang";
import type { AgentHost } from "../agent/act";
import { canFilm, canHear } from "../video/codec";
import type { FilmHost } from "../video/record";
import { offWhy } from "../ui/button";
import { part } from "../ui/chunks";
import type { Command } from "../ui/commands";
import { lockWhileBusy } from "../ui/progress";
import { computed, every, signal } from "../ui/store";
import { job } from "../ui/tasks";
import type { Cast } from "./cast";
import type { Player, Replay, Shell, Timeline } from "./parts";

const filmChunk = part(() => import("../video/film"));

export function filming(o: Omit<FilmHost, "tl" | "replay"> & {
  replay: Pick<Replay, "film" | "heard" | "heldAt">;
  sh: Pick<Shell, "ws">;
  cast: Pick<Cast, "item">;
  tl: Timeline;
  vfx: Pick<Player, "onRow">;
  /** On the camera's bar (mount/topbar.ts). */
  button: HTMLButtonElement;
  /** The material mode on stage, by name; nothing in Original (../rig.ts). */
  look(): string;
  /** How many parts of the model are put away (../characters/hidden.ts). */
  hidden(): number;
}): { command: Command; film: AgentHost["film"] } {
  // Until the browser has answered it counts as able: the answer is there before anybody can press.
  const able = signal(true);
  void canFilm().then(able.set);
  /** Why no film can be taken of what the stage shows now. */
  const why = () => {
    if (!able()) return t("This browser cannot make an H.264 film. Chrome and Edge can.");
    if (hands.who === "set") return t("Leave control first: your last run can be recorded then");
    if (o.sh.ws.peek() === "arena" || hands.who) return t("A fight cannot be recorded yet, only a clip: choose one in Animation.");
    if (o.vfx.onRow()) return t("An effect's room cannot be recorded yet, only a clip: choose one in Animation.");
    if (!document.getElementById("st-picture")?.checkVisibility()) return t("Only what the stage shows can be recorded: choose a clip in Animation.");
    if (!o.tl.current) return t("Choose a clip in the Animation panel");
    if (o.replay.heldAt !== null) return t("A frame of the move is held: press Go on first.");
    return undefined;
  };
  every(computed(() => true), () => offWhy(o.button, why()), 300);
  lockWhileBusy(o.button);
  const command = job({
    id: "video.open",
    title: t("Record video"),
    group: t("Testing"),
    also: t("film, movie, MP4"),
    enabled: () => !why(),
    why,
    run: async () => (await filmChunk()).openFilm({ ...o, item: () => o.cast.item.name }),
  });
  return {
    command,
    film: {
      why,
      heard: async () => !!o.listen && canHear(),
      take: async (film, task) => (await import("../video/record")).record(o, film, task),
    },
  };
}
