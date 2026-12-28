// The shell's own commands; taken out of apps/studio/studio.ts (U4.2). mount() adds them beside those of the other parts,
// in the order Ctrl+K lists them.
import { closeToAgents } from "../agent/state";
import { t } from "../lang";
import { langNow } from "../lang/setting";
import type { studioGuide } from "../guide";
import type { studioNotes } from "../notes";
import { SIDES, type Shot } from "../stagekit/shots";
import { part } from "../ui/chunks";
import { commands, release, type Command } from "../ui/commands";
import { downloadCommand } from "../project/model-file";
import { saveCommand } from "../project/save";
import { onlyLook, shared } from "../project/shared";
import { numberDrafts } from "../ui/field";
import { WORKSPACES, workspaceOf, type WorkspaceId } from "../workspaces";
import type { Moves } from "./moves";
import type { Camera, Shell, Timeline } from "./parts";
import type { targets } from "./targets";
import { undoCommands } from "./undo";

const projectChunk = part(() => import("../project/panel"));

/** Empties the search box that has the focus, as if by hand: its list shows every row again. */
function clearSearch() {
  const box = document.activeElement;
  if (!(box instanceof HTMLInputElement) || box.type !== "search" || !box.value) return false;
  box.value = "";
  box.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}

/** Sound, undo and redo, the guide, Esc and R. */
export function pageCommands(o: {
  sh: Pick<Shell, "closeFloating" | "ws">;
  guide: ReturnType<typeof studioGuide>;
  notes(): Pick<ReturnType<typeof studioNotes>, "writing" | "close">;
  /** Esc empties the tree's search first. */
  tree: { clear(): boolean };
  moves: Pick<Moves, "last" | "of" | "run">;
  tl: Pick<Timeline, "clearFind" | "clip" | "pick">;
  /** The Phòng tập's keys, before R; `undraft`: Esc gives a number half typed back first, there too (true when it did). */
  room(undraft: () => boolean): Command[];
}): Command[] {
  const { sh, guide, tree, moves, tl } = o;
  const undraft = numberDrafts();
  return [
    { id: "audio.mute", title: t("Mute or unmute"), group: t("Sound"), keys: ["M"], scope: ["global", "captured"], dialog: true, enabled: () => !!document.getElementById("mute"), why: () => t("the project has no sound"), run: () => document.getElementById("mute")?.click() },
    ...undoCommands,
    { id: "guide.toggle", title: t("Open or close the guide"), group: t("Help"), keys: ["?", "H"], dialog: true, enabled: () => !o.notes().writing, run: () => guide.toggle() },
    // The docs site (apps/docs) stands beside a hosted Studio; the Vite servers send its address there (vite.config.ts).
    { id: "docs.open", title: t("Open the documentation"), group: t("Help"), dialog: true, run: () => void open(langNow() === "vi" ? "/docs/vi" : "/docs", "_blank", "noopener") },
    {
      id: "ui.escape",
      title: t("Close the open guide, note or floating layer"),
      group: t("Navigation"),
      keys: ["Escape"],
      scope: ["global", "text"],
      dialog: true,
      run() {
        // A number half typed goes back to the one before; what is open waits for the next Esc.
        if (undraft()) return;
        if (o.notes().writing) o.notes().close();
        else if (guide.shown) guide.close();
        // The words of a search go first; the next Esc leaves the box.
        else if (tree.clear() || tl.clearFind() || clearSearch()) return;
        // Studio v2 L4: Esc closes floating layers only ("Cảnh", "Âm thanh", the browser where it floats); panels stay.
        else if (sh.closeFloating()) return;
        // Between two calls of an agent too: while the window is open to it, Esc on the bare stage closes the window to it.
        else if (closeToAgents("stopped")) return;
        // Nothing floating: the focus goes back to the stage. Already there, an effect tried on it gives way to the grid of
        // Thư viện VFX (mount/library.ts says when), in Hoạt ảnh a motion that is only tried to the clip before, and in Thư viện
        // động tác to the grid of motions. In Xưởng nhân vật an image open large is the stage: it gives way to all the images.
        else {
          const at = document.activeElement as HTMLElement | null;
          // The buttons of a trial are of the stage: Esc gives the motion back from there too.
          if (at && at !== document.body && at.tagName !== "CANVAS" && at.dataset.hook !== "avatar-art" && !at.closest('[data-ui="trying"]')) release(at);
          else {
            release();
            const ws = sh.ws.peek();
            void commands.run(ws === "charakuru" ? "avatar.imageBack" : ws === "animation" ? "clip.back" : ws === "motions" ? "motions.grid" : "lib.grid", "Escape");
          }
        }
      },
    },
    ...o.room(undraft),
    {
      id: "play.replay",
      title: t("Replay the chosen clip or move"),
      group: t("Playback"),
      keys: ["R"],
      run() {
        if (tl.clip) tl.pick(tl.clip);
        else if (moves.last && moves.of().includes(moves.last)) moves.run(moves.last);
      },
    },
  ];
}

