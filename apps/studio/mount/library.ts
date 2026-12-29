// The two library workspaces in the shell, Thư viện VFX and Thư viện SFX; taken out of apps/studio/studio.ts (U4.2).
import { t } from "../lang";
import type { RoomInfo } from "../../../packages/project-api/effects";
import { nothingStays } from "../motions/last";
import type { ProjectSession } from "../project/lifecycle";
import { onlyLook } from "../project/shared";
import type { ClipHost } from "../sfx/onclip";
import type { Clip } from "../timeline";
import { button } from "../ui/button";
import { part, withOwn } from "../ui/chunks";
import { commands, type Command } from "../ui/commands";
import { h } from "../ui/dom";
import { icon } from "../ui/icons";
import { lazyPart } from "../ui/lazy";
import { computed, effect } from "../ui/store";
import { toast } from "../toast";
import { tabName } from "../tabnames";
import { STAGE_ITEM, type WorkspaceId } from "../workspaces";
import type { Player, Shell, Timeline } from "./parts";
import type { PlacedEffects } from "./placed";

const panelChunk = part(() => import("../sfx/panel"));

/** Kéo để xoay, Shift và kéo để dời, Cuộn để zoom: in the status bar while the picture shows; a fight takes only the first,
 *  and a narrow window has no room for the second. */
export function pointerHints() {
  const hints = h("div", { data: { hook: "status-hints" }, class: "st-hints [.pf-open_&]:hidden" });
  for (const [pic, word, where] of [["moveHorizontal", t("Drag to turn"), ""], ["move", t("Shift and drag to move"), "st-hint-stage st-hint-move"], ["zoomIn", t("Scroll to zoom"), "st-hint-stage"]] as const) {
    const s = h("span", { class: where }, word);
    s.prepend(icon(pic));
    hints.append(s);
  }

  return hints;
}

/** A library that was opened from the timeline, for something to put on the clip: the message after that leads back there.
 *  `ready`: a command that is there once the library is. */
function fromTimeline(o: { sh: Pick<Shell, "ws">; setWorkspace(id: WorkspaceId): void }, id: WorkspaceId, ready: string) {
  const { ws } = o.sh;
  let asked: WorkspaceId | null = null,
    /** Takes the message that says what to do away: it is done, or the library is left. */
    told = () => {};
  effect(() => {
    if (ws() !== id) told();
    // Whoever went elsewhere meanwhile did not come from there any more.
    if (ws() !== id && ws() !== asked) asked = null;
  });
  return {
    tell: (text: string) => void (told = toast(text)),
    back() {
      const to = asked;
      told();
      return to && { label: t("Back to the timeline"), run: () => (o.setWorkspace(to), void commands.run("ui.show", "dock:timeline")) };
    },
    /** The library open, with what it can do. */
    async open() {
      asked = ws.peek() === id ? asked : ws.peek();
      o.setWorkspace(id);
      for (let n = 0; n < 1200 && !commands.has(ready) && ws.peek() === id; n++) await new Promise((r) => requestAnimationFrame(r));
      return commands.has(ready) && ws.peek() === id;
    },
  };
}
/** Hold the clip where it is: there what is chosen will begin. The number of that frame. */
function hold(tl: Timeline) {
  tl.seek(tl.at().t ?? 0);
  return Math.round((tl.at().t ?? 0) * tl.fps);
}

