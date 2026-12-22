// Studio v3 N1: the shared stage's mode in every workspace (apps/studio/stagekit/) and the Phòng tập's test backdrops,
// taken out of apps/studio/studio.ts (U4.2).
// Every item opens on the shared stage, in the mode its workspace last had (Sáng, or Tối for the VFX library at first).
// Only the Phòng tập picks another backdrop (Sân thủy mặc, Đấu trường cũ); leaving it brings the stage back.
import { t } from "../lang";
import { isStageKey } from "../stage";
import { modeLabel, type StageMode } from "../stagekit";
import { fixedArena } from "../state";
import { button } from "../ui/button";
import type { Command } from "../ui/commands";
import { h } from "../ui/dom";
import { pressed } from "../ui/field";
import { history } from "../ui/history";
import { signal } from "../ui/store";
import { onTheme, themeShown } from "../ui/theme";
import { projectKey } from "../project/storage";
import type { WorkspaceId } from "../workspaces";
import type { Stage } from "./parts";

export function stageModes(o: {
  stage: Stage;
  /** The workspace that shows. */
  ws(): WorkspaceId;
  /** The item stands for the new stage (its height, its floor). */
  clean(): void;
  /** The buttons and the address follow. */
  sync(): void;
}) {
  const { stage } = o;
  // Studio v2 A1: the three arenas (apps/studio/arenas/), keys 1 2 3. Their commands: arena.neutral, arena.ink, arena.legacy.
  // Studio v3 N1: a test backdrop is the Phòng tập's; everywhere the shared stage's two modes, Sáng and Tối (command
  // arena.ground), remembered per workspace. Studio v3 W7: the arena row is in the Phòng tập's browser (arenas/practice-panel.ts).
  const arenaCommand = (id: string) => "arena." + id.split("-")[0];
  const backdrop = h("div", { data: { hook: "backdrop" }, class: "chips st-backdrop", role: "group", "aria-label": t("The Training room's test backdrop") });
  for (const a of stage.book.list) {
    backdrop.append(button({ variant: "bare", cmd: arenaCommand(a.id), attrs: { data: { arena: a.id }, title: t("{label} (key {key})", { label: a.label, key: a.key }) } }, a.label, h("kbd", { class: "ml-1.5 inline-block px-1 align-[1px] font-mono text-xs text-dim [.on>&]:text-current" }, a.key)));
  }
  const stageMode = h("div", { class: "chips st-stagemode", role: "group", "aria-label": t("Shared stage") });
  const modeButtons = new Map<StageMode, HTMLButtonElement>();
  for (const m of ["light", "dark"] as const) {
    const b = button({ variant: "bare", cmd: "arena.ground", args: m, attrs: { data: { ground: m }, title: t("Shared stage: {m}", { m: modeLabel(m) }) } }, modeLabel(m));
    modeButtons.set(m, b);
    stageMode.append(b);
  }
  // UX14: the stage takes the interface's theme (off by default).
  const FOLLOW = projectKey("stageTheme");
  const follows = signal((() => {
    try {
      return localStorage.getItem(FOLLOW) === "1";
    } catch {
      return false;
    }
  })());
  const followButton = button({ variant: "bare", cmd: "arena.follow", attrs: { title: t("The backdrop follows the theme: light with the light theme, dark with the dark one") } }, t("Follow the theme"));
  stageMode.append(followButton);
  /** An arena by its id, its old name ("studio", "arena") or a note's key (apps/studio/stage.ts); false if unknown. */
  function setArena(to: string) {
    if (!stage.set(to)) return false;
    o.clean();
    o.sync();
    return true;
  }
  /** The same, by hand (a button, a key, a command): the history takes it back to the arena before (Studio v2 L6). */
  function pickArena(to: string) {
    const was = stage.key;
    if (!setArena(to)) return false;
    const now = stage.key;
    if (now !== was) history.push({ label: t("{label} stage", { label: stage.book.current.label }), by: "workspace", undo: () => setArena(was), redo: () => setArena(now) });
    remember();
    return true;
  }
  const STAGE_MEMORY = projectKey("stage");
  const stageMemory: Partial<Record<WorkspaceId, string>> = (() => {
    try {
      return JSON.parse(localStorage.getItem(STAGE_MEMORY) ?? "{}") ?? {};
    } catch {
      return {};
    }
  })();
  const knownKey = (k: string) => k === "studio" || k === "arena" || stage.ids.includes(k.split(":")[0]);
  /** UX14, "Theo giao diện" (command arena.follow): the shared stage has the mode of the interface's theme in every
   *  workspace; what each workspace had is kept for when it is off again. Kept in this browser per project. */
  const themeStage = () => (themeShown() === "light" ? "studio" : "neutral-grid:dark");
  function setFollows(on: boolean) {
    follows.set(on);
    try {
      if (on) localStorage.setItem(FOLLOW, "1");
      else localStorage.removeItem(FOLLOW);
    } catch {
      // A page without storage forgets on reload.
    }
  }
  onTheme(() => {
    if (!follows.peek() || stage.arena !== "neutral-grid") return;
    stage.set(themeStage());
    o.sync();
  });
  /** The key a workspace opens on. */
  function stageFor(ws: WorkspaceId) {
    const k = stageMemory[ws];
    if (follows.peek() && !(ws === "arena" && k && knownKey(k) && !isStageKey(k))) return themeStage();
    if (k && (ws === "arena" ? knownKey(k) : isStageKey(k))) return k;
    return fixedArena(ws);
  }
  /** What `to` may be here: anything in the Phòng tập, else the stage (in the mode `to` asks, if any). */
  const allowedKey = (to: string) => (o.ws() === "arena" || isStageKey(to) ? to : stageFor(o.ws()));
  /** Keep what this workspace shows. */
  function remember() {
    if (follows.peek() && isStageKey(stage.key)) {
      // The Phòng tập is off its test backdrop; elsewhere the mode is the theme's, not the workspace's.
      if (o.ws() === "arena") delete stageMemory.arena;
      else return;
    } else stageMemory[o.ws()] = stage.key;
    try {
      localStorage.setItem(STAGE_MEMORY, JSON.stringify(stageMemory));
    } catch {
      // A page without storage forgets on reload.
    }
  }
  /** Outside the Phòng tập an item stands on the shared stage (choose() cleans up after). */
  function sharedStage() {
    if (o.ws() !== "arena" && stage.arena !== "neutral-grid") stage.set(stageFor(o.ws()));
  }
  /** The two rows show the stage as it is. */
  function draw() {
    for (const b of backdrop.querySelectorAll<HTMLElement>("[data-arena]")) pressed(b, b.dataset.arena === stage.arena);
    stageMode.hidden = stage.arena !== "neutral-grid";
    for (const [m, b] of modeButtons) pressed(b, !follows() && stage.book.groundOf === m);
    pressed(followButton, follows());
  }
  const list: Command[] = [
    // Studio U0.7: the old name goes through the same rule as a note or a link, so "arena" (Đấu trường cũ) is only taken
    // in the Phòng tập; elsewhere it gives the workspace's stage.
    { id: "scene.backdrop", title: t("Studio ground or arena (the stage's old names)"), group: t("Scene"), run: (b) => (b === "studio" || b === "arena") && pickArena(allowedKey(b)) },
    // Studio v3 N1: a test backdrop is the Phòng tập's; elsewhere every item stands on the shared stage.
    ...stage.book.list.map((a) => ({ id: arenaCommand(a.id), title: t("{label} stage", { label: a.label }), group: t("Stage"), keys: [a.key], enabled: () => o.ws() === "arena", why: () => t("a test backdrop is chosen only in the Training room"), run: () => pickArena(a.id) })),
    {
      id: "arena.ground",
      title: t("Shared stage: Light or Dark", "command"),
      group: t("Stage"),
      enabled: () => stage.arena === "neutral-grid",
      why: () => t("only the shared stage has two modes"),
      run(g) {
        const was = stage.book.groundOf,
          now = g === "light" || g === "dark" ? g : was === "dark" ? "light" : "dark";
        const followed = follows.peek();
        const set = (to: typeof now, on = false) => (setFollows(on), stage.ground(to), remember(), o.sync());
        set(now);
        if (now !== was || followed) history.push({ label: t("{now} stage", { now: modeLabel(now) }), by: "workspace", undo: () => set(was, followed), redo: () => set(now) });
      },
    },
    {
      id: "arena.follow",
      title: t("Backdrop follows the theme (light or dark)"),
      group: t("Stage"),
      run(on) {
        const now = typeof on === "boolean" ? on : !follows.peek();
        const set = (to: boolean) => {
          if (to) remember();
          setFollows(to);
          const k = stageFor(o.ws());
          if (stage.arena === "neutral-grid" && stage.key !== k && isStageKey(k)) stage.set(k);
          o.sync();
        };
        if (now === follows.peek()) return;
        set(now);
        history.push({ label: now ? t("The backdrop follows the theme") : t("The backdrop is set on its own"), by: "workspace", undo: () => set(!now), redo: () => set(now) });
      },
    },
  ];
  return {
    /** The Phòng tập's row of test backdrops. */
    backdrop,
    /** Sáng and Tối, in the Cảnh layer. */
    modeRow: stageMode,
    draw,
    setArena,
    stageFor,
    allowedKey,
    remember,
    sharedStage,
    /** What each workspace had last, for __studio.stage(). */
    memory: () => ({ ...stageMemory }),
    commands: list,
  };
}
