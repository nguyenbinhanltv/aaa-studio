// Which workspace shows, taken out of apps/studio/studio.ts (U4.2). A workspace with a part to put on or take off the
// stage hands onWorkspace() its enter and leave (apps/studio/mount/workshop.ts); its contract is apps/studio/workspaces.ts.
import { t } from "../lang";
import { mode as control } from "../arenas/mode";
import { toast } from "../toast";
import { effect, type Read } from "../ui/store";
import type { WorkspaceId } from "../workspaces";
import type { Player, Shell, Stage } from "./parts";

/** enter() when workspace `id` opens and leave() when another does, a frame after it shows (the store's queue). */
export function onWorkspace(ws: Read<WorkspaceId>, id: WorkspaceId, part: { enter(): void; leave(): void }) {
  let shows = false;
  return effect(() => {
    const on = ws() === id;
    if (on === shows) return;
    shows = on;
    if (on) part.enter();
    else part.leave();
  });
}

export function workspaceRouter(o: {
  sh: Pick<Shell, "ws" | "setWs" | "capture">;
  /** The workspaces the project can use, and why not. */
  access: { has(id: WorkspaceId): boolean; why(id: WorkspaceId): string | undefined };
  stage: Pick<Stage, "key">;
  /** The stage's mode of each workspace (apps/studio/mount/stagemode.ts). */
  modes: { remember(): void; stageFor(id: WorkspaceId): string; setArena(key: string): boolean };
  room: { dress(): void; hud(id: WorkspaceId): void; api: { leave(): Promise<void> } };
  vfx(): Player | null;
  /** The item on stage is a character that can fight as itself. */
  ownStand(): boolean;
  clean(): void;
  /** Another workspace, this one, is about to open. */
  leaves(to: WorkspaceId): void;
}) {
  const { sh, access, stage, modes, room } = o;
  /** Another workspace, and its stage. */
  function toWs(id: WorkspaceId) {
    if (id !== sh.ws.peek()) {
      o.leaves(id);
      modes.remember();
    }
    sh.setWs(id);
    room.dress();
    // Capture can finish in the same task. Mount the requested HUD before returning control.
    room.hud(id);
    const k = modes.stageFor(id);
    if (stage.key !== k) modes.setArena(k);
  }
  // Its workspace opens with it; leaving goes back to the one before.
  let back: WorkspaceId | null = null;
  control.on((on) => {
    if (on) {
      back = sh.ws.peek();
      toWs("arena");
      if (o.ownStand()) o.clean();
    } else if (back) toWs(back);
    sh.capture(on);
  });
  function setWorkspace(id: WorkspaceId) {
    // A workspace the project cannot use (apps/studio/project/capabilities.ts) stays closed, with the reason.
    if (!access.has(id)) return void toast(access.why(id) ?? t("This workspace could not be opened"));
    // A room is the Thư viện VFX's (Studio v3 W6): it closes when another workspace opens.
    if (id !== "library" && o.vfx()?.api.room()) void o.vfx()!.api.close();
    // Another workspace while the fight has the controls: give them back, then go there.
    if (control.captured && id !== "arena") {
      back = id;
      void room.api.leave();
    } else toWs(id);
  }
  return { toWs, setWorkspace };
}
