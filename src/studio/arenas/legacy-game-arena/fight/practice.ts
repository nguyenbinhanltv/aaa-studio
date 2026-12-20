// Studio v2 G5: the Phòng tập. Loaded on its first use (the "Phòng tập" button, `?practice`, `__studio.practice.enter()`);
// enter() hands the keyboard, the mouse and the camera to the fight, leave() (Esc or "Thoát điều khiển") gives the Studio
// back its item, clip, time, speed, loop, "Tại chỗ", looped VFX row and camera as they were.
// Studio v2 L7: what the Studio was is its StudioState (src/studio/state.ts): snapshot() on the way in, restore() on
// the way out. Kept beside it: the fighter's ground position (the fight's, not the Studio's) and the VFX row that
// played again and again.
import "../../arenas.css";
import type { StudioHost } from "../../../studio";
import type { studioCamera } from "../../../camera";
import type { timeline } from "../../../timeline";
import type { StudioState } from "../../../state";
import { mode } from "../../mode";
import { attach, detach } from "./input";
import { h } from "../../../ui/dom";
import { button } from "../../../ui/button";

type Opponent = "dummy" | "tacet" | "fox";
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
  /** The Studio's state now, and back to one (src/studio/state.ts). */
  snapshot(): StudioState;
  restore(s: StudioState): Promise<unknown>;
}

const OPPONENTS: [Opponent, string, string][] = [
  ["dummy", "Hình nộm", "Tacet Construct đứng trước mặt, không đánh trả, không gục"],
  ["tacet", "Tacet đánh trả", "Tacet Construct đánh trả: báo trước vàng thì đỡ, đỏ thì né"],
  ["fox", "Suhsin", "Suhsin pha một đánh trả"],
];

export function practice(c: PracticeCtx) {
  const { host, tl, cam } = c,
    root = document.documentElement;
  let saved: { state: StudioState; looped: string | null; pos: number[] } | null = null;
  let against: Opponent = "dummy";

  const bar = document.createElement("div");
  bar.className = "st-practice";
  bar.hidden = true;
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", "Phòng tập");
  const chips = h("div", { class: "chips" });
  for (const [kind, label, title] of OPPONENTS) {
    // Suhsin comes with Rin's half of the page (plan D1), and only when the page loaded her (Studio v2 G9b).
    if (kind === "fox" && !(host.rin && host.items.fox)) continue;
    // Studio v2 L1: commands of src/studio/studio.ts (practice.opponent, practice.leave).
    chips.append(button({ variant: "bare", cmd: "practice.opponent", args: kind, attrs: { title, data: { opponent: kind } } }, label));
  }
  const out = button({ variant: "bare", cmd: "practice.leave", attrs: { title: "Trả bàn phím, chuột và camera cho Studio (Esc)", data: { act: "leave" } } }, "Thoát điều khiển ", h("kbd", null, "Esc"));
  bar.append(h("strong", null, "Phòng tập"), chips, out);
  c.shell.append(bar);

  function face(kind: Opponent) {
    against = kind;
    host.opponent(kind);
    for (const b of chips.children) (b as HTMLElement).setAttribute("aria-pressed", String((b as HTMLElement).dataset.opponent === kind));
  }

  function enter() {
    if (mode.captured) return;
    saved = { state: c.snapshot(), looped: c.looped(), pos: host.pos.toArray() };
    // The fighter who is out; a boss, weapon or cutscene item hands the stage to them.
    const fighter = host.active() ? "qing" : "rin";
    if (saved.state.item !== fighter) c.choose(fighter);
    c.loop(null);
    tl.setSpeed(1);
    tl.setLoop(false);
    tl.setStill(false);
    tl.reset();
    host.preview("idle");
    host.settle();
    cam.detach();
    host.view(null, c.each);
    face(against);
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
