// The Phòng tập in the Studio, taken out of apps/studio/studio.ts (U4.2): its browser (apps/studio/arenas/practice-panel.ts),
// who stands on its stage, and the way into the fight and back.
// The Cảnh layer is the stage's only (Sáng / Tối and the project's scene controls): the project's practice controls
// (Studio Demo: Cho boss đánh, Đặt lại trận đấu), the way in, the opponent and the arena row are the Phòng tập's.
import { t } from "../lang";
import { mode as control } from "../arenas/mode";
import type { PracticeCtx } from "../arenas/practice";
import type { Shot, View } from "../camera";
import { isOpponent, keysOf, practicePanel, type Opponent } from "../arenas/practice-panel";
import type { ShellHost } from "../project/host";
import { resources } from "../project/installed";
import type { ProjectSession } from "../project/lifecycle";
import { watchDocument } from "../project/session";
import { onlyLook } from "../project/shared";
import { projectKey } from "../project/storage";
import { toast } from "../toast";
import { part } from "../ui/chunks";
import { commands, fire, type Command } from "../ui/commands";
import { computed, effect, signal, type Read } from "../ui/store";
import type { WorkspaceId } from "../workspaces";
import type { Cast } from "./cast";
import type { Item, Shell } from "./parts";

const practiceChunk = part(() => import("../arenas/practice"));

