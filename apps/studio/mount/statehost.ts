// What the Studio is and how each part of a state is applied, taken out of apps/studio/studio.ts (U4.2).
// apps/studio/state.ts: what the Studio is (read) and how each part of a state is applied, in its order. The URL, the
// notes, the baselines and the Phòng tập all go through it.
import { t } from "../lang";
import type { Fx } from "../../../packages/project-api/effects";
import { heldShows } from "../agent/state";
import { PROJECT_ITEM } from "../characters/project";
import { isModelItem } from "../characters/saved";
import { SEED } from "../replay";
import { studioState, type StudioState } from "../state";
import { toast } from "../toast";
import { report } from "../ui/errors";
import { workspaceOf, type WorkspaceId } from "../workspaces";
import { inMove, LAST } from "../motions/last";
import type { Before } from "../motions/trying";
import type { Cast } from "./cast";
import type { Camera, Controls, HiddenParts, Item, Player, Replay, Rig, Shader, Shell, Skill, Stage, Timeline } from "./parts";

export function stateHost(o: {
  sh: Pick<Shell, "ws" | "seen" | "tabs">;
  cam: Pick<Camera, "state" | "shot" | "setShot" | "restore" | "cut">;
  stage: Pick<Stage, "key">;
  tl: Pick<Timeline, "current" | "at" | "list" | "clip" | "speed" | "loop" | "still" | "fps" | "stopped" | "pick" | "seek" | "stop" | "setSpeed" | "setLoop" | "setStill">;
  vfx: Pick<Player, "state" | "restore" | "api">;
  skill: Pick<Skill, "sync">;
  shader: Pick<Shader, "heldValues" | "holdValues" | "missed">;
  replay: Pick<Replay, "heldAt" | "seed">;
  /** The material mode of the Rig tab, with the bone of its weights. */
  rig: Pick<Rig, "look" | "mode" | "show" | "lost">;
  /** The parts of the item that are put away. */
  parts: Pick<HiddenParts, "ids" | "put">;
  /** The project's controls that carry a link field (bloom, q). */
  ctl: Pick<Controls, "read" | "write">;
  cast: Pick<Cast, "items" | "find" | "item" | "put" | "isBoss" | "apart" | "own" | "saved" | "made" | "documentNow" | "missing">;
  dummy: { readonly on: boolean };
  /** The project's one palette, by name. */
  palette(): string;
  /** Whether the page can show an item now, and loading what it needs (apps/studio/mount/loading.ts). */
  loaded(id: string): boolean;
  bring(it: Item, url?: string): Promise<void>;
  /** Somebody plays, in the Phòng tập or with a moveset (apps/studio/arenas/hands.ts): the address stays as it was. */
  captured(): boolean;
  /** While a motion is only tried (apps/studio/mount/motions.ts), what was on the bar before it. */
  before(): Before | null;
  moves: {
    find(id: unknown): Fx | undefined;
    /** Play a move once, the fight loaded first, unless it is `late` by then; false: it was. */
    start(f: Fx, late: () => boolean): Promise<boolean>;
    wantDummy(on: boolean): void;
  };
  go: {
    workspace(id: WorkspaceId): void;
    choose(it: Item): void;
    pick(it: Item): Promise<void>;
    arena(key: string): boolean;
    allowedKey(key: string): string;
    tab(where: "inspector" | "dock", id: string | undefined): boolean;
    /** To one setting; false when it is not there. */
    row(id: string): boolean | Promise<boolean>;
    /** The setting the user is at. */
    rowNow(): string | undefined;
    sync(): void;
  };
}) {
  const { sh, cam, stage, tl, vfx, skill, shader, replay, rig, parts, ctl, cast, dummy, moves, go, loaded, bring } = o;
  const items = cast.items;
  heldShows(() => shader.heldValues(true));
  // The link fields bloom and q, from the project's controls that carry them; their defaults without one.
  const qualityOf = () => String(ctl.read("q") ?? "auto");
  const bloomOn = () => ctl.read("bloom") !== false;
  /** `shown`: also a motion that is only tried, as a note on the picture means it. */
  function read(shown = false): StudioState {
    const v = vfx.state() ?? null,
      mine = `game:${cast.item.id}:`,
      move = v?.src.startsWith(mine) ? v.src.slice(mine.length) : null,
      n = tl.at(),
      c = cam.state(),
      before = shown ? null : o.before(),
      // The last run is gone with the page: a note means the move that is seen, a link names no clip.
      last = tl.clip === LAST,
      seen = last && shown && tl.current && n.name === LAST ? inMove(tl.current, n.t ?? 0) : undefined,
      clip = (!move && (before ?? (last ? seen : tl))?.clip) || undefined;
    const s: StudioState = {
      v: 2,
      ws: sh.ws.peek(),
      item: cast.item.id,
      arena: stage.key,
      speed: tl.speed,
      loop: tl.loop,
      still: tl.still,
      shot: cam.shot,
      cam: [c.yaw, c.pitch, c.zoom],
      ...(c.near && { near: c.near }),
      ...(c.flat && { flat: c.flat }),
      // Studio v3 W7: no palette to pick any more (Bảng màu went); the field stays for links and QA bundles.
      pal: o.palette(),
      bloom: bloomOn(),
      q: qualityOf(),
      dummy: dummy.on,
    };
    if (clip) {
      s.clip = clip;
      if (before) {
        if (before.t !== undefined) Object.assign(s, { t: +before.t.toFixed(4), fps: before.fps, ...(before.run && { run: true }) });
      } else if (seen) {
        s.t = +seen.t.toFixed(4);
        s.fps = tl.fps;
      } else if (n.name === clip && n.t !== undefined) {
        s.t = +n.t.toFixed(4);
        s.fps = tl.fps;
        if (!tl.stopped) s.run = true;
      }
    }
    if (move) {
      s.fx = move;
      if (replay.heldAt !== null) s.step = replay.heldAt;
    } else if (v && !/^(clip|game):/.test(v.src)) {
      // A source of its own (a spec, a library room's, a reference): its frame is the clip's `t` above.
      s.src = v.src;
      if (v.outcome !== "hit") s.outcome = v.outcome;
      if (v.cancelAt) s.cancelAt = v.cancelAt;
      if (v.off.length) s.layers = v.off;
    }
    if (v?.room) s.room = { id: v.room.id, state: v.room.state ?? undefined };
    if (sh.seen("inspector").peek()) s.tab = sh.tabs.inspector.value();
    if (sh.seen("dock").peek()) s.dock = sh.tabs.dock.value();
    const held = shader.heldValues();
    if (Object.keys(held).length) s.held = held;
    // Studio v2 A4: the fixed steps' seed, when it is not the default.
    if (replay.seed !== SEED) s.seed = replay.seed;
    const hide = parts.ids();
    if (hide.length) s.hide = hide;
    return Object.assign(s, rig.look());
  }
  /** The parts of a state, in the words of the guide's link table, for the message naming what a restore skipped. */
  const PART_NAMES: Record<string, string> = {
    ws: "workspace", item: t("item"), arena: t("stage"), pal: t("palette"), bloom: "Bloom", q: t("Sharpness"), dummy: t("Dummy"),
    src: t("effect source"), clip: "clip", speed: t("speed"), loop: t("Loop"), still: t("In place"), fx: t("move"), shot: t("camera angle"),
    cam: t("camera"), tab: t("Inspector tab"), dock: t("bottom panel's tab"), held: t("held shader values"), seed: "seed", mode: t("material mode"), hide: t("hidden parts"), row: t("setting"),
  };
  /** For what an agent asked for: whether it was stopped since, or the user went elsewhere while it loaded. What they have on
   *  the stage stays then. */
  function since(stop?: AbortSignal) {
    const item = cast.item,
      ws = sh.ws.peek();
    return () => !!stop && (stop.aborted || cast.item !== item || sh.ws.peek() !== ws);
  }
  /** The item the last state named is on stage, but its file did not come. */
  let unread = false,
    /** Parts the last state put away that the item has not. */
    lost: string[] = [],
    /** The setting it named. */
    asked = "";
  const stateApi = studioState({
    read,
    follow: () => !o.captured(),
    // U1.1: a link, a note or __studio.restore() that could not be applied whole says which parts it left out; a part
    // that threw makes it an error message with "Chép chi tiết".
    skipped(skips, errors) {
      // The picture says what that item is missing (./character.ts), and its clips are in the same file.
      if (unread && cast.missing() && !errors.length) skips = skips.filter((p) => p !== "item" && p !== "clip" && p !== "hide" && !(p === "mode" && rig.lost() === cast.missing()));
      if (!skips.length) return;
      // U2.4: the held uniforms name the "<material key>|<uniform>" that found nothing (apps/studio/shaderlab.ts).
      const missed = shader.missed();
      const few = (list: string[]) => `${list.slice(0, 3).join(", ")}${list.length > 3 ? t(" and {n} more", { n: list.length - 3 }) : ""}`,
        which: Record<string, string> = { mode: rig.lost(), held: few(missed), hide: few(lost.map((id) => id.slice(id.lastIndexOf("/") + 1))), row: asked.slice(asked.lastIndexOf("|") + 1) };
      const name = (p: string) => (which[p] ? `${PART_NAMES[p]} (${which[p]})` : PART_NAMES[p] ?? p);
      const text = t("Could not restore {parts}", { parts: skips.map(name).join(", ") });
      if (errors.length) report(text, errors[0]);
      else toast(text + ".");
    },
    apply: {
      ws(s) {
        const w = workspaceOf(s.ws);
        return !!w && (go.workspace(w), true);
      },
      async item(s, stop) {
        unread = false;
        let late = since(stop);
        // U2.3: a saved model's item comes with the project's document.
        if (s.item && isModelItem(s.item) && !items.some((i) => i.id === s.item)) await cast.documentNow();
        // U4.8: a character finished in Xưởng nhân vật comes with the project's list of them.
        if (s.item?.startsWith(PROJECT_ITEM) && !items.some((i) => i.id === s.item)) await cast.made.refresh();
        const it = cast.find(s.item);
        if (!it) return false;
        if (cast.saved.has(it.id)) {
          const stands = it === cast.item && cast.saved.ready(it.id);
          if (!cast.saved.ready(it.id)) await cast.saved.prepare(it.id);
          if (late()) return "late";
          if (!cast.saved.ready(it.id)) return false;
          if (!stands) await go.pick(it).catch(() => {});
          late = since(stop);
          const o = cast.own(it),
            ok = o ? await o.load() : true;
          return late() ? "late" : ok;
        }
        // An item the page has not loaded (Studio v2 G9c): it loads in the page first. If it cannot, the rest of the
        // state is skipped and the message's button opens the whole state on a page that has it; the page itself stays.
        if (!loaded(it.id))
          try {
            await bring(it, stateApi.link({ ...read(), ...s } as StudioState));
          } catch {
            return "reload";
          }
        if (late()) return "late";
        // U1.6: a state of Xưởng nhân vật (`ws` comes after `item`) changes the item behind the workshop without leaving
        // it; the item comes on stage on the way out, as any item put away there does.
        if (it !== cast.item && sh.ws.peek() === "charakuru" && workspaceOf(s.ws ?? "") === "charakuru") {
          cast.put(it);
          go.sync();
          return true;
        }
        if (it !== cast.item) go.choose(it);
        late = since(stop);
        const o = cast.own(it),
          ok = o ? await o.load() : true;
        if (late()) return "late";
        unread = !ok;
        return ok;
      },
      arena: (s) => go.arena(go.allowedKey(s.arena!)),
      // Studio v3 W7: the project keeps one palette (its effects capability names it); an old link's name changes nothing.
      pal: () => true,
      bloom: (s) => ctl.write("bloom", !!s.bloom, true),
      q: (s) => ctl.write("q", s.q ?? "auto", "auto"),
      dummy(s) {
        if (cast.isBoss() || cast.apart()) return !s.dummy;
        moves.wantDummy(!!s.dummy);
        return true;
      },
      async src(s) {
        if (!s.src) return s.room ? vfx.api.open(s.room.id, s.room.state) : true;
        return vfx.restore({ src: s.src, frame: null, outcome: s.outcome ?? "hit", cancelAt: s.cancelAt ?? 0, off: s.layers ?? [], room: s.room ? { id: s.room.id, state: s.room.state ?? null } : null });
      },
      async clip(s, stop) {
        const late = since(stop),
          on = cast.own();
        // What the project gave a character comes with its document, which a browser that never had it open still waits for.
        if (s.clip && !tl.list().some((c) => c.name === s.clip)) await cast.documentNow();
        // A file of the project comes after the character that has it.
        if (s.clip && on && "settled" in on) await on.settled(s.clip);
        if (late()) return "late";
        if (!s.clip || !tl.pick(s.clip)) return false;
        if (s.t !== undefined) {
          tl.seek(s.t);
          if (s.run) tl.stop(false);
        }
        return true;
      },
      speed: (s) => [1, 0.5, 0.25].includes(s.speed!) && (tl.setSpeed(s.speed!), true),
      loop: (s) => (tl.setLoop(!!s.loop), true),
      still: (s) => (tl.setStill(!!s.still), true),
      async fx(s, stop) {
        const f = moves.find(s.fx);
        if (!f) return false;
        if (!(await moves.start(f, since(stop)))) return "late";
        if (s.step === undefined) return true;
        // "Back to frame N" of the move's source: plays it again in fixed steps and holds there (apps/studio/vfx).
        await vfx.api.seek(s.step);
        return replay.heldAt === s.step;
      },
      shot: (s) => (cam.setShot(s.shot!), go.sync(), true),
      cam(s) {
        const [yaw, pitch, zoom] = s.cam!;
        cam.restore({ shot: cam.shot, yaw, pitch, zoom, near: s.near, flat: s.flat });
        cam.cut();
        return true;
      },
      tab: (s) => go.tab("inspector", s.tab),
      dock: (s) => go.tab("dock", s.dock),
      held: (s) => shader.holdValues(s.held!),
      // Studio v2 A4: the seed of the fixed steps (apps/studio/replay.ts), as the Kỹ năng tab sets it.
      seed: (s) => Number.isInteger(s.seed) && s.seed! >= 0 && ((replay.seed = s.seed!), skill.sync(), true),
      // A bone alone is another bone of the mode that is on.
      mode: (s) => rig.show(s.mode ?? rig.mode(), s.bone),
      hide: (s) => !(lost = parts.put(s.hide!)).length,
      row: (s) => go.row((asked = s.row!)),
    },
  });
  /** The state now, with the setting the user is at: for a link they copy, and for a note. */
  const here = (shown = false): StudioState => ({ ...read(shown), row: go.rowNow() });
  /** The address of a state (now by default) to the clipboard; said in a message either way. */
  async function copyLink(s: StudioState = here()) {
    const url = stateApi.link(s);
    try {
      await navigator.clipboard.writeText(url);
      toast(t("Link copied"));
    } catch {
      toast(t("Link: {url}", { url }));
    }
    return url;
  }
  return { read, here, stateApi, copyLink };
}
