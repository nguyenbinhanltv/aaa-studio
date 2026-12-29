// Xưởng nhân vật in the Studio, taken out of apps/studio/studio.ts (U4.2).
// Round A3: the Xưởng nhân vật workspace (id `charakuru`, apps/studio/avatar/). Its regions are the shell's (the
// browser part `charakuru`, the inspector's Bước and Thông tin VRM, the dock's Tiến trình) and its 3D is a spot of the
// shared stage drawn by this renderer: entering the workspace puts the item away, rests the stage and frames the
// spot; leaving it brings the item back (choose).
import { PROJECT_ITEM } from "../characters/project";
import type { avatarWorkshop } from "../avatar/workspace";
import type { ReviewFrame } from "../avatar/steps/proportion";
import type { avatarStage } from "../avatar/stage";
import { httpAvatarApi } from "../avatar/api";
import { mockAvatarApi } from "../avatar/mock";
import { reserveWorkshop } from "../avatar/menu";
import { startCards } from "../avatar/start";
import { defaultThreeView } from "../avatar/steps/proportion-data";
import { COLORS } from "../avatar/steps/marks";
import { restJoints } from "../avatar/steps/state";
import { t } from "../lang";
import { failure, part } from "../ui/chunks";
import { button } from "../ui/button";
import { activeProject } from "../project/storage";
import type { ShellHost } from "../project/host";
import type { Shot } from "../stagekit/shots";
import { toast } from "../toast";
import { h } from "../ui/dom";
import { computed } from "../ui/store";
import type { WorkspaceId } from "../workspaces";
import type { Cast } from "./cast";
import { onWorkspace } from "./router";
import type { Camera, Item, Shell } from "./parts";

const arrive = part(() => import("../avatar/workspace"));

/** The project and its stands share this choice. Only the test page uses a simulated agent. */
export function workshopData() {
  if (new URLSearchParams(location.search).get("avatars") === "mock") return mockAvatarApi();
  return { api: httpAvatarApi(activeProject()), agent: null };
}

