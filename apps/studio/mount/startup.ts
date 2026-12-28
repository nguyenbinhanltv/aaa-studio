// The Studio's first moments once every part is in: the shared stage, the address applied, the first item on stage, the
// project's data; taken out of apps/studio/studio.ts (U4.2).
import { t } from "../lang";
import { PROJECT_ITEM } from "../characters/project";
import type { ShellHost } from "../project/host";
import type { ProjectSession } from "../project/lifecycle";
import { markOpened } from "../project/opened";
import { projectErrorWords } from "../project/errors";
import { followProject } from "../project/follow";
import { resumeProject, type Model } from "../project/session";
import { onlyLook } from "../project/shared";
import { activeProject } from "../project/storage";
import type { studioState, StudioState } from "../state";
import { toast } from "../toast";
import { commands } from "../ui/commands";
import { report } from "../ui/errors";
import { effect } from "../ui/store";
import { FIGURE_ITEM, STAGE_ITEM, workspace, workspaceOf, type WorkspaceId } from "../workspaces";
import type { Cast } from "./cast";
import type { Camera, Item, Shell, Stage } from "./parts";

export function startUp(o: {
  session: Pick<ProjectSession, "caps" | "own">;
  sh: Pick<Shell, "ws">;
  host: Pick<ShellHost, "solo" | "enemy" | "items">;
  cast: Cast;
  cam: Pick<Camera, "spin">;
  stage: Pick<Stage, "set" | "book">;
  state: Pick<ReturnType<typeof studioState>, "address" | "restore" | "start">;
  read(): StudioState;
  choose(it: Item, openIai?: boolean): void;
  pick(it: Item | undefined): Promise<void>;
  /** The stage's key a workspace opens on. */
  stageFor(id: WorkspaceId): string;
  /** A workspace at once, and as the rail opens it. */
  toWs(id: WorkspaceId): void;
  setWorkspace(id: WorkspaceId): void;
  enterFight(): Promise<unknown>;
  /** A skill video of this machine. */
  skill(id: string): void;
}) {
  const { session, sh, host, cast, stage, state } = o;
  const { practice } = session.caps;
  const { items: ITEMS, showcase: AVATAR } = cast;
  // The studio opens on the shared stage (Studio v3 N1), in the mode its workspace had, with the first item.
  stage.set(o.stageFor(sh.ws.peek()));
  host.solo(true);
  // Studio v2 L7: the address is read through apps/studio/state.ts; what the page shows before it is applied is the
  // default a link leaves out. The address bar follows the Studio once it is applied, and then drops the one-time
  // flags (U1.6), so they are read from the address as it was opened.
  const opened = new URLSearchParams(location.search);
  const asked = state.address(sh.ws.peek()),
    first = asked.item ?? null;
  const openIai = import.meta.env.DEV && !!AVATAR && first === AVATAR.id && opened.has("iai");
  if (openIai) o.toWs("animation");
  // Round A8: the project's characters are read each time Nhân vật or Hoạt ảnh opens (a character finished a moment ago
  // in Xưởng nhân vật is there); one asked for by the address is put on stage when the list comes.
  if (first?.startsWith(PROJECT_ITEM) && !ITEMS.some((i) => i.id === first)) cast.want(first);
  effect(() => {
    const ws = sh.ws();
    if (ws === "character" || ws === "animation") void cast.made.refresh();
  });
  // U2.3: the saved models follow the project's document: each one the Studio accepts (read once the address is
  // applied, saved, reset or replaced in Tài nguyên) brings their items up to date.
  session.own(cast.followDocument());
  const opening = cast.find(first) ?? ITEMS[0];
  // A project with nothing in it has no clip to look at: it opens in Nhân vật, where its first model will stand.
  if (opening.id === STAGE_ITEM && !Object.keys(asked).length) asked.ws = "character";
  // Studio v2 A1: the other arenas (the old one with the construct it shows), their backgrounds and every weapon of the
  // stand compiled now, hidden, so no switch links a program; again once HIYUKI, when the page opens on her, has loaded
  // with her katana light.
  const initialAvatar = cast.avatarOn(opening) ? cast.avatar.load() : undefined;
  void stage.book.warm([cast.stand.warm()], { settled: initialAvatar, cast: [host.enemy] });
  o.choose(opening, openIai);
  const defaults = o.read();
  const applied = state.restore(openIai ? { ...asked, clip: undefined, t: undefined } : asked).then(() => state.start(defaults));
  if (practice && opened.has("practice")) {
    o.toWs("arena");
    void applied.then(() => o.enterFight());
  }
  else if (first?.startsWith("skill:")) o.skill(first.slice(6));
  // Studio v2 G9b: __studio.ready, the first item on stage and the address applied; what the page loaded.
  const ready = Promise.all([applied, initialAvatar]).then(async () => {
    markOpened(activeProject());
    const resumed = await resumeProject().catch((e) => void toast(t("The project's data could not be loaded. {e}", { e: projectErrorWords(e) }), { action: { label: t("Open Project"), run: () => void commands.run("project.edit") } }));
    // U4.5: from now on another view is unsaved work, and what another window saves is told at once.
    followProject({
      place: {
        read: o.read,
        name(view) {
          const s = view as Partial<StudioState>,
            w = s.ws && workspaceOf(s.ws);
          return [cast.find(s.item)?.name ?? s.item, w && workspace(w).label].filter(Boolean).join(" · ");
        },
        turning: () => o.cam.spin,
      },
      restore: (view) => state.restore(view as Partial<StudioState>),
      own: session.own,
      toast,
      ...resumed,
    });
    // Somebody with a link came to see: the first thing there is stands on the stage, unless the view the project was saved
    // on, or the address, has put one there.
    if (onlyLook() && cast.item.id === STAGE_ITEM) {
      await Promise.all([cast.documentNow(), cast.made.refresh()]);
      await o.pick(ITEMS.find((i) => i.id !== STAGE_ITEM && i.id !== FIGURE_ITEM));
    }
    if (opened.has("manage") && !onlyLook()) await (await import("../project/panel")).openProject(true).catch((e) => report(t("Project"), e));
  }).then(() => ({ item: cast.item.id, set: { ...host.items } }));
  /** U2.3: Tài nguyên's Xem 3D and ?model=: the saved model on stage, in Nhân vật unless Hoạt ảnh shows. False for a
   *  model the project pins (it opens as its character) or one not in the document. */
  async function showSaved(model: Model) {
    await cast.documentNow();
    const id = cast.saved.itemOf(model);
    if (!id) return false;
    const ws = sh.ws.peek();
    if (ws !== "character" && ws !== "animation") o.setWorkspace("character");
    await o.pick(cast.find(id));
    return true;
  }
  return { ready, showSaved };
}
