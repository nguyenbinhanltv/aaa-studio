// Studio timeline (step 4): the clip list of the fighter on the stage, a
// scrub bar with frame steps, speed, loop and "in place", and ticks where the
// clip swings, hits or cuts.
import { bind, commands } from "./ui/commands";
import { icon, setIcon } from "./ui/icons";
const FPS = 30;

export interface Clip {
  name: string;
  dur: number;
  /** What the list calls it, when not by its name. */
  label?: string;
  /** Heading it stands under in the list. */
  group?: string;
  /** Seconds into it: blows landing, the blade moving, camera cuts. */
  hits?: number[];
  swings?: [from: number, to: number][];
  cuts?: number[];
  /** Seconds into it from which the next move may start (src/studio/ticks.ts). */
  cancel?: number;
  /** Each hit's hit-stop: when it lands and how long the fight freezes, in seconds. */
  stops?: [at: number, long: number][];
  /** The effect cues of the clip's events (seconds, kind), as the game fires them. */
  cues?: [at: number, kind: string][];
  /** Named beats of a long move (src/studio/ticks.ts), drawn as labelled ticks. */
  phases?: [at: number, label: string][];
  /** The clip's own frame rate (Studio v2 V1 adds the field; L5 fills it and shows it). */
  fps?: number;
}
export interface TimelineHost {
  /** The clips on the list, in its order. */
  clips(): Clip[];
  /** Start a clip from its first frame. */
  play(name: string): void;
  /** A clip the list leaves out (an old note's). */
  hidden(name: string): Clip | undefined;
  /** A cutscene: plays once unless told to loop, and stops on its last frame. */
  scene(): boolean;
  /** It has reached that frame. */
  over(): boolean;
  /** What is playing: name, seconds in, length (none for loops and gait). */
  now(): { name: string; t?: number; dur?: number };
  /** Move the playing clip to `t` seconds. */
  seek(t: number): void;
  rate(r?: number): number;
  /** Hold the fighter on the spot (no root motion). */
  inPlace(on: boolean): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

export function timeline(host: TimelineHost, list: HTMLElement, bar: HTMLElement) {
  let clip: Clip | null = null,
    speed = 1,
    stopped = false,
    loop = true,
    loopScene = false,
    still = true,
    filter = "";

  // ---- Clip list ------------------------------------------------------------
  const search = el("input", "st-search");
  search.placeholder = "Tìm clip…";
  search.oninput = () => {
    filter = search.value.toLowerCase();
    drawList();
  };
  search.onkeydown = (e) => e.stopPropagation();
  const rows = el("div", "st-clips");
  list.prepend(search, rows);
  const shown = () => host.clips().filter((c) => !filter || (c.name + " " + (c.label ?? "")).toLowerCase().includes(filter));
  function drawList() {
    rows.replaceChildren();
    let group = "";
    for (const c of shown()) {
      if (c.group && c.group !== group) rows.append(el("h4", "st-clipgroup", (group = c.group)));
      const b = el("button", "st-clip");
      b.dataset.clip = c.name;
      b.append(el("span", "", c.label ?? c.name.replace(/_/g, " ")), el("em", "", c.dur.toFixed(2) + " s · " + Math.round(c.dur * FPS) + "f"));
      b.classList.toggle("on", clip?.name === c.name);
      bind(b, "clip.play", c.name);
      rows.append(b);
    }
  }

  // ---- Bar ------------------------------------------------------------------
  const play = el("button", "st-tl-play"),
    back = el("button"),
    fwd = el("button"),
    scrub = el("input", "st-scrub"),
    label = el("span", "st-tl-time", "—"),
    speeds = el("div", "st-tl-speed"),
    loopB = el("button"),
    stillB = el("button");
  // On a narrow window only the icon shows (studio.css).
  for (const [b, pic, word, what] of [
    [loopB, "repeat", "Lặp", "Lặp lại clip"],
    [stillB, "inPlace", "Tại chỗ", "Giữ nhân vật đứng yên một chỗ"],
  ] as const) {
    b.append(icon(pic), el("span", "st-word", word));
    b.title = what;
    b.setAttribute("aria-label", what);
  }
  play.dataset.act = "play";
  back.dataset.act = "back";
  fwd.dataset.act = "fwd";
  loopB.dataset.act = "loop";
  stillB.dataset.act = "still";
  back.title = "Lùi 1 frame (←)";
  fwd.title = "Tới 1 frame (→)";
  setIcon(back, "stepBack", "Lùi 1 frame");
  setIcon(fwd, "stepForward", "Tới 1 frame");
  play.title = "Dừng hoặc chạy tiếp (Space)";
  scrub.type = "range";
  scrub.min = "0";
  scrub.step = String(1 / FPS);
  for (const [r, text] of [
    [1, "1x"],
    [0.5, "½"],
    [0.25, "¼"],
  ] as [number, string][]) {
    const b = el("button", "", text);
    b.dataset.speed = String(r);
    bind(b, "play.speed", r);
    speeds.append(b);
  }
  function setSpeed(r: number) {
    speed = r;
    if (!stopped) host.rate(speed);
    sync();
  }
  const track = el("div", "st-track");
  track.append(scrub);
  bar.append(play, back, track, fwd, label, speeds, loopB, stillB);

  function pick(c: Clip) {
    clip = c;
    stopped = false;
    host.play(c.name);
    host.rate(speed);
    drawList();
    ticks();
    sync();
  }
  /** The clip before or after this one on the list, round its ends. */
  function next(by: number) {
    const all = shown();
    if (!all.length) return;
    const at = all.findIndex((c) => c.name === clip?.name);
    pick(all[at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length]);
    rows.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  }
  /** Play or pause; a clip that has run out starts again. */
  function toggle() {
    if (clip && (stopped ? host.over() : host.now().name !== clip.name)) pick(clip);
    else stop(!stopped);
  }
  function stop(on: boolean) {
    stopped = on;
    host.rate(on ? 0 : speed);
    sync();
  }
  function step(frames: number) {
    if (!clip) return;
    if (!stopped) stop(true);
    const n = host.now(),
      t = n.name === clip.name && n.t !== undefined ? n.t : 0;
    seek(t + frames / FPS);
  }
  function seek(t: number) {
    if (!clip) return;
    t = Math.min(Math.max(0, t), clip.dur - 1e-3);
    if (host.now().name !== clip.name) host.play(clip.name);
    host.seek(t);
    sync();
  }
  bind(play, "play.toggle");
  bind(back, "time.back");
  bind(fwd, "time.forward");
  bind(loopB, "play.loop");
  bind(stillB, "play.still");
  scrub.oninput = () => {
    if (!stopped) stop(true);
    seek(Number(scrub.value));
  };
  host.inPlace(still);
  queueMicrotask(() => sync());

  // Studio v2 L1: the timeline's keys are commands (src/studio/ui/keymap.ts), with the stage focused.
  const time = { group: "Dòng thời gian", scope: "viewport" as const, enabled: () => !!clip };
  commands.add(
    { id: "play.toggle", title: "Dừng hoặc chạy tiếp", group: time.group, scope: time.scope, keys: ["Space"], run: toggle },
    { ...time, id: "time.back", title: "Lùi 1 frame", keys: ["ArrowLeft"], repeat: true, run: () => step(-1) },
    { ...time, id: "time.forward", title: "Tới 1 frame", keys: ["ArrowRight"], repeat: true, run: () => step(1) },
    { ...time, id: "time.back10", title: "Lùi 10 frame", keys: ["[", ","], repeat: true, run: () => step(-10) },
    { ...time, id: "time.forward10", title: "Tới 10 frame", keys: ["]", "."], repeat: true, run: () => step(10) },
    { ...time, id: "time.start", title: "Frame đầu", keys: ["Home"], run: () => (stop(true), seek(0)) },
    { ...time, id: "time.end", title: "Frame cuối", keys: ["End"], run: () => (stop(true), seek(clip!.dur)) },
    { id: "clip.prev", title: "Clip trước", group: time.group, scope: time.scope, keys: ["PageUp"], run: () => next(-1) },
    { id: "clip.next", title: "Clip sau", group: time.group, scope: time.scope, keys: ["PageDown"], run: () => next(1) },
    {
      id: "clip.play",
      title: "Phát clip từ frame đầu",
      group: time.group,
      run(name) {
        const c = host.clips().find((x) => x.name === name) ?? host.hidden(String(name));
        if (c) pick(c);
        return !!c;
      },
    },
    { id: "play.speed", title: "Tốc độ 1x, ½, ¼", group: time.group, run: (r) => [1, 0.5, 0.25].includes(Number(r)) && setSpeed(Number(r)) },
    {
      id: "play.loop",
      title: "Lặp lại clip",
      group: time.group,
      run() {
        if (host.scene()) loopScene = !loopScene;
        else loop = !loop;
        sync();
      },
    },
    {
      id: "play.still",
      title: "Giữ nhân vật đứng yên một chỗ",
      group: time.group,
      enabled: () => !host.scene(),
      run() {
        still = !still;
        host.inPlace(still);
        sync();
      },
    },
  );

  function sync() {
    const n = host.now(),
      mine = clip && n.name === clip.name,
      t = mine && n.t !== undefined ? n.t : 0,
      dur = clip?.dur ?? 0;
    scrub.max = String(dur || 1);
    scrub.value = String(t);
    scrub.disabled = !clip;
    label.textContent = clip
      ? `${t.toFixed(2)} s · frame ${Math.round(t * FPS)}/${Math.round(dur * FPS)}`
      : "Chưa chọn clip";
    label.title = clip ? "" : "Chọn một clip ở ngăn Hoạt ảnh";
    setIcon(play, stopped ? "play" : "pause", stopped ? "Chạy" : "Dừng");
    for (const b of speeds.children) (b as HTMLElement).classList.toggle("on", Number((b as HTMLElement).dataset.speed) === speed);
    const round = host.scene() ? loopScene : loop;
    loopB.classList.toggle("on", round);
    loopB.setAttribute("aria-pressed", String(round));
    stillB.disabled = host.scene();
    stillB.classList.toggle("on", still);
    stillB.setAttribute("aria-pressed", String(still));
    document.documentElement.dataset.studioClip = clip?.name ?? "";
  }
  /** A mark on the track at `at` seconds; a click goes there. */
  function mark(cls: string, at: number, title: string) {
    const m = el("i", cls);
    m.style.setProperty("--at", String(at / clip!.dur));
    m.title = `${title} · ${at.toFixed(2)} s · frame ${Math.round(at * FPS)}`;
    m.onclick = () => {
      stop(true);
      seek(at);
    };
    track.append(m);
    return m;
  }
  function ticks() {
    track.querySelectorAll(".st-tl-tick").forEach((m) => m.remove());
    if (!clip) return;
    for (const [from, to] of clip.swings ?? [])
      mark("st-tl-tick st-tl-swing", from, "Vung vũ khí").style.setProperty("--long", String((to - from) / clip.dur));
    for (const t of clip.cuts ?? []) mark("st-tl-tick st-tl-cut", t, "Đổi góc máy");
    for (const [at, long] of clip.stops ?? []) mark("st-tl-tick st-tl-stop", at, `Hit-stop ${Math.round(long * 1000)} ms`).style.setProperty("--long", String(long / clip.dur));
    if (clip.cancel !== undefined && clip.cancel < clip.dur - 1e-3) mark("st-tl-tick st-tl-cancel", clip.cancel, "Hủy đòn được từ đây");
    for (const t of clip.hits ?? []) mark("st-tl-tick st-tl-hit", t, "Trúng đòn");
    // Numbered on the bar (the beats of a move sit close together), named in the tooltip.
    (clip.phases ?? []).forEach(([at, name], i) => (mark("st-tl-tick st-tl-phase", at, `${i + 1}. ${name}`).dataset.phase = String(i + 1)));
  }

  return {
    /** The fighter changed: new clip list, nothing selected. */
    reset() {
      clip = null;
      stopped = false;
      host.rate(speed);
      drawList();
      ticks();
      sync();
    },
    /** Each frame: keep the clip looping and the bar in step. */
    frame() {
      if (!clip) return;
      const n = host.now();
      // The game ends a clip by going back to its idle: start it again.
      if (host.scene()) {
        if (!stopped && host.over()) loopScene ? host.play(clip.name) : stop(true);
      } else if (n.name !== clip.name && loop && !stopped) host.play(clip.name);
      sync();
    },
    pick: (name: string) => {
      const c = host.clips().find((x) => x.name === name) ?? host.hidden(name);
      if (c) pick(c);
      return !!c;
    },
    seek: (t: number) => (stop(true), seek(t)),
    stop,
    step,
    toggle,
    setSpeed,
    /** Studio v2 G5: the Phòng tập turns loop and "Tại chỗ" off and back on. */
    setLoop(on: boolean) {
      loop = on;
      sync();
    },
    setStill(on: boolean) {
      still = on;
      host.inPlace(on);
      sync();
    },
    get loop() {
      return loop;
    },
    get clip() {
      return clip?.name ?? null;
    },
    get stopped() {
      return stopped;
    },
    /** "Tại chỗ": the fighter is held where the clip started. */
    get still() {
      return still;
    },
    get speed() {
      return speed;
    },
    markers(times: number[]) {
      // Notes on this clip, as ticks above the bar.
      track.querySelectorAll(".st-tl-mark").forEach((m) => m.remove());
      if (!clip) return;
      for (const t of times) mark("st-tl-mark", t, "Ghi chú");
    },
  };
}
