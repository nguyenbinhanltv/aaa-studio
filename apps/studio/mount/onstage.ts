// Putting an item on stage: its stand, its clips and moves, the camera, and what the shell says of it; taken out of
// apps/studio/studio.ts (U4.2).
import { hands } from "../arenas/hands";
import type { ShellHost } from "../project/host";
import { roomOf, type studioNotes } from "../notes";
import { toast } from "../toast";
import { history } from "../ui/history";
import type { timelineLanes } from "../ui/lanes";
import { effect, type Signal } from "../ui/store";
import { workspace, type WorkspaceId } from "../workspaces";
import type { Cast } from "./cast";
import type { pageLoader } from "./loading";
import type { Moves } from "./moves";
import type { Camera, Item, Player, Shell, Skill, Timeline } from "./parts";

export function itemStage(o: {
  sh: Pick<Shell, "ws" | "title">;
  host: Pick<ShellHost, "boss" | "stance" | "settle">;
  cast: Cast;
  cam: Pick<Camera, "shot" | "spin" | "again">;
  /** The camera's bar, the tree, the stage's modes and the move rows follow. */
  camera: { draw(cam: Pick<Camera, "shot" | "spin">): void };
  tree: { select(id: string): void };
  modes: { draw(): void; sharedStage(): void };
  rows: { draw(): void };
  room: { dress(): void; own(): void };
  moves: Pick<Moves, "drop" | "forget">;
  dummy: { follow(): void };
  tl: Timeline;
  /** The id of the item on stage, and a count that rises when its effect sources change. */
  onStage: Signal<string>;
  sourcesRev: Signal<number>;
  /** Xưởng nhân vật has the stage: the bar names the character being made. */
  inWorkshop(): boolean;
  /** The floor under what stands. */
  clean(): void;
  vfx(): Player | null;
  skill(): Skill | null;
  lanes(): ReturnType<typeof timelineLanes> | null;
  notes(): ReturnType<typeof studioNotes> | null;
  /** The rig's overlays off. */
  unrig(): void;
  page: ReturnType<typeof pageLoader>;
  setWorkspace(id: WorkspaceId): void;
}) {
  const { sh, host, cast, cam, camera, tree, modes, room, moves, rows, dummy, tl } = o;
  const { isBoss, own, apart, avatar, showcase: AVATAR, playable, restClip, made, saved } = cast;
  const { loaded, bring, needFight, fightFirst } = o.page;
  const showcaseClip = AVATAR?.clip ?? "";
  /** Closes the last message about a file that did not come: a new one takes its place. */
  let unsay = () => {};
  const { title } = sh;
  /** The browser's tab: what is open comes first, as on the project page, since a narrow tab shows no more of it. Where the
   *  workspace shows no item its own name does. Studio v3 B1: index.html's title until an item is open. */
  function pageTitle() {
    const ws = workspace(sh.ws.peek());
    document.title = [...(ws.items.length ? [cast.item.name] : []), ws.label, "AAA Studio"].join(" · ");
  }
  function sync() {
    // In Xưởng nhân vật the bar names the character being made (apps/studio/avatar/workspace.ts).
    if (!o.inWorkshop()) {
      title.name.textContent = cast.item.name;
      title.sub.textContent = cast.item.sub;
    }
    pageTitle();
    tree.select(cast.item.id);
    camera.draw(cam);
    modes.draw();
    document.documentElement.dataset.studioItem = cast.item.id;
    o.onStage.set(cast.item.id);
    document.documentElement.dataset.studioShot = cam.shot;
    o.notes()?.refresh();
    marks();
  }
  // Ticks on the timeline where this clip has notes.
  function marks() {
    const c = tl.clip;
    const times = (o.notes()?.notes ?? []).filter((n) => (roomOf(n) || n.item === cast.item.id) && n.clip === c && n.t !== undefined && n.status !== "done").map((n) => n.t!);
    tl.markers(times);
    o.lanes()?.refresh(times);
  }
  // The Phòng tập and the Kỹ năng VFX play moves: opening either workspace brings the fight in.
  effect(() => {
    const ws = sh.ws();
    if (o.onStage.peek()) pageTitle();
    if (playable.get(cast.item.id)?.stand.ready && !hands.who) {
      if ((ws === "animation" || ws === "arena") && !tl.clip) tl.pick(restClip(cast.item.id));
      if (ws === "character" && tl.clip) {
        playable.get(cast.item.id)?.stand.rest();
        tl.reset();
      }
    }
    // One the project made or saved was put away for the fight, and stands again.
    if ((ws === "animation" || ws === "character" || ws === "motions") && !tl.clip && !playable.has(cast.item.id) && own()?.ready) tl.pick(restClip(cast.item.id));
    if (ws === "arena") void needFight().catch(() => {});
    else if (ws === "vfx") void fightFirst();
  });
  /** choose() for callers that wait: resolves once the item is on stage, loading it in the page first if it must. */
  function pick(it: Item | undefined, openIai = false): Promise<void> {
    if (!it) return Promise.reject(new Error("no such item"));
    // Who plays a moveset gives the stage back as it was, then the item comes on it.
    if (hands.who === "set") return hands.leave().then(() => pick(it, openIai));
    // U2.3: a saved model's file is fetched and read the first time it is chosen (a failure was told already).
    if (saved.has(it.id) && !saved.ready(it.id))
      return saved.prepare(it.id).then((ok) => {
        if (!ok) throw new Error(`model ${it.id} did not open`);
        // The page may still have to load what the item stands in.
        return pick(it, openIai);
      });
    if (loaded(it.id)) {
      choose(it, openIai);
      return Promise.resolve();
    }
    return bring(it).then(() => choose(it, openIai));
  }
  function choose(it: Item, openIai = false) {
    if (hands.who === "set") return void pick(it, openIai).catch(() => {});
    if (o.vfx()?.api.room()) void o.vfx()!.api.close();
    // Studio v2 G9c: an item the page has not loaded yet loads in the page first; the page never reloads.
    if (!loaded(it.id) || (saved.has(it.id) && !saved.ready(it.id))) return void pick(it, openIai).catch(() => {});
    // Studio v3 W3: an item asked for in Xưởng nhân vật is looked at in Nhân vật; the workshop closes on the way.
    if (sh.ws.peek() === "charakuru") o.setWorkspace("character");
    if (it.id !== cast.item.id) room.own();
    // A move still being played out belongs to the item before, and so does the speed curve running over it.
    moves.drop();
    o.skill()?.start(0);
    o.unrig();
    const wasBoss = isBoss(),
      retried = it === cast.item && !!cast.missing() && !playable.has(it.id);
    modes.sharedStage();
    cast.show(it);
    cam.again();
    cast.put(it);
    history.moved();
    room.dress();
    if (isBoss(it)) {
      host.boss?.show(it.id);
      o.clean();
    } else {
      if (wasBoss) host.boss?.show(null);
      if (apart(it)) {
        // The weapon (or a VRM character, or a local model) has the shot to itself; the fighter waits at home.
        host.stance();
        o.clean();
        moves.forget();
        tl.reset();
        rows.draw();
        sync();
        // Her file loads the first time she is chosen: list her clips once it is in.
        const who = own(it);
        if (who)
          void who.load().then((ok) => {
            if (own() !== who || hands.who) return;
            if (!ok) {
              tl.refresh();
              // The picture says it (./character.ts). A page over the picture (Thư viện VFX) leaves it to a message, and so
              // does a second try from the card, which would change nothing on screen.
              if (!workspace(sh.ws()).main && !retried) return;
              unsay();
              return void (unsay = toast(cast.missing(), { error: made.has(it.id) || saved.has(it.id) }));
            }
            if (who === avatar) {
              o.vfx()?.clipsReady();
              o.sourcesRev.set(o.sourcesRev.peek() + 1);
            }
            // A test room opened while the file loaded: its source keeps the timeline, no clip starts under it.
            if (o.vfx()?.api.room()) return;
            tl.reset();
            if (openIai && who === avatar && tl.pick(showcaseClip)) tl.seek(0);
            else if (!playable.has(it.id) || sh.ws() === "animation" || sh.ws() === "arena") tl.pick(restClip(it.id));
          });
        return;
      }
      o.clean();
      host.stance();
      host.settle();
    }
    tl.reset();
    moves.forget();
    dummy.follow();
    o.clean();
    rows.draw();
    cam.again();
    sync();
  }
  return { choose, pick, sync, marks };
}