export function libraryWorkspace(o: {
  sh: Pick<Shell, "ws" | "section" | "over" | "main" | "mainNow" | "tabs" | "stage">;
  session: Pick<ProjectSession, "caps">;
  /** The reference effects open here (apps/studio/project/capabilities.ts). */
  reference: boolean;
  hints: HTMLElement;
  vfx(): Player | null;
  tl(): Timeline | null;
  /** The item on the stage. */
  item(): string;
  setWorkspace(id: WorkspaceId): void;
}) {
  const { sh, session } = o;
  const { effects } = session.caps;
  const casts = effects?.casts ?? [];
  const ROOMS: RoomInfo[] = [...(effects?.rooms ?? [])];
  if (o.reference) ROOMS.push({
    id: "studio-spells",
    shared: true,
    ready: true,
    title: t("Celestial Arts"),
    topics: t("beam, vortex, swords, abyss, lightning, water arcs"),
    summary: t("{n} moves", { n: 6 }),
    range: "",
    loop: "studio",
  });
  // Studio v3 W6, UX11: the Thư viện VFX: its groups here, the grid of effects and rooms in the main region.
  const libGroups = sh.section(h("section", { class: "sh-panel", data: { pane: "rooms" } }), "rooms");
  const libBack = button({ variant: "secondary", size: "sm", cmd: "lib.grid", attrs: { class: "sh-back pointer-events-auto absolute top-3 left-3 z-2 shadow-float", title: t("Close the effect on view and go back to the grid") } }, icon("grid"), t("Back to the grid"));
  sh.over(libBack);
  let page: HTMLElement | null = null,
    back = false;
  effect(() => {
    libBack.hidden = sh.ws() !== "library" || sh.mainNow() !== null;
    // Back by Esc or by the button, which goes with the picture, the keyboard goes on from the card, as a dialog gives the
    // focus back to what opened it.
    if (back && sh.mainNow() === "library") page?.querySelector<HTMLElement>('[data-hook="thumb-grid"]')?.focus({ preventScroll: true });
    if (sh.mainNow() !== null) back = false;
    // The pointer turns and zooms the picture only while the picture shows.
    o.hints.hidden = sh.mainNow() !== null;
  });
  // The project's fight buttons are in the browser, which a fight folds away: those with a key stand here meanwhile.
  for (const c of session.caps.controls?.list ?? [])
    if (c.kind === "action" && c.place === "practice" && c.key)
      o.hints.append(button({ variant: "ghost", size: "sm", cmd: c.command.id, attrs: { class: "st-hint-fight", title: c.hint } }, c.label, h("kbd", null, c.key)));
  const visit = fromTimeline(o, "library", "lib.placed");
  const noRoom = () => (!o.reference ? t("the project does not use the reference VFX library") : o.item() === STAGE_ITEM ? t("put a model or a character on the stage first") : !o.tl()?.clip ? t("choose a clip first") : nothingStays());
  /** The grid of cards and rooms, once the player is there. */
  function start(vfx: Player, placed: PlacedEffects | null) {
    // The reference cards are the library's: not for whoever only looks.
    return vfx.library({
      main: (page = sh.main("library", t("VFX library"))),
      browser: libGroups,
      inspector: sh.tabs.inspector.pane("effect"),
      shown: computed(() => sh.ws() === "library"),
      casts,
      reference: o.reference,
      placed: async () => placed && (await placed.load()),
      back: visit.back,
      stage: () => sh.stage(true),
    });
  }
  const list: Command[] = [
    {
      id: "vfx.room.open", title: t("Open a test room"), group: "VFX",
      async run(id) {
        if (typeof id !== "string" || !ROOMS.some(r => r.id === id && r.ready)) return;
        o.setWorkspace("library");
        await o.vfx()?.api.open(id);
        if (sh.ws.peek() !== "library") await o.vfx()?.api.close();
      },
    },
    ...casts.map((c): Command => ({
      id: "vfx.cast." + c.id, title: c.title, group: "VFX",
      async run() {
        effects?.unlockAudio?.();
        o.setWorkspace("library");
        await o.vfx()?.api.open(c.id);
        if (sh.ws.peek() !== "library") await o.vfx()?.api.close();
      },
    })),
    {
      id: "lib.grid", title: t("Back to the grid of effects"), group: t("VFX library"),
      enabled: () => sh.ws.peek() === "library", why: () => t("only in the VFX library"),
      // By Esc only from a reference effect: a test room may hold a drawing, which closing it would lose.
      async run(by) {
        const room = o.vfx()?.api.room()?.id;
        if (by === "Escape" && (sh.mainNow.peek() !== null || (room && room !== "vendor"))) return;
        back = true;
        await o.vfx()?.stop();
        sh.stage(false);
      },
    },
    {
      id: "time.effect", title: t("Put an effect at the frame shown"), group: t("Timeline"),
      enabled: () => !noRoom(), why: noRoom,
      async run() {
        const n = hold(o.tl()!);
        if (await visit.open()) visit.tell(t("Choose an effect, then press Place it in the scene: it begins at frame {n}.", { n }));
      },
    },
    {
      id: "time.effectOpen", title: t("The settings of an effect on the timeline"), group: t("Timeline"),
      enabled: () => o.reference, why: () => t("the project does not use the reference VFX library"),
      async run(id) {
        if (typeof id === "string" && (await visit.open())) await commands.run("lib.placed", id);
      },
    },
    { id: "vfx.cast.close", title: t("Close the VFX room"), group: "VFX", run: () => o.vfx()?.api.close() },
    { id: "vfx.vendor", title: t("The reference effects in the room's frame"), group: "VFX", enabled: () => o.reference, why: () => t("the project does not use the reference VFX library"), run: () => o.vfx()?.api.open("vendor") },
  ];
  return { rooms: ROOMS, start, commands: list };
}

