// Xưởng nhân vật in the Studio, taken out of apps/studio/studio.ts (U4.2).
// Round A3: the Xưởng nhân vật workspace (id `charakuru`, apps/studio/avatar/). Its regions are the shell's (the
// browser part `charakuru`, the inspector's Bước and Thông tin VRM, the dock's Tiến trình) and its 3D is a spot of the
// shared stage drawn by this renderer: entering the workspace puts the item away, rests the stage and frames the
// spot; leaving it brings the item back (choose).
import { PROJECT_ITEM } from "../characters/project";
import { avatarWorkshop } from "../avatar/workspace";
import type { ReviewFrame } from "../avatar/steps/proportion";
import type { avatarStage } from "../avatar/stage";
import { httpAvatarApi } from "../avatar/api";
import { mockAvatarApi } from "../avatar/mock";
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
  const workshop = avatarWorkshop({
    api: o.data.api,
    async openVersion(id, hash, destination, askToSwitch) {
      const key = PROJECT_ITEM + id;
      const stillHere = (): boolean => shown.peek() && workshop.chosenId() === id;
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
  });
  /** __studio.avatar: the workspace, plus the mock's agent for the tests. */
  const avatarApi = Object.assign(workshop, {
    agent: o.data.agent,
    show: () => o.setWorkspace("charakuru"),
    hide: () => sh.ws.peek() === "charakuru" && o.setWorkspace("character"),
    /** The workshop with this character chosen (Assets); false when it is not on the list. */
    async open(id: string) {
      o.setWorkspace("charakuru");
      await workshop.refresh();
      return workshop.choose(id);
    },
  });
  let on = false,
    rate = 1;
  onWorkspace(sh.ws, "charakuru", {
    enter() {
      on = true;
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
