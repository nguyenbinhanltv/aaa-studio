// The window for agents (docs/planning/agent-access.md, AX6): its switch, off until the user presses it, and what an agent's
// calls take of the Studio (apps/studio/agent/act.ts). The line and the calls are loaded with the first press.
import type { AgentHost, Call } from "../agent/act";
import { closeToAgents, openToAgents } from "../agent/state";
import type { Hands } from "../arenas/hands";
import { PARTS, partView, type Part } from "../closeup";
import { t } from "../lang";
import type { studioMotion } from "../motion";
import type { studioPerf } from "../perf";
import { timeOf } from "../posed";
import { toast } from "../toast";
import { RELOAD, gone, part, why } from "../ui/chunks";
import { busy } from "../ui/tasks";
import type { Versions } from "../versions/panel";
import type { Cast } from "./cast";
import type { Moves } from "./moves";
import type { Camera, Shell, Timeline } from "./parts";
import type { PlacedEffects } from "./placed";

const lineChunk = part(() => import("../agent/line"));

/** The server that hands the calls over is this computer's own (tools/vite-studio-window.ts). */
const HERE = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

export function agentWindow(o: {
  project: string;
  sh: Pick<Shell, "lead" | "stage" | "ws">;
  /** The clips on its list; what plays, to stand still for a picture. */
  tl: Pick<Timeline, "list" | "at" | "hold" | "stopped" | "reset" | "current">;
  cast: Pick<Cast, "item" | "find" | "own">;
  cam: Pick<Camera, "seen" | "part" | "keep" | "lend" | "lent" | "closeTo" | "around" | "stand" | "degrees" | "spot" | "spin" | "flatten" | "bent">;
  /** The arms and the feet of the item, by the names of its bones; and it stands as it does without a clip. */
  figure: Parameters<typeof partView>[1] & { settle(): void; borrowed(): boolean };
  versions: Pick<Versions, "shown">;
  look: AgentHost["look"];
  hidden: AgentHost["hidden"];
  giveBack(): void;
  /** The camera's bar shows where it is. */
  sync(): void;
  note: AgentHost["note"];
  moves: Pick<Moves, "of">;
  placed: Pick<PlacedEffects, "api"> | null;
  perf: Pick<ReturnType<typeof studioPerf>, "live" | "memory">;
  motion: Pick<ReturnType<typeof studioMotion>, "faults">;
  state: Pick<AgentHost, "snapshot" | "restore" | "link">;
  /** A copy of the next frame drawn. */
  frame: AgentHost["frame"];
  film: AgentHost["film"];
  dark: AgentHost["dark"];
  /** The Character workshop's character stands on the stage, or somebody of the Training room, by name. */
  workshop(): boolean;
  instead(): string;
  /** Nothing of the project sounds. */
  hush(on: boolean): void;
  /** The user is writing a note; the user plays, in the fight or with a moveset. */
  writing(): boolean;
  playing(): Hands;
}) {
  const { cam } = o,
    see = (id: Part) => partView(id, o.figure);
  /** The moment is still the one the camera was lent at. */
  let holds = () => true;
  const camera: AgentHost["camera"] = {
    keep() {
      const back = cam.keep();
      return () => (back(), o.sync());
    },
    lend(here, close) {
      let resume: (() => void) | undefined;
      const back = cam.lend(() => {
        try {
          resume?.();
        } finally {
          o.tl.hold(false);
          if (here) o.sync();
        }
      }, here);
      // A room has a clock of its own, and stopped the clip's.
      const s = o.state.snapshot(),
        at = s.room ? () => "" : () => JSON.stringify([o.tl.at(), o.tl.stopped]);
      o.tl.hold(true);
      try {
        // A close-up names a whole frame. Aim and draw at that frame, even mid-swing.
        if (close && s.run && !s.room && s.t !== undefined && !o.figure.borrowed()) {
          const clip = o.tl.current, who = o.cast.own();
          if (clip && clip.name === s.clip && who && "pictureAt" in who)
            resume = who.pictureAt(clip.name, timeOf(clip, Math.round(s.t * (clip.fps ?? s.fps ?? 30))));
        }
        const held = at();
        holds = () => at() === held;
        return back;
      } catch (e) {
        back();
        throw e;
      }
    },
    get lent() {
      return cam.lent && holds();
    },
    rest: () => ((cam.spin = false), o.sync()),
    part(id) {
      const at = see(id);
      if (!at) return false;
      // The feet from where the whole body is seen, a little from above.
      if (at.round === undefined) cam.around(0.35, at, 0.12);
      else cam.closeTo(at);
      o.sync();
      return true;
    },
    round(degrees, about) {
      const at = about === undefined ? undefined : about === "portrait" ? "head" : see(about);
      if (at !== null) cam.around((degrees * Math.PI) / 180, at);
      return at !== null;
    },
    get degrees() {
      return cam.degrees;
    },
    get spot() {
      return cam.spot;
    },
    stand: (spot) => (cam.stand(spot), o.sync()),
    flatten: cam.flatten,
    bent: cam.bent,
    get flat() {
      return cam.seen.times > 1;
    },
  };
  const host: AgentHost = {
    ...o.state,
    project: o.project,
    clips: o.tl.list,
    frame: o.frame,
    film: o.film,
    dark: o.dark,
    rest: () => (o.figure.settle(), o.tl.reset()),
    item: () => ({ id: o.cast.item.id, name: o.cast.item.name }),
    nameOf: (id) => o.cast.find(id)?.name,
    workshop: () => o.workshop() || o.sh.ws.peek() === "charakuru",
    instead: o.instead,
    moves: () => o.moves.of().map(({ id, name }) => ({ id, name })),
    placed: () => o.placed?.api.placed() ?? [],
    without: (id) => o.placed?.api.without(id) ?? (() => {}),
    settled: async () => void (await o.placed?.api.settled()),
    eye: () => o.cam.seen.eye.toArray(),
    view: () => ({ ...o.cam.seen, part: o.cam.part }),
    second() {
      const { ghost, view, bare } = o.versions.shown;
      return ghost && view !== "off" ? { as: view, bare } : undefined;
    },
    stage: () => o.sh.stage(true),
    cost: () => ({ ...o.perf.live(), gpuBytes: o.perf.memory().gpuBytes }),
    faults: o.motion.faults.check,
    async review(clip) {
      const { reviewSource } = await import("../editing/report");
      const who = o.cast.own();
      if (who && "editInput" in who) return reviewSource(who, o.cast.item.id, clip);
    },
    async judged(clip) {
      const who = o.cast.own();
      return who && "judged" in who ? who.judged(clip) : [];
    },
    camera,
    parts: () => PARTS.map((p) => p.id).filter(see),
    look: o.look,
    hidden: o.hidden,
    giveBack: o.giveBack,
    note: o.note,
    engaged() {
      if (o.writing()) return "The user is writing a note in this window. Leave it alone and ask them when they are done.";
      const plays = o.playing();
      if (plays) return `The user is playing ${plays === "room" ? "the fight" : "a moveset"} in this window. Leave it alone and ask them when they are done.`;
      // The user's or an agent's: either plays clips and moves the camera, frame by frame.
      const job = busy.peek();
      return job ? `"${job.label}" is running in this window and has the stage until it is done. Only the window's state answers meanwhile: it says under "running" how far the job is. Try again then, or take a picture with "hidden" now.` : undefined;
    },
  };
  let opening = false;
  return {
    commands: [
      ...(HERE
        ? [
            {
              id: "agent.window",
              title: t("Let an agent use this window"),
              group: t("Agents"),
              async run(on: unknown = !openToAgents.peek()) {
                if (on === openToAgents.peek() || opening) return openToAgents.peek();
                if (!on) return void closeToAgents();
                opening = true;
                try {
                  const { openLine } = await lineChunk();
                  await openLine({ host, hush: o.hush, lead: o.sh.lead });
                } catch (e) {
                  toast(why(e), { error: true, action: gone(e) ? RELOAD : undefined });
                } finally {
                  opening = false;
                }
                return openToAgents.peek();
              },
            },
          ]
        : []),
      {
        id: "agent.stop",
        title: t("Stop the agent and close this window to agents"),
        group: t("Agents"),
        enabled: () => openToAgents(),
        why: () => t("this window is not open to agents"),
        run: () => closeToAgents("stopped"),
      },
    ],
    /** window.__studio.agent: the same calls in a browser of the agent's own (tools/studio/look.mjs). */
    call: async (call: Call) => (await import("../agent/act")).act(host, call),
  };
}
