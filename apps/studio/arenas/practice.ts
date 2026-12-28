// Studio v2 G5: the Phòng tập. Loaded on its first use (the "Phòng tập" button, `?practice`, `__studio.practice.enter()`);
// enter() hands the keyboard, the mouse and the camera to the fight, leave() (Esc or "Thoát điều khiển") gives the Studio
// back its item, clip, time, speed, loop, "Tại chỗ", looped VFX row and camera as they were. What happens in the fight
// on the way in and out (its stance, who fights, who stands opposite) is the project's: practice.enter() and leave()
// (packages/project-api/practice.ts). This file keeps the shell's side: its state, its camera, the capture and the bar.
// Studio v2 L7: what the Studio was is its StudioState (apps/studio/state.ts): snapshot() on the way in, restore() on
// the way out. Kept beside it: the fighter's ground position (the fight's, not the Studio's) and the VFX row that
// played again and again.
import { t } from "../lang";
import type { CameraFrame, ProjectStage } from "../../../packages/project-api";
import type { PracticeCapability, PracticeFighter } from "../../../packages/project-api/practice";
import type { studioCamera } from "../camera";
import type { timeline } from "../timeline";
import type { StudioState } from "../state";
import { hands } from "./hands";
import { mode } from "./mode";

import { h } from "../ui/dom";
import { button } from "../ui/button";
import { keysOf, type Opponent } from "./practice-panel";

export interface PracticeCtx {
  /** The project's stage and its practice capability (the Phòng tập loads only with one). */
  stage: ProjectStage;
  practice: PracticeCapability;
  shell: HTMLElement;
  cam: ReturnType<typeof studioCamera>;
  tl: ReturnType<typeof timeline>;
  /** The Studio's camera frame and its per-frame hook (which keeps running here). */
  frame: CameraFrame;
  each: (raw: number) => number;
  now(): { name: string; t?: number };
  item(): string;
  choose(id: string): void;
  /** The VFX row that plays again and again; loop(id) sets it and plays it, loop(null) stops every row. */
  looped(): string | null;
  loop(id: string | null): void;
  sync(): void;
  /** The Studio's state now, and back to one (apps/studio/state.ts). */
  snapshot(): StudioState;
  restore(s: Partial<StudioState>): Promise<unknown>;
  /** Studio v3 W7: the opponent the Phòng tập's browser keeps (apps/studio/arenas/practice-panel.ts). */
  against(): Opponent;
  prepareFighter(): Promise<(() => PracticeFighter) | null | undefined>;
}