export function workshopWorkspace(o: {
  sh: Pick<Shell, "ws" | "tabs" | "viewport" | "title">;
  host: Pick<ShellHost, "rate" | "lights">;
  cast: Pick<Cast, "item" | "show" | "made" | "find">;
  spot: ReturnType<typeof avatarStage>;
  /** The project's routes, or the mock and its simulated agent. */
  data: ReturnType<typeof workshopData>;
  /** clean(): the floor under what stands; cut(): the camera there at once; rest(): no move goes on. */
  stage: { clean(): void; cut(): void; rest(): void };
  cam: Pick<Camera, "shot" | "setShot" | "release" | "all" | "close" | "state" | "restore">;
  /** The camera's buttons follow. */
  sync(): void;
  choose(it: Item): void;
  setWorkspace(id: WorkspaceId): void;
  /** The picture of the next drawn frame (apps/studio/qa.ts). */
  picture(): Promise<HTMLCanvasElement>;
}) {
  const { sh, host, cast, cam } = o;
  const { name: titleName, sub: titleSub } = sh.title;
  const shown = computed(() => sh.ws() === "charakuru");
  let prior: ReturnType<Camera["state"]> | null = null;
  function frameReview(frame: ReviewFrame) {
    if (frame) {
      prior ??= cam.state();
      cam.all();
      if (frame !== "body") cam.close(frame);
    } else {
      if (!prior) return;
      cam.restore(prior);
      prior = null;
    }
    o.sync();
    o.stage.cut();
  }
  /** Biểu cảm opens on the head and shoulders, where the faces are; the angle from before comes back with the next step,
   *  unless another one was chosen there: an exact side of the head shows the whole figure then. */
  let before: Shot | null = null;
  function onStep(p: string | null) {
    if (p !== "proportion") frameReview(null);
    const faces = p === "expressions";
    if (faces === (before !== null)) return;
    if (faces) {
      before = cam.shot;
      cam.setShot("portrait");
    } else {
      if (cam.shot === "portrait") cam.setShot(before!);
      else cam.release();
      before = null;
    }
    o.sync();
  }
  // Its part of the browser.
  const avatarSection = h("section", { class: "sh-panel av-browser", data: { pane: "workshop" } });
  const slots = {
    frame: h("section", { class: "av-frame", "aria-label": t("The step's frame"), hidden: true, data: { ui: "avatar-frame" } }),
    stepTools: h("div", { class: "av-tools-slot", data: { slot: "step-tools" } }),
  };
  type Workshop = ReturnType<typeof avatarWorkshop>;
  let active: Workshop | undefined, loading: Promise<Workshop | undefined> | undefined;
  // The empty-project card and the inspection slots exist before the first workspace switch.
  const start = startCards();
  sh.viewport.append(slots.frame, start);
  const config: Parameters<typeof avatarWorkshop>[0] = {
    start, slots,
    api: o.data.api,
    async openVersion(id, hash, destination, askToSwitch) {
      const key = PROJECT_ITEM + id;
      const stillHere = (): boolean => shown.peek() && active?.chosenId() === id;
      if (!await cast.made.refresh()) return false;
      const entry = cast.made.character(key);
      const match = entry?.versions.find(v => v.hash === hash);
      const item = cast.find(key);
      if (!entry || !match || !item || !stillHere()) return false;
      if (entry.current !== match.version) {
        if (!await askToSwitch(match.version) || !stillHere()) return true;
        if (!await cast.made.pick(key, match.version)) return false;
      }
      if (!stillHere() || cast.made.character(key)?.current !== match.version) return false;
      o.setWorkspace(destination);
      o.choose(item);
      return true;
    },
    browser: avatarSection,
    panes: { step: sh.tabs.inspector.pane("step"), info: sh.tabs.inspector.pane("vrm"), progress: sh.tabs.dock.pane("progress") },
    viewport: sh.viewport,
    shown,
    stage: o.spot,
    toast,
    title(name, sub) {
      // The workshop says it at every poll: write only a change.
      if (titleName.textContent !== name) titleName.textContent = name;
      if (titleSub.textContent !== sub) titleSub.textContent = sub;
    },
    // Round A7: the picture of the view a free request carries (the next drawn frame, apps/studio/qa.ts).
    picture: o.picture,
    // A fast capture after choosing a side must see the requested angle, even during the orbit easing.
    reviewPicture: () => { o.stage.cut(); return o.picture(); },
    onStep, frameReview,
  };

  // Keep the command ids and keys from startup. The first visit attaches their implementations
  // once. Switching away during a download neither selects a character nor steals the camera back.
  const release = reserveWorkshop();
  const status = h("p", { class: "p-3 text-sm text-dim", role: "status" }, t("Loading…"));
  async function mount() {
    avatarSection.replaceChildren(status);
    const loaded = await arrive().catch((error) => {
      const retry = button({ size: "sm", variant: "outline", onClick: () => void openTools() }, t("Try again"));
      avatarSection.replaceChildren(...failure(error, retry));
    });
    if (!loaded) return;
    release();
    return active = loaded.avatarWorkshop(config);
  }
  function openTools() {
    return active ? Promise.resolve(active) : (loading ??= mount().finally(() => { loading = undefined; }));
  }
  // Register before the Studio-wide model drop guard, even when the tool chunk arrives later.
  // Consume browser file drops immediately. A delayed drop must never edit a different selection.
  const holdsFile = (e: DragEvent) => shown.peek() && !e.defaultPrevented && !!e.dataTransfer?.types.includes("Files");
  document.addEventListener("dragover", (e) => holdsFile(e) && e.preventDefault());
  document.addEventListener("drop", (e) => {
    if (!holdsFile(e)) return;
    e.preventDefault();
    const files = [...e.dataTransfer!.files];
    // Beside an open dialog the page is off.
    if (!files.length || !(e.target instanceof Element) || !e.target.closest("#studio")) return;
    if (active) active.take(files, e.target);
    else toast(t("Wait for the workshop to open, then drop the file again."));
  });

  // The public inspection hooks can be read from another workspace, including at startup.
  // Their idle values describe an empty stage and never start a poll or fetch a character.
  const avatarApi: Omit<Workshop, "take"> & {
    agent: typeof o.data.agent;
    show(): void;
    hide(): void;
    open(id: string): Promise<boolean>;
  } = {
    get shown() { return shown.peek(); },
    api: o.data.api,
    wizard: {
      gate: (kind) => active?.wizard.gate(kind),
      prepare: async (id, kind, input) => active ? active.wizard.prepare(id, kind, input) : input,
      covered: () => active?.wizard.covered() ?? false,
      comparing: () => active?.wizard.comparing() ?? null,
      pendingVersion: () => active?.wizard.pendingVersion() ?? false,
      revision: () => active?.wizard.revision(),
      state: () => active?.wizard.state() ?? {
        available: false, active: false, mode: "steps", selected: "ideation", paused: false,
        count: undefined, next: undefined, statuses: null, camera: { x: 0, y: 0, scale: 1 },
      },
    } satisfies Workshop["wizard"],
    async refresh() { return (await openTools())?.refresh(); },
    choose: (id: string) => active?.choose(id) ?? false,
    chosenId: () => active?.chosenId() ?? null,
    state: (): ReturnType<Workshop["state"]> => active?.state() ?? {
      api: o.data.api.kind, loaded: false, characters: [], chosen: null, place: null, viewing: null, locked: false, request: null, log: [],
    },
    stage: () => o.spot.info(),
    figure: () => o.spot.figure(),
    slots,
    proportion: {
      state: () => active?.proportion.state() ?? {
        status: "idle", readOnly: false, part: "head", fitting: "front", proportion: null, threeView: defaultThreeView(),
        dims: null, placements: null, saving: 0, guides: [], views: { drawn: 0, shares: null }, gizmo: { on: false, hot: null, dragging: false },
      },
      handles: () => active?.proportion.handles() ?? null,
      figure: () => active?.proportion.figure() ?? null,
      parts: () => active?.proportion.parts() ?? null,
      settled: () => active?.proportion.settled() ?? Promise.resolve(0),
      displaying: (id: string, at: string) => active?.proportion.displaying(id, at) ?? false,
      measurement: () => active?.proportion.measurement() ?? { pictures: {}, solid: () => null },
      capture: (f: () => Promise<HTMLCanvasElement>) => active ? active.proportion.capture(f) : f(),
    },
    early: {
      state: () => active?.early.state() ?? {
        id: null, loaded: false, error: null, readOnly: false, source: null, images: [], marks: [], candidates: [], meshSource: "tripo",
        zoom: 1, open: null, tool: "pen", color: COLORS[0][0], compare: false, part: "head", stands: null, spin: true,
        front: true, wire: false, meshes: { head: { key: "", state: "none" }, body: { key: "", state: "none" } }, turntable: 0,
      },
      flush: async () => active?.early.flush(),
    },
    late: {
      state: () => active?.late.state() ?? {
        vrm: null, facts: null, bones: true, springs: true, joints: restJoints(), stance: "", face: "", strength: 1,
        blink: false, gaze: "front", gazeScale: 1, look: "", motion: "walk", playing: true, motions: [],
      },
      probe: () => active?.late.probe() ?? null,
      displaying: (id: string, at: string) => active?.late.displaying(id, at) ?? false,
    },
    beside: () => active?.beside() ?? { on: false, key: null, side: "front", shown: false, over: false, mix: 0.5 },
    lastJob: () => active?.lastJob() ?? { kept: null, looking: false, can: false, pictures: [], since: [] },
    free: () => active?.free() ?? { skill: "color", text: "", attach: true },
    agent: o.data.agent,
    show() { o.setWorkspace("charakuru"); },
    hide: () => sh.ws.peek() === "charakuru" && o.setWorkspace("character"),
    async open(id: string) {
      o.setWorkspace("charakuru");
      const workshop = await openTools();
      if (!workshop || !shown.peek()) return false;
      await workshop.refresh();
      return shown.peek() && workshop.choose(id);
    },
  };
  let on = false,
    rate = 1;
  onWorkspace(sh.ws, "charakuru", {
    enter() {
      on = true;
      void openTools();
      o.stage.rest();
      cast.show(null);
      // A place close to the item is none on who stands here.
      if (cam.release()) o.sync();
      // U2.7: the stand key lights the workshop's VRM as it lights the stands of Nhân vật (one look).
      host.lights.light("stand")!.intensity = 2.2;
      o.stage.clean();
      rate = host.rate();
      host.rate(0);
      o.stage.cut();
    },
    leave() {
      on = false;
      // Any way out of the workspace (the Phòng tập's too): the item comes back.
      host.rate(rate);
      queueMicrotask(() => o.choose(cast.item));
      // The workshop's spot is far from the fighters': cut back, do not fly (as clean() does for a weapon's).
      o.stage.cut();
    },
  });
  return {
    /** Its workspace shows, and the stage rests. */
    on: () => on,
    section: avatarSection,
    api: avatarApi,
  };
}