export function practiceRoom(o: {
  session: Pick<ProjectSession, "project" | "stage" | "caps" | "own">;
  sh: Pick<Shell, "ws" | "section" | "transport" | "pop">;
  cast: Pick<Cast, "item" | "find" | "own" | "isBoss" | "show" | "fighterOf" | "playable">;
  host: Pick<ShellHost, "boss" | "dummy">;
  dummy: { readonly on: boolean };
  /** The id of the item on stage. */
  onStage: Read<string>;
  /** clean(): the floor under what stands; cut(): the camera there at once; workshop(): Xưởng nhân vật has the stage. */
  stage: { clean(): void; cut(): void; workshop(): boolean };
  /** What the browser shows that others make: the items' pictures, the backdrops, the project's fight buttons. */
  panel: { picture(id: string): string | undefined; backdrop: HTMLElement; fight: HTMLElement[] };
  open: {
    choose(it: Item): void;
    workspace(id: WorkspaceId): void;
    /** Why the Phòng tập is not offered. */
    why(): string | undefined;
    /** The fight loaded; `under` runs while the cover is still up. */
    needFight(under: () => Promise<void>): Promise<void>;
  };
  /** What the fight takes from the shell when its code loads (apps/studio/arenas/practice.ts). */
  run(): Pick<PracticeCtx, "cam" | "tl" | "frame" | "each" | "now" | "looped" | "loop" | "sync" | "snapshot" | "restore">;
}) {
  const { session, sh, cast, host, dummy } = o;
  const { practice } = session.caps;
  const { isBoss, fighterOf, playable } = cast;
  const OPPONENTS = practice?.opponents ?? [];
  // The stand-in (Studio Demo's content/practice/stand-in.ts) until a new fighter is built; Tạ Hồi Yến fights
  // as herself when she is on stage.
  const STAND_IN = practice?.standIn ?? { name: t("Stand-in fighter"), sub: t("No moves yet") };
  const hudOnPage = (on: boolean) => practice?.hud?.(on);
  // UX13: with no fighter of the project's on stage the stand-in is the subject: the item is put away (dress(), after
  // clean()), so the stage shows who will fight.
  let inRoom = false;
  /** The stand-in picked while a fighter of the project's is the item (command practice.standIn). */
  const standIn = signal(false);
  /** The opponent the fight faces when the Phòng tập takes the controls (command practice.opponent). */
  const ROOM_KEY = projectKey("practice");
  const roomKept: { hud?: unknown; opponent?: unknown } = (() => {
    try {
      return JSON.parse(localStorage.getItem(ROOM_KEY) ?? "{}") ?? {};
    } catch {
      return {};
    }
  })();
  const against = signal<Opponent>(isOpponent(OPPONENTS, roomKept.opponent) ? roomKept.opponent : (practice?.opponent ?? OPPONENTS[0]?.[0] ?? ""));
  /** "HUD trận đấu": the fight's HUD in the page while the Phòng tập shows (command practice.hud). */
  const hudShown = signal(roomKept.hud !== false);
  /** The opponent and the HUD switch are kept in this browser per project. */
  const keepRoom = () => {
    try {
      localStorage.setItem(ROOM_KEY, JSON.stringify({ hud: hudShown.peek(), opponent: against.peek() }));
    } catch {
      // A browser that keeps nothing: they hold for this page.
    }
  };
  /** The fighters whose model the project does not have: the card says so, and the stand-in stands and fights for them. */
  const missing = signal<readonly string[]>([]);
  const lacks = (id: string) => (missing().includes(id) ? t("Model missing: in Project, import {file} and save", { file: playable.get(id)?.entry.file ?? "" }) : undefined);
  /** The item on stage fights as itself. */
  const own = () => fighterOf.has(cast.item.id) && !standIn.peek() && !missing.peek().includes(cast.item.id);
  // A model is told by its file's hash; an old server that sends none leaves it to the load.
  session.own(
    watchDocument((doc) => {
      if (!doc.modelHashes) return;
      const held = Object.values(doc.modelHashes);
      void resources().then(({ pins }) => {
        const now = Object.keys(pins).filter((hash) => fighterOf.has(pins[hash]) && !held.includes(hash)).map((hash) => pins[hash]);
        if (now.join() === missing.peek().join()) return;
        const had = own();
        missing.set(now);
        if (sh.ws.peek() !== "arena" || control.captured || own() === had) return;
        // Its model came: on stage with its clips, as its card would put it.
        if (own()) o.open.choose(cast.item);
        else dress();
      });
    }),
  );
  const roomFighter = computed(() => (!standIn() && fighterOf.has(o.onStage()) && !missing().includes(o.onStage()) ? o.onStage() : ""));
  sh.section(
    practicePanel({
      standIn: STAND_IN,
      fighters: practice?.fighters ?? [],
      opponents: OPPONENTS,
      fighter: roomFighter,
      away: computed(() => {
        const it = cast.find(o.onStage());
        return it && cast.own(it) && !fighterOf.has(it.id) ? it.name : "";
      }),
      lacks,
      opponent: against,
      hud: hudShown,
      picture: o.panel.picture,
      shown: computed(() => sh.ws() === "arena"),
      backdrop: o.panel.backdrop,
      fight: o.panel.fight,
    }).root,
    "practice",
  );
  // The fight's HUD is in the page only in the Phòng tập, and there only with "HUD trận đấu" on (W7).
  effect(() => hudOnPage(sh.ws() === "arena" && hudShown()));
  /** A portrait of the item, or a place close to it, and the angle that took its place: the stand-in is seen whole, as its
   *  head would fill the picture and the place is none on it. It comes back with the item unless another angle was chosen
   *  meanwhile; with another item only the portrait does. */
  let kept: { item: string; view: View; instead: Shot } | null = null;
  /** The item is put away, and the stand-in stands there. */
  const away = () => !!practice && sh.ws.peek() === "arena" && !own();
  /** UX13: who stands on stage in the Phòng tập: the project's fighter that is the item, else the stand-in, with the item
   *  put away until the workspace or the fighter changes. Asked at once on a change of either, since entering the fight
   *  can end in the same task. */
  function dress() {
    const on = away();
    if (on) {
      cast.show(null);
      // With the controls the fight's, who stands opposite is the fight's.
      if (!control.captured) {
        if (isBoss()) host.boss?.show(null);
        if (dummy.on) host.dummy(false);
      }
    }
    if (on === inRoom) return;
    inRoom = on;
    const { cam, sync } = o.run();
    if (on) {
      const view = cam.state();
      if (view.shot === "portrait") cam.setShot("full");
      else cam.release();
      kept = view.near || view.shot === "portrait" ? { item: cast.item.id, view, instead: cam.shot } : null;
    } else {
      const back = kept?.instead === cam.shot ? kept : null;
      if (back?.item === cast.item.id) cam.restore(back.view);
      else if (back?.view.shot === "portrait") cam.setShot("portrait");
      else cam.release();
    }
    sync();
    if (!on && !o.stage.workshop()) {
      cast.show(cast.item);
      if (isBoss()) host.boss?.show(cast.item.id);
      else if (dummy.on) host.dummy(true);
    }
    o.stage.clean();
    o.stage.cut();
  }
  // Its code loads on the first enter, never before.
  let practiceRun: Promise<{ enter(): Promise<void>; leave(): Promise<void>; face(kind: Opponent): void }> | null = null;
  const practiceLoad = () =>
    (practiceRun ??= practiceChunk().then((m) =>
      m.practice({
        stage: session.stage!,
        practice: practice!,
        // Its bar takes the transport row while it has the controls.
        shell: sh.transport,
        ...o.run(),
        item: () => cast.item.id,
        choose: (id) => o.open.choose(cast.find(id)!),
        against: () => against.peek(),
        // The item on stage fights as itself when the project has a fighter of the same id: its stand lends the
        // loaded character (apps/studio/vrm-stand.ts lend()) and the project's builder makes the fighter of it.
        async prepareFighter() {
          const fighter = playable.get(cast.item.id)
          if (!fighter?.fighter || !own()) return undefined
          const {entry,stand,fighter: duel} = fighter
          const [ok,build] = await Promise.all([stand.load(),duel.build()])
          if (!ok) {
            toast(t("In Project, import exactly {file}, save, then open {name} again.", { file: entry.file ?? "", name: entry.name }), onlyLook() ? {} : { action: { label: t("Open Assets"), run: () => void commands.run("project.edit") } })
            return null
          }
          return () => {
            let made: ReturnType<typeof build> | undefined
            made = build(stand.lend(() => made?.now() ?? { name: "" }))
            return made
          }
        },
      }),
    ).catch((e) => {
      practiceRun = null;
      throw e;
    }));
  const api = {
    // Studio v3 B2: the fight loads first if the page has not; then the Phòng tập opens while the cover is still up, so
    // what it shows (the HUD) is composited behind the cover before it goes.
    enter: () => {
      if (!practice) return Promise.reject(new Error("project " + session.project.id + " has no practice capability"));
      let entered = false;
      const go = () => practiceLoad().then((p) => ((entered = true), p.enter()));
      return o.open.needFight(() => go().then(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))).then(() => (entered ? undefined : go()));
    },
    leave: () => (control.captured ? practiceLoad().then((p) => p.leave()) : Promise.resolve()),
    on: control.on,
    get captured() {
      return control.captured;
    },
  };

  /** Âm lượng, the one layer the fight leaves within reach; open before the fight, it waits under it. */
  const volume = () => sh.pop("audio");
  let before = false;
  control.on((on) => void (before = on && !!volume()?.shown));
  function closeVolume() {
    const open = !!volume()?.shown;
    if (open) volume()!.set(false);
    return open;
  }
  const keys = (undraft: () => boolean): Command[] => [
    // The Phòng tập (G5): every key is the fight's but Esc (and M, C).
    // T in the fight: the next opponent (Studio Demo: stands still, or fights back). The card and the key are one choice.
    { id: "practice.swap", title: t("Change the opponent in the fight"), group: t("Training room"), keys: ["T"], scope: "captured", enabled: () => control.captured && OPPONENTS.length > 1, run: () => void fire("practice.opponent", OPPONENTS[(OPPONENTS.findIndex(([id]) => id === against.peek()) + 1) % OPPONENTS.length][0]) },
    // Esc takes what was opened last, as everywhere: Âm lượng opened in the fight, then the fight. The bar's button (`now`)
    // leaves at once.
    { id: "practice.leave", title: t("Leave control"), group: t("Training room"), keys: ["Escape"], scope: "captured", enabled: () => control.captured, run: (now) => (now !== true && (undraft() || (!before && closeVolume())) ? undefined : api.leave()) },
  ];
  const list: Command[] = [
    { id: "practice.enter", title: t("Enter the fight (direct control)"), group: t("Training room"), enabled: () => !!practice, why: () => o.open.why(), run: () => api.enter() },
    // Studio v3 W7: the opponent is kept from the Phòng tập's browser to the fight; with the controls the fight's, it
    // faces the fight at once (the captured bar's chips run this too). Choosing it loads nothing.
    {
      id: "practice.opponent",
      title: t("Choose the opponent in the Training room"),
      group: t("Training room"),
      run(kind) {
        if (!isOpponent(OPPONENTS, kind)) return;
        against.set(kind);
        keepRoom();
        if (control.captured) return practiceLoad().then((p) => p.face(kind));
      },
    },
    {
      id: "practice.hud",
      title: t("Show or hide the fight HUD in the Training room"),
      group: t("Training room"),
      run(on) {
        const now = typeof on === "boolean" ? on : !hudShown.peek();
        hudShown.set(now);
        keepRoom();
      },
    },
    ...(practice?.fighters ?? []).map(f=>({id:f.command,title:t("Put {name} on stage", { name: f.name }),group:t("Training room"),enabled:()=>!missing.peek().includes(f.id),why:()=>lacks(f.id),run:()=>{standIn.set(false);o.open.choose(cast.find(f.id)!)}})),
    { id: "practice.standIn", title: t("Put the stand-in fighter on stage"), group: t("Training room"), enabled: () => !!practice, why: () => o.open.why(), run: () => (standIn.set(true), sh.ws.peek() === "arena" ? dress() : o.open.workspace("arena")) },
  ];
  return {
    /** The stand-in has the stage and the item is put away. */
    on: () => inRoom,
    dress,
    /** The HUD as workspace `id` has it. */
    hud: (id: WorkspaceId) => hudOnPage(id === "arena" && hudShown.peek()),
    /** Another item came on stage: it fights as itself when it can. */
    own: () => standIn.set(false),
    /** Who stands on the stage in place of the item ("" for nobody), for a note's words. */
    instead: () => (away() ? STAND_IN.name : ""),
    opponents: OPPONENTS,
    /** The fight's own keys, for the guide: those of who fights, those of the fight, then the project's fight buttons that
     *  have one. */
    fightKeys(): [key: string, what: string][] {
      if (!practice) return [];
      const id = roomFighter.peek(),
        buttons = session.caps.controls?.list ?? [];
      return [
        [fighterOf.get(id)?.name ?? STAND_IN.name, keysOf(practice.fighters, id)],
        ...(practice.keys ?? []).map(([key, what]): [string, string] => [key, what]),
        ...buttons.flatMap((c): [string, string][] => (c.kind === "action" && c.place === "practice" && c.key ? [[c.key, c.label]] : [])),
      ];
    },
    api,
    keys,
    commands: list,
  };
}