export function sfxWorkspace(o: {
  sh: Pick<Shell, "ws" | "section" | "main" | "tabs" | "seen">;
  sounds: ProjectSession["caps"]["audio"];
  own: ProjectSession["own"];
  tl(): Timeline | null;
  clips(): readonly Clip[];
  /** The item on the stage. */
  item(): string;
  setWorkspace(id: WorkspaceId): void;
}) {
  const { sh } = o;
  const visit = fromTimeline(o, "sfx", "sfx.placed");
  const clips: ClipHost = {
    item: o.item,
    clip: () => o.tl()?.current ?? null,
    // While the clip plays, and after it, a sound goes on its first frame.
    frame: () => ((tl) => (tl?.stopped && tl.at().name === tl.clip ? Math.round((tl.at().t ?? 0) * tl.fps) : 0))(o.tl()),
    clips: o.clips,
    play: (name) => void o.tl()?.pick(name),
    back: visit.back,
    toast,
  };
  const none = () => (!o.sounds ? t("the project has no sound") : (onlyLook() ?? (o.tl()?.clip ? nothingStays() : t("choose a clip first"))));
  if (o.sounds)
    o.own(commands.add(
      {
        id: "time.sound", title: t("Put a sound at the frame shown"), group: t("Timeline"), enabled: () => !none(), why: none,
        async run() {
          const n = hold(o.tl()!);
          if (await visit.open()) visit.tell(t("Choose a sound, then press Put on frame {n}.", { n }));
        },
      },
      {
        id: "time.soundOpen", title: t("The settings of a sound on the timeline"), group: t("Timeline"),
        async run(id) {
          if (typeof id === "string" && (await visit.open())) await commands.run("sfx.placed", id);
        },
      },
    ));
  // Studio v3 W5: the Thư viện SFX (apps/studio/sfx/panel.ts), its own chunk, loaded the first time its workspace opens;
  // U1.2: with Thử lại when it does not load (apps/studio/ui/lazy.ts).
  const sfxPane = sh.section(h("section", { class: "sh-panel", data: { pane: "sounds" } }), "sfx");
  const sfxMain = sh.main("sfx", tabName("sound"));
  const shown = computed(() => sh.ws() === "sfx");
  return lazyPart({
    pane: sfxPane,
    shown,
    what: t("the sound library"),
    cmd: "sfx.load",
    group: t("SFX library"),
    // The project's library (its audio capability) comes with the panel's chunk.
    load: () =>
      (o.sounds ? withOwn(panelChunk(), o.sounds.sounds()) : Promise.reject(new Error(t("the project has no sound")))).then(([m, library]) =>
        m.sfxLibrary({ browser: sfxPane, listed: sh.seen("browser"), inspector: sh.tabs.inspector.pane("sound"), main: sfxMain, library, clips, shown, own: o.own }),
      ),
  });
}