export function practice(c: PracticeCtx) {
  const { practice, stage, tl, cam } = c,
    host = practice.host,
    root = document.documentElement;
  /** `from`: the button the keyboard was on on the way in; none after a click, which leaves the focus on the stage. */
  let saved: { state: StudioState; looped: string | null; pos: number[]; from: HTMLElement | null } | null = null;

  const bar = document.createElement("div");
  bar.className = "st-hands mx-auto flex items-center gap-3";
  bar.dataset.hook = "practice-bar";
  bar.hidden = true;
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", t("Training room"));
  const chips = h("div", { class: "flex gap-1", role: "group", "aria-label": t("Opponent"), title: t("The T key changes the opponent") });
  for (const [kind, label, title] of practice.opponents) {
    // Studio v2 L1: commands of apps/studio/mount/room.ts (practice.opponent, practice.leave).
    chips.append(button({ variant: "outline", size: "sm", cmd: "practice.opponent", args: kind, attrs: { title, data: { opponent: kind } } }, label));
  }
  const out = button({ variant: "outline", size: "sm", cmd: "practice.leave", args: true, attrs: { title: t("Give the keyboard, mouse and camera back to the Studio (Esc)"), data: { act: "leave" } } }, t("Leave control "), h("kbd", null, "Esc"));
  // The browser that says them is folded away in the fight: a narrow window breaks this line in two, never the buttons.
  // The row is 40 px high, two lines and no more: under 940 px what is said elsewhere (the room's name on the rail, the T
  // key in the hint of the two opponents) makes room for it, and the hint has what still does not fit.
  const NARROW = " @max-[940px]/transport:hidden";
  const help = h("span", { class: "mr-2" }),
    keys = h("p", { data: { hook: "practice-keys" }, class: "m-0 line-clamp-2 min-w-0 text-xs text-dim" }, help, ...(practice.keys ?? []).flatMap(([key, what]) => [" ", h("span", { class: "mr-2 whitespace-nowrap" }, h("kbd", null, key), " " + what)]));
  bar.append(h("strong", { class: "flex-none" + NARROW }, t("Training room")), keys, chips, h("span", { class: "flex-none text-xs text-dim" + NARROW }, t("Key "), h("kbd", null, "T"), t(" changes the opponent")), out);
  c.shell.append(bar);

  /** Show who stands opposite; `tell` hands it to the fight too (a pick while the controls are the fight's). */
  function face(kind: Opponent, tell = false) {
    if (tell) host.opponent(kind);
    for (const b of chips.children) (b as HTMLElement).setAttribute("aria-pressed", String((b as HTMLElement).dataset.opponent === kind));
  }

  async function enter() {
    if (mode.captured) return;
    const from = document.querySelector<HTMLElement>(":focus-visible");
    const original=c.item()
    const start=await c.prepareFighter()
    // Whoever plays a moveset gives the stage back first: what is kept below is how the page had it.
    if (hands.who === "set") await hands.leave();
    if (mode.captured || start===null || c.item()!==original) return
    saved = { state: c.snapshot(), looped: c.looped(), pos: host.pos.toArray(), from };
    // A fighter of the project's own (a character it can fight with, on stage) or the project's stand-in; the project
    // stands it clean, puts it on and faces the opponent kept in the browser (which takes a boss out of boss mode).
    c.loop(null);
    tl.setSpeed(1);
    tl.setLoop(false);
    tl.setStill(false);
    tl.reset();
    const against = c.against();
    practice.enter({ fighter: start ?? undefined, opponent: against });
    cam.detach();
    stage.view(null, c.each);
    face(against);
    help.textContent = keysOf(practice.fighters, start ? original : "");
    keys.title = keys.textContent!.replace(/\s+/g, " ").trim();
    mode.set(true);
    // Studio v2 G8: the fight's keys and mouse listen only from here to leave() (fight/input.ts).
    practice.capture(true);
    root.classList.add("studio-practice");
    bar.hidden = false;
  }

  async function leave() {
    const s = saved;
    if (!mode.captured || !s) return;
    saved = null;
    practice.leave();
    mode.set(false);
    // The workspace of before, or the one just picked on the rail (apps/studio/mount/router.ts), where the item is back
    // with its view (apps/studio/mount/room.ts dress()).
    const to = c.snapshot().ws,
      back = cam.state();
    practice.capture(false);
    root.classList.remove("studio-practice");
    bar.hidden = true;
    stage.view(c.frame, c.each);
    cam.attach();
    c.choose(s.state.item);
    // "Tại chỗ" last, after the position: it holds the fighter where she stands then.
    const { still, ws, arena, tab, dock, ...rest } = s.state;
    // Another workspace keeps its own stage and tabs, and opens once more: choosing the item leaves Xưởng nhân vật.
    await c.restore({ ...rest, ...(to === ws && { ws, arena, tab, dock }), still: false });
    if (to !== ws) {
      // The view the fight began with is the stand-in's, who is gone there.
      if (ws === "arena") cam.restore(back);
      await c.restore({ ws: to });
    }
    if (s.looped) c.loop(s.looped);
    host.pos.fromArray(s.pos);
    tl.setStill(still);
    cam.cut();
    c.sync();
    // The panels folded for the fight took the focus with them: back to the button, as a closed dialog does. In another
    // workspace it is not on screen, and the focus stays where it is.
    if (document.activeElement === document.body) s.from?.focus();
  }

  return { enter, leave, face: (kind: Opponent) => face(kind, true) };
}