/** The camera, Dự án, workspaces, panels and regions. */
export function shellCommands(o: {
  sh: Pick<Shell, "ws" | "seen" | "open" | "bare" | "labels" | "focusRegion">;
  access: { has(id: WorkspaceId): boolean; why(id: WorkspaceId): string | undefined };
  cam: Pick<Camera, "setShot" | "side" | "all" | "spin" | "flat" | "bent">;
  /** The camera's buttons follow. */
  sync(): void;
  opens: ReturnType<typeof targets>;
  setWorkspace(id: WorkspaceId): void;
}): Command[] {
  const { sh, access, cam, sync, setWorkspace } = o;
  const { need, isShown, openPanel, showTarget, hideTarget } = o.opens;
  // The keys of an exact side lie as on a number pad; they work where the camera's other keys do (mount/staging.ts).
  const onPicture = { group: t("Camera"), scope: "viewport", enabled: () => !!document.getElementById("st-picture")?.checkVisibility(), why: () => t("the stage does not show here") } as const;
  return [
    { id: "camera.shot", title: t("Camera angle"), group: t("Camera"), run: (s) => (cam.setShot(s as Shot), sync()) },
    ...SIDES.map((s): Command => ({ id: "camera.from." + s.id, title: s.title, keys: [s.key], ...onPicture, run: () => (cam.side(s.id), sync()) })),
    { id: "camera.all", title: t("Show all of it, from the side you look from"), keys: ["0"], ...onPicture, run: () => (cam.all(), sync()) },
    // On, it can be put off at any time.
    {
      id: "camera.flat",
      title: t("Without perspective, or with it again"),
      keys: ["9"],
      ...onPicture,
      enabled: () => onPicture.enabled() && (cam.flat || !cam.bent()),
      why: () => (onPicture.enabled() && cam.bent()) || onPicture.why(),
      tells: () => (onPicture.enabled() ? t("The picture keeps its perspective: {why}", { why: cam.bent() }) : undefined),
      run: () => ((cam.flat = !cam.flat), sync()),
    },
    { id: "camera.spin", title: t("Turn round by itself"), group: t("Camera"), run: () => ((cam.spin = !cam.spin), sync()) },
    // Its title says what is done there: Ctrl+K finds a command by these words ("save project" found nothing).
    { id: "project.edit", title: t("Open the project and its assets: save, close, add or import models"), group: t("Navigation"), enabled: () => !onlyLook(), why: onlyLook, run: async (...[at]: unknown[]) => (await projectChunk()).openProject(true, at === "agents" ? at : undefined) },
    { id: "project.saves", title: t("Go back to an earlier save of the project"), group: t("Navigation"), enabled: () => !shared(), why: () => t("only the owner of the project sees its earlier saves"), run: async () => (await projectChunk()).openProject(true, "saves") },
    saveCommand,
    downloadCommand,
    // The browser asks about unsaved work itself.
    { id: "page.reload", title: t("Reload the page"), group: t("Navigation"), run: () => location.reload() },
    { id: "ui.show", title: t("Open"), group: t("Navigation"), run: (id) => showTarget(need(id)) },
    {
      id: "ui.toggle",
      title: t("Open, or close when open"),
      group: t("Navigation"),
      run(id) {
        const at = need(id);
        if (isShown(at)) hideTarget(at);
        else showTarget(at);
      },
    },
    // Studio v2 L4: workspaces (Alt+1 .. Alt+8), the panels, and F6 between the regions.
    {
      id: "ws.show",
      title: t("Open a workspace by id"),
      group: t("Navigation"),
      run(id) {
        const w = workspaceOf(id);
        if (!w) throw new Error("no such workspace: " + id);
        setWorkspace(w);
      },
    },
    ...WORKSPACES.map((w, i): Command => ({ id: "ws." + w.id, title: "Workspace " + w.label, also: t("Open"), group: t("Navigation"), keys: [`Alt+${i + 1}`], scope: ["global", "text"], enabled: () => access.has(w.id), why: () => access.why(w.id), run: () => setWorkspace(w.id) })),
    { id: "panel.toggle", title: t("Show or hide the Browser, Inspector or Tools panel"), group: t("Navigation"), run: (id) => (id === "browser" || id === "inspector" || id === "dock") && (sh.seen(id).peek() ? sh.open(id, false) : openPanel(id)) },
    { id: "panels.toggle", title: t("Hide or show every panel"), group: t("Navigation"), keys: ["Ctrl+\\"], scope: ["global", "text"], run: () => sh.bare() },
    { id: "rail.labels", title: t("Show or hide the words in the sidebar"), group: t("Navigation"), run: () => sh.labels() },
    { id: "region.next", title: t("Go to the next region"), group: t("Navigation"), keys: ["F6"], scope: ["global", "text"], run: () => sh.focusRegion(1) },
    { id: "region.prev", title: t("Go to the previous region"), group: t("Navigation"), keys: ["Shift+F6"], scope: ["global", "text"], run: () => sh.focusRegion(-1) },
    // U4.8: the three names the data-only editor had for these; to be removed in the round after 26.
    { id: "editor.workshop", old: true, title: "", group: "", run: () => setWorkspace(sh.ws.peek() === "charakuru" ? "character" : "charakuru") },
    { id: "stage.mode", old: true, title: "", group: "", run: () => commands.run("arena.ground") },
    { id: "stage.frame", old: true, title: "", group: "", run: () => commands.run("camera.shot", "full") },
  ];
}
