// Studio v2 G5: the Phòng tập. Loaded on its first use (the "Phòng tập" button, `?practice`, `__studio.practice.enter()`);
// enter() hands the keyboard, the mouse and the camera to the fight, leave() (Esc or "Thoát điều khiển") gives the Studio
// back its item, clip, time, speed, loop, "Tại chỗ", looped VFX row and camera as they were.
import "../../arenas.css";
import type { StudioHost } from "../../../studio";
import type { studioCamera } from "../../../camera";
import type { timeline } from "../../../timeline";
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
}

const OPPONENTS: [Opponent, string, string][] = [
  ["dummy", "Hình nộm", "Tacet Construct đứng trước mặt, không đánh trả, không gục"],
  ["tacet", "Tacet đánh trả", "Tacet Construct đánh trả: báo trước vàng thì đỡ, đỏ thì né"],
  ["fox", "Suhsin", "Suhsin pha một đánh trả"],
];

export function practice(c: PracticeCtx) {
  const { host, tl, cam } = c,
    root = document.documentElement;
  let saved: {
    item: string;
    clip: string | null;
    t?: number;
    stopped: boolean;
    speed: number;
    loop: boolean;
    still: boolean;
    looped: string | null;
    cam: ReturnType<typeof cam.state>;
    pos: number[];
  } | null = null;
  let against: Opponent = "dummy";

  const bar = document.createElement("div");
  bar.className = "st-practice";
  bar.hidden = true;
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", "Phòng tập");
  const chips = h("div", { class: "chips" });
  for (const [kind, label, title] of OPPONENTS) {
    // Suhsin comes with Rin's half of the page (plan D1).
    if (kind === "fox" && !host.rin) continue;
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
    const n = c.now();
    saved = {
      item: c.item(),
      clip: tl.clip,
      t: n.name === tl.clip ? n.t : undefined,
      stopped: tl.stopped,
      speed: tl.speed,
      loop: tl.loop,
      still: tl.still,
      looped: c.looped(),
      cam: cam.state(),
      pos: host.pos.toArray(),
    };
    // The fighter who is out; a boss, weapon or cutscene item hands the stage to them.
    const fighter = host.active() ? "qing" : "rin";
    if (saved.item !== fighter) c.choose(fighter);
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

  function leave() {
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
    c.choose(s.item);
    tl.setSpeed(s.speed);
    tl.setLoop(s.loop);
    if (s.looped) c.loop(s.looped);
    else if (s.clip && tl.pick(s.clip)) {
      if (s.t === undefined) tl.stop(s.stopped);
      else if (s.stopped) tl.seek(s.t);
      else host.seek(s.t);
    }
    host.pos.fromArray(s.pos);
    // After the position: "Tại chỗ" holds the fighter where she stands now.
    tl.setStill(s.still);
    cam.restore(s.cam);
    cam.cut();
    c.sync();
  }

  return { enter, leave, face };
}
