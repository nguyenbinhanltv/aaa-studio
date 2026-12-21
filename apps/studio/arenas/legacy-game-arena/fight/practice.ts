// Studio v2 G5: the Phòng tập. Loaded on its first use (the "Phòng tập" button, `?practice`, `__studio.practice.enter()`);
// enter() hands the keyboard, the mouse and the camera to the fight, leave() (Esc or "Thoát điều khiển") gives the Studio
// back its item, clip, time, speed, loop, "Tại chỗ", looped VFX row and camera as they were.
// Studio v2 L7: what the Studio was is its StudioState (apps/studio/state.ts): snapshot() on the way in, restore() on
// the way out. Kept beside it: the fighter's ground position (the fight's, not the Studio's) and the VFX row that
// played again and again.
import "../../arenas.css";
import type { StudioHost } from "../../../studio";
import type { YenFighter } from "../../../../../projects/studio-demo/content/practice/ta-hoi-yen";
import type { studioCamera } from "../../../camera";
import type { timeline } from "../../../timeline";
import type { StudioState } from "../../../state";
import { mode } from "../../mode";
import { attach, detach } from "./input";
import { h } from "../../../ui/dom";
import { button } from "../../../ui/button";
import { OPPONENTS, type Opponent } from "../../practice-panel";

export interface PracticeCtx {
  host: StudioHost;
  shell: HTMLElement;
  cam: ReturnType<typeof studioCamera>;
  tl: ReturnType<typeof timeline>;
  /** The Studio's camera frame and its per-frame hook (which keeps running here). */
  frame: NonNullable<Parameters<StudioHost["view"]>[0]>;
  each: Parameters<StudioHost["view"]>[1];
  now(): { name: string; t?: number };
  item(): string;
  choose(id: string): void;
  /** The VFX row that plays again and again; loop(id) sets it and plays it, loop(null) stops every row. */
  looped(): string | null;
  loop(id: string | null): void;
  sync(): void;
  /** The Studio's state now, and back to one (apps/studio/state.ts). */
  snapshot(): StudioState;
  restore(s: StudioState): Promise<unknown>;
  /** Studio v3 W7: the opponent the Phòng tập's browser keeps (apps/studio/arenas/practice-panel.ts). */
  against(): Opponent;
  prepareYen(): Promise<(() => YenFighter) | null>;
}

export function practice(c: PracticeCtx) {
  const { host, tl, cam } = c,
    root = document.documentElement;
  let saved: { state: StudioState; looped: string | null; pos: number[] } | null = null;

  const bar = document.createElement("div");
  bar.className = "st-practice";
  bar.hidden = true;
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", "Phòng tập");
  const chips = h("div", { class: "chips" });
  for (const [kind, label, title] of OPPONENTS) {
    // Studio v2 L1: commands of apps/studio/studio.ts (practice.opponent, practice.leave).
    chips.append(button({ variant: "bare", cmd: "practice.opponent", args: kind, attrs: { title, data: { opponent: kind } } }, label));
  }
  const out = button({ variant: "bare", cmd: "practice.leave", attrs: { title: "Trả bàn phím, chuột và camera cho Studio (Esc)", data: { act: "leave" } } }, "Thoát điều khiển ", h("kbd", null, "Esc"));
  bar.append(h("strong", null, "Phòng tập"), chips, out);
  c.shell.append(bar);

  function face(kind: Opponent) {
    host.opponent(kind);
    for (const b of chips.children) (b as HTMLElement).setAttribute("aria-pressed", String((b as HTMLElement).dataset.opponent === kind));
  }

  async function enter() {
    if (mode.captured) return;
    const yen = c.item() === "ta-hoi-yen";
    const start = yen ? await c.prepareYen() : null;
    if (mode.captured || (yen && (!start || c.item() !== "ta-hoi-yen"))) return;
    saved = { state: c.snapshot(), looped: c.looped(), pos: host.pos.toArray() };
    // Tạ Hồi Yến fights as herself; any other item hands the controls to the stand-in (since 2026-12-21, which is no
    // item) whatever is on stage. The opponent below takes the boss out of boss mode.
    c.loop(null);
    tl.setSpeed(1);
    tl.setLoop(false);
    tl.setStill(false);
    tl.reset();
    host.preview("idle");
    host.settle();
    if (start) host.fighter(start());
    cam.detach();
    host.view(null, c.each);
    face(c.against());
    mode.set(true);
    // Studio v2 G8: the fight's keys and mouse listen only from here to leave() (fight/input.ts).
    attach();
    root.classList.add("studio-practice");
    bar.hidden = false;
  }

  async function leave() {
    const s = saved;
    if (!mode.captured || !s) return;
    saved = null;
    if (s.state.item === "ta-hoi-yen") host.fighter(null);
    mode.set(false);
    detach();
    root.classList.remove("studio-practice");
    bar.hidden = true;
    host.opponent(null);
    host.settle();
    host.view(c.frame, c.each);
    cam.attach();
    c.choose(s.state.item);
    // "Tại chỗ" last, after the position: it holds the fighter where she stands then.
    const { still, ...rest } = s.state;
    await c.restore({ ...rest, still: false });
    if (s.looped) c.loop(s.looped);
    host.pos.fromArray(s.pos);
    tl.setStill(still);
    cam.cut();
    c.sync();
  }

  return { enter, leave, face };
}
