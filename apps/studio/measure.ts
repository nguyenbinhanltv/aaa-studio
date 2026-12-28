// The studio's measurements on the frame (plan C2): a ruler in character heights (H, crown to sole), a line to measure
// anything in H and metres, and an effect's screen coverage and lifetime, read the way measure.py of the removed Xiao kit read
// the reference video. With a reference video loaded (apps/studio/refvideo.ts) the same numbers are read off it, side by
// side, with the 1:1 tolerances of that script; on a reference picture, which has no time, the line alone measures.
// Plan: docs/roadmap.md, part C2.
import { num, t } from "./lang";
import * as T from "three";
import { renderHooks } from "./renderhooks";
import "./lab.css";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button, offWhy } from "./ui/button";
import { icon } from "./ui/icons";
import { lockWhileBusy } from "./ui/progress";
import { effect, every, type Read } from "./ui/store";
import { busy, busyWhy, job, startTask } from "./ui/tasks";
import { tokenColour } from "./ui/token-colour";
import { windowSize } from "../../packages/core/view-size";

interface RefInfo {
  /** Null for a picture. */
  video: HTMLVideoElement | null;
  /** Its own, in pixels. */
  size: { width: number; height: number };
  follow: boolean;
  offset: number;
  tall: number;
  shown: boolean;
  rect: { left: number; top: number; width: number; height: number };
}
interface MeasureHost {
  /** Ground point under the subject. */
  at(): T.Vector3;
  /** How tall a subject without a skin is (m); 0 for any other. */
  solid(): number;
  /** Changes when the subject does (item and fighter). */
  key(): string;
  /** The clip on the timeline: seconds in, none for loops and gait. */
  now(): { name: string; t?: number };
  /** That clip's name as the clip list shows it. */
  title(name: string): string;
  /** The move or the clip again() plays, by its name in the lists; "" when there is none. */
  chosen(): string;
  /** Why there is neither a move nor a clip to choose; "" when there is one. */
  none(): string;
  /** The tab is on screen. */
  shown: Read<boolean>;
  /** Play the move on stage again from its stance; false when there is none. */
  again(): boolean;
  /** The reference video or picture, when one is loaded. */
  ref(): RefInfo | null;
  setRefTall(px: number): void;
  /** The backdrop: coverage needs the dark one, as in the reference. */
  dark(): boolean;
  goDark(): void;
}
/** One sample: clip seconds and the percentages of the frame that are effect, white and gold. */
interface Sample {
  t: number;
  f: number;
  w: number;
  g: number;
}
interface Reading {
  peak: number;
  cover: number;
  /** Coverage in square character heights: the same on any framing. */
  coverH: number | null;
  white: number;
  gold: number;
  rise: number;
  fall: number;
  /** Seconds from 20 % up to 20 % down. */
  life: number;
  samples: number;
}

// The masks and tolerances of the removed Xiao kit's measure.py (archived in D:\claude-archive\xiao-removed), on a 320-wide picture.
const W = 320;
const TOL: [keyof Reading, "rel" | "abs", number][] = [
  ["cover", "rel", 0.15],
  ["white", "abs", 2],
  ["gold", "abs", 1.5],
  ["rise", "abs", 2],
  ["fall", "abs", 3],
];
const LONGEST = 6;

/** Percentages of a picture that are effect (white, cyan or gold), white and gold. */
function masks(d: Uint8ClampedArray) {
  let f = 0,
    w = 0,
    g = 0;
  const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i],
      gr = d[i + 1],
      b = d[i + 2];
    const white = r > 225 && gr > 225 && b > 225;
    const cyan = !white && b > 150 && b - r > 35 && gr - r > 10;
    const gold = !white && r > 190 && r - b > 45 && gr - b > 15;
    if (white) w++;
    if (gold) g++;
    if (white || cyan || gold) f++;
  }
  return { f: (f * 100) / n, w: (w * 100) / n, g: (g * 100) / n };
}
const p10 = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  return s[Math.floor((s.length - 1) * 0.1)] ?? 0;
};
/** measure.py's reading of one window: peak, coverage above the floor, and frames (at 60 fps) up from and down to 20 %. */
function read(s: Sample[], area: number | null): Reading | null {
  if (s.length < 3) return null;
  const f = s.map((x) => x.f),
    base = p10(f);
  let n = 0;
  for (let i = 1; i < f.length; i++) if (f[i] > f[n]) n = i;
  const top = f[n] - base;
  let up = n,
    dn = n;
  while (up > 0 && f[up - 1] - base > top * 0.2) up--;
  while (dn < f.length - 1 && f[dn + 1] - base > top * 0.2) dn++;
  const g = s.map((x) => x.g);
  return {
    peak: +s[n].t.toFixed(2),
    cover: +top.toFixed(1),
    coverH: area === null ? null : +((top / 100) * area).toFixed(2),
    white: +Math.max(...s.map((x) => x.w)).toFixed(1),
    gold: +(Math.max(...g) - p10(g)).toFixed(1),
    rise: Math.round((s[n].t - s[up].t) * 60),
    fall: Math.round((s[dn].t - s[n].t) * 60),
    life: +(s[dn].t - s[up].t).toFixed(2),
    samples: s.length,
  };
}

export function studioMeasure(scene: T.Scene, canvas: HTMLCanvasElement, pane: HTMLElement, shell: HTMLElement, host: MeasureHost) {
  // ---- Overlay on the stage, above the picture and the reference, under the panels ----
  const over = h("canvas", { data: { hook: "measure-overlay" }, class: "lab-overlay", "aria-hidden": "true" });
  const og = over.getContext("2d")!;
  shell.prepend(over);

  let rulerOn = false,
    lineOn = false,
    liveOn = false;
  // The line being measured, in window pixels.
  let line: [number, number, number, number] | null = null;
  let camera: T.Camera | null = null;
  // Character height (m) per subject, measured from its skin once.
  const talls = new Map<string, number>();

  // ---- Character height ----
  const box = new T.Box3(),
    part = new T.Box3();
  /** How high the skin of the subject reaches over its ground as it is posed now (m), on the CPU; 0 without a skin. `crown`:
   *  only what hangs on its head, where it has one: an arm held up is no part of how tall somebody is. */
  function reach(crown = false) {
    const at = host.at(),
      p = new T.Vector3(),
      skins: { m: T.SkinnedMesh; d: number }[] = [];
    scene.traverseVisible((o) => {
      const m = o as T.SkinnedMesh;
      if (!m.isSkinnedMesh || !m.skeleton || !m.layers.mask) return;
      m.skeleton.bones[0].getWorldPosition(p);
      skins.push({ m, d: Math.hypot(p.x - at.x, p.z - at.z) });
    });
    if (!skins.length) return 0;
    const best = Math.min(...skins.map((s) => s.d));
    box.makeEmpty();
    const near = skins.filter((s) => s.d <= best + 1);
    if (crown) {
      let top = -Infinity;
      for (const { m } of near) top = Math.max(top, headTop(m));
      if (top > at.y) return top - at.y;
    }
    for (const { m } of near) {
      m.computeBoundingBox();
      part.copy(m.boundingBox!).applyMatrix4(m.matrixWorld);
      box.union(part);
    }
    return box.isEmpty() ? 0 : box.max.y - at.y;
  }
  /** The highest point of a skin that hangs on the head or on what the head carries (its hair, a hat); -Infinity without one. */
  function headTop(m: T.SkinnedMesh) {
    const { bones } = m.skeleton,
      head = bones.find((b) => /head$/i.test(b.name)),
      { skinIndex, skinWeight, position } = m.geometry.attributes;
    if (!head || !skinIndex || !skinWeight) return -Infinity;
    const on = bones.map((b) => {
      for (let o: T.Object3D | null = b; o; o = o.parent) if (o === head) return true;
      return false;
    });
    let top = -Infinity;
    for (let i = 0; i < position.count; i++) {
      let held = 0;
      for (let k = 0; k < 4; k++) if (on[skinIndex.getComponent(i, k)]) held += skinWeight.getComponent(i, k);
      if (held > 0.5) top = Math.max(top, m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).y);
    }
    return top;
  }
  function tallNow() {
    const k = host.key();
    const known = talls.get(k);
    if (known) return known;
    const h = reach();
    if (h > 0.3 && h < 30) talls.set(k, h);
    return h;
  }
  const v = new T.Vector3(),
    crown = new T.Vector3();
  /** Window pixels of a world point. */
  function toScreen(p: T.Vector3) {
    v.copy(p).project(camera!);
    const r = canvas.getBoundingClientRect();
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height, v.z] as const;
  }
  /** How many window pixels one character height is, where the subject stands. */
  function hPixels() {
    const m = tallNow();
    if (!camera || !m) return 0;
    const at = host.at(),
      a = toScreen(at),
      b = toScreen(v.set(at.x, at.y + m, at.z).clone());
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  /** The figure on the picture as last drawn (window px): the ground under it, how far across its crown is (seen from above
   *  and beside the middle that is not over the ground), and how high it is there as it is posed now; or something else of
   *  `m` metres. Behind the camera it has no height. Null where nothing stands whose height is known. */
  function figure(m = reach(true) || host.solid()) {
    if (!camera || !m) return null;
    const at = host.at(),
      [, y, near] = toScreen(at),
      [x, top, high] = toScreen(crown.set(at.x, at.y + m, at.z));
    return { m, x, y, px: near < 1 && high < 1 ? Math.max(0, y - top) : 0 };
  }

  // ---- Drawing ----
  // The overlay covers the window: the line is drawn and dragged in window px.
  function size() {
    const dpr = Math.min(devicePixelRatio, 2),
      win = windowSize();
    const w = Math.round(win.width * dpr),
      h = Math.round(win.height * dpr);
    if (over.width !== w || over.height !== h) {
      over.width = w;
      over.height = h;
    }
    og.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function label(text: string, x: number, y: number, align: CanvasTextAlign = "left") {
    og.font = "600 12px Segoe UI, system-ui, sans-serif";
    og.textAlign = align;
    og.lineWidth = 3;
    og.strokeStyle = tokenColour("--st-ink-halo");
    og.strokeText(text, x, y);
    og.fillStyle = tokenColour("--st-ink-words");
    og.fillText(text, x, y);
  }
  function drawRuler() {
    const m = tallNow();
    if (!camera || !m) return;
    const at = host.at();
    // Beside the subject: 0.7 m to the camera's right.
    const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize().multiplyScalar(0.7);
    const foot = at.clone().add(right);
    const pts = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((k) => toScreen(foot.clone().setY(at.y + k * m)));
    og.strokeStyle = tokenColour("--st-ink-ruler");
    og.lineWidth = 2;
    og.beginPath();
    og.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts) og.lineTo(p[0], p[1]);
    og.stroke();
    pts.forEach((p, i) => {
      const whole = i % 4 === 0,
        len = whole ? 12 : i % 2 === 0 ? 8 : 4;
      og.beginPath();
      og.moveTo(p[0] - len, p[1]);
      og.lineTo(p[0] + len, p[1]);
      og.stroke();
      if (i % 2 === 0) label(`${num(i / 4)} H`, p[0] + 14, p[1] + 4);
    });
    label(`1 H = ${two(m)} m`, pts[0][0] + 14, pts[0][1] + 20);
  }
  const two = (n: number) => num(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  /** What the line measures: in H and metres on the stage; over the reference, in its pixels and its H. */
  function lineText(l: [number, number, number, number]) {
    const px = Math.hypot(l[2] - l[0], l[3] - l[1]);
    const r = host.ref();
    const mid = [(l[0] + l[2]) / 2, (l[1] + l[3]) / 2];
    if (r?.shown && inside(r.rect, mid[0], mid[1]) && inside(r.rect, l[0], l[1]) && inside(r.rect, l[2], l[3])) {
      const vp = (px * r.size.width) / r.rect.width,
        n = Math.round(vp);
      if (!r.video) return { px, video: n, text: r.tall ? t("{n} px of the picture · {h} H", { n, h: two(vp / r.tall) }) : t("{n} px of the picture · set its 1 H to convert to H", { n }) };
      return { px, video: n, text: `${n} px video` + (r.tall ? ` · ${two(vp / r.tall)} H` : t(" · set 1 H of the video to convert to H")) };
    }
    const hp = hPixels(),
      m = tallNow();
    if (!hp) return { px, video: null, text: `${Math.round(px)} px` };
    const inH = px / hp;
    return { px, video: null, text: `${two(inH)} H · ${two(inH * m)} m` };
  }
  const inside = (r: RefInfo["rect"], x: number, y: number) => x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height;
  function drawLine() {
    if (!line) return;
    og.strokeStyle = tokenColour("--st-ink-line");
    og.lineWidth = 2;
    og.beginPath();
    og.moveTo(line[0], line[1]);
    og.lineTo(line[2], line[3]);
    og.stroke();
    for (const [x, y] of [
      [line[0], line[1]],
      [line[2], line[3]],
    ]) {
      og.beginPath();
      og.arc(x, y, 3, 0, Math.PI * 2);
      og.fillStyle = tokenColour("--st-ink-line");
      og.fill();
    }
    label(lineText(line).text, (line[0] + line[2]) / 2 + 8, (line[1] + line[3]) / 2 - 8);
  }
  /** A line of words over the top of the picture (Studio v2 L9: the canvas is the viewport cell), the first or the one under it. */
  function caption(text: string, row = 0) {
    const r = canvas.getBoundingClientRect();
    label(text, r.left + r.width / 2, r.top + 26 + row * 20, "center");
  }
  function drawLive() {
    const last = live.at(-1);
    if (!last) return;
    caption([t("Cover {f}% · white {w}% · gold {g}%", { f: last.f.toFixed(1), w: last.w.toFixed(1), g: last.g.toFixed(1) }), ...(host.dark() ? [] : [t("light background: the numbers are wrong, switch the stage to Dark")])].join(" · "), rec ? 1 : 0);
  }

  // ---- Reading pixels ----
  const small = h("canvas"),
    sg = small.getContext("2d", { willReadFrequently: true })!;
  function sample(src: CanvasImageSource, sw: number, sh: number) {
    const h = Math.max(1, Math.round((W * sh) / sw));
    if (small.width !== W || small.height !== h) {
      small.width = W;
      small.height = h;
    }
    sg.drawImage(src, 0, 0, W, h);
    return masks(sg.getImageData(0, 0, W, h).data);
  }
  const live: Sample[] = [];
  // A recording of one move: the stage and, when it follows, the reference video.
  let rec: { game: Sample[]; video: Sample[]; name: string; title: string; light: boolean; t0: number; done: (r: Result | null) => void; stop: AbortSignal; start: number; area: number | null; videoArea: number | null } | null = null;
  interface Result {
    name: string;
    /** The clip's name on the clip list. */
    title: string;
    /** The stage was light for some of it: the coverage numbers are wrong. */
    light: boolean;
    game: Reading | null;
    video: Reading | null;
    checks: { key: string; game: number; video: number; ok: boolean }[];
  }
  let lastResult: Result | null = null;

  renderHooks(scene).after("measure.read", (_renderer, _scene, cam) => {
    camera = cam;
    if (!rulerOn && !lineOn && !liveOn && !rec) {
      if (drawn) clearOverlay();
      return;
    }
    // Read once the game's frame is whole (bloom and the rest composed), with this frame's clip time.
    if (queued) return;
    queued = true;
    const n = host.now();
    queueMicrotask(() => {
      queued = false;
      after(n);
    });
  });
  let queued = false;
  function after(n: { name: string; t?: number }) {
    if (liveOn || rec) {
      const m = sample(canvas, canvas.width, canvas.height);
      if (liveOn) {
        live.push({ t: performance.now() / 1000, ...m });
        if (live.length > 120) live.shift();
      }
      if (rec) record(n, m);
    }
    size();
    og.clearRect(0, 0, over.width, over.height);
    drawn = true;
    if (rulerOn) drawRuler();
    if (lineOn) drawLine();
    if (liveOn) drawLive();
    if (rec) caption(t("● Measuring {name}", { name: rec.title }));
  }
  let drawn = false;
  function clearOverlay() {
    og.clearRect(0, 0, over.width, over.height);
    drawn = false;
  }
  function record(n: { name: string; t?: number }, m: { f: number; w: number; g: number }) {
    const r = rec!;
    if (r.stop.aborted) return finish();
    const elapsed = performance.now() / 1000 - r.start;
    const over = n.name !== r.name || n.t === undefined || (r.game.length > 5 && n.t < r.game.at(-1)!.t - 1e-3);
    if (n.t !== undefined && n.name === r.name && !over) {
      // Square character heights in a whole frame (the canvas): coverage in H² is the same on any framing. Measured in the first
      // frame that is read: the one before it may be an agent's view of a hand.
      if (!r.game.length) {
        const hp = hPixels(),
          frame = canvas.getBoundingClientRect();
        r.area = hp ? (frame.width * frame.height) / (hp * hp) : null;
      }
      r.game.push({ t: n.t, ...m });
      r.light ||= !host.dark();
      const ref = host.ref();
      if (ref?.follow && ref.video && ref.video.readyState >= 2) r.video.push({ t: ref.video.currentTime - ref.offset, ...sample(ref.video, ref.size.width, ref.size.height) });
    }
    if ((over && r.game.length > 5) || elapsed > LONGEST) finish();
  }
  function finish() {
    const r = rec!;
    rec = null;
    // Stopped: the numbers from before stand there again.
    if (r.stop.aborted) return drawResult(), r.done(null);
    const game = read(r.game, r.area),
      video = read(r.video, r.videoArea);
    const checks = game && video
      ? TOL.map(([key, kind, tol]) => {
          const a = game[key] as number,
            b = video[key] as number;
          return { key, game: a, video: b, ok: Math.abs(a - b) <= (kind === "rel" ? tol * b : tol) };
        })
      : [];
    lastResult = { name: r.name, title: r.title, light: r.light, game, video, checks };
    drawResult();
    r.done(lastResult);
  }
  /** Play the move on stage again and read it, with the reference video when it follows. */
  async function measureMove(): Promise<Result | null> {
    if (busy.peek()) return null;
    // A job: drawn to the end of the move, whatever page is opened over it meanwhile, and no agent turns the camera under it.
    const task = startTask(t("Measure the move"), 1);
    try {
      if (!host.again()) return null;
      const r = host.ref(),
        videoArea = r?.tall ? (r.size.width * r.size.height) / (r.tall * r.tall) : null;
      // The clip starts on the next frame: wait for it, then record.
      await new Promise(requestAnimationFrame);
      const n = host.now();
      status.textContent = t("Measuring…");
      return await new Promise((done) => {
        rec = { game: [], video: [], name: n.name, title: host.title(n.name), light: false, t0: n.t ?? 0, done, stop: task.signal, start: performance.now() / 1000, area: null, videoArea };
      });
    } finally {
      task.end();
      offs();
    }
  }

  // ---- Line by drag ----
  let drag: [number, number] | null = null;
  over.addEventListener("pointerdown", (e) => {
    if (!lineOn) return;
    drag = [e.clientX, e.clientY];
    line = [e.clientX, e.clientY, e.clientX, e.clientY];
    over.setPointerCapture(e.pointerId);
  });
  over.addEventListener("pointermove", (e) => {
    if (drag && line) line = [drag[0], drag[1], e.clientX, e.clientY];
  });
  over.addEventListener("pointerup", () => {
    drag = null;
    drawLineInfo();
  });

  // ---- Drawer ----
  // UX9: what the panel is for first (measure the move), then what it draws on the picture.
  const tools = h("div", { class: "flex flex-wrap items-center gap-2 [&>button]:w-auto" });
  // Studio v2 L1: every button runs a command (measure.ruler, measure.line, measure.live, ...).
  const group = t("Measures");
  const toggle = (text: string, title: string, act: string, set: (on: boolean) => void, get: () => boolean) => {
    const id = act.replace("measure-", "measure.");
    commands.add({
      id,
      title,
      group,
      run() {
        set(!get());
        sync();
      },
    });
    const b = button({ variant: "outline", size: "sm", cmd: id, attrs: { title, data: { act } } }, text);
    tools.append(b);
    return b;
  };
  const rulerB = toggle(t("H ruler"), t("A ruler as tall as the character (crown to heel) beside the character"), "measure-ruler", (on) => (rulerOn = on), () => rulerOn);
  const lineB = toggle(t("Measure a line"), t("Drag on the stage to measure a line in H and metres; drag on the reference to measure it in its own pixels and its H"), "measure-line", (on) => {
    lineOn = on;
    over.style.pointerEvents = on ? "auto" : "none";
    over.style.cursor = on ? "crosshair" : "";
  }, () => lineOn);
  const liveB = toggle(t("Coverage"), t("The share of the picture that is effect (white, blue, gold), read as measure.py does"), "measure-live", (on) => {
    liveOn = on;
    live.length = 0;
  }, () => liveOn);
  const darkTitle = t("Switch the shared stage to Dark: measure.py's colour masks need a dark background, as in the original videos");
  const noDark = () => (host.dark() ? t("The stage is Dark already") : undefined);
  commands.add({ id: "measure.dark", title: darkTitle, group, enabled: () => !noDark(), why: noDark, run: () => (host.goDark(), sync()) });
  const darkB = button({ variant: "outline", size: "sm", cmd: "measure.dark", attrs: { title: darkTitle } }, t("Dark background"));
  tools.append(darkB);

  const lineInfo = h("p", { class: "m-0 text-xs text-dim" });
  const setTallTitle = t("Make the line just dragged on the reference (the character's crown to heel) its 1 H");
  const setTallB = button({ variant: "secondary", size: "sm", cmd: "measure.setTall", attrs: { title: setTallTitle, data: { act: "measure-set-tall" } } }, t("Set as 1 H of the video"));
  commands.add({
    id: "measure.setTall",
    title: setTallTitle,
    group,
    run() {
      const t = line && lineText(line);
      if (t?.video) host.setRefTall(t.video);
      drawLineInfo();
    },
  });
  const lineRow = h("div", { class: "mt-2 flex flex-wrap items-center gap-2 [&>button]:w-auto" }, lineInfo, setTallB);

  const runTitle = t("Play the chosen move or clip again and measure its coverage, rise and fall; with a reference video, measure the whole video too");
  const noRun = () => (host.chosen() ? undefined : host.none() || t("Choose a move or a clip first"));
  // It plays the clip on the stage, so it waits for the exclusive jobs (Đo clip này, Quét tất cả).
  commands.add(job({ id: "measure.run", title: runTitle, group, enabled: () => !noRun(), why: noRun, run: () => measureMove() }));
  const runB = button({ variant: "secondary", size: "sm", cmd: "measure.run", attrs: { title: runTitle, data: { act: "measure-run" } } }, icon("play"), t("Measure the move"));
  lockWhileBusy(runB);
  tools.prepend(runB, h("span", { class: "mx-1 h-4 w-px bg-line", "aria-hidden": "true" }));
  const begin = t("Choose a move or a clip, then press Measure the move."),
    status = h("p", { data: { hook: "measure-status" }, class: "st-soon" }, begin);
  // As wide as its words: one or three columns of short numbers over the whole panel stood far from their names.
  const table = h("table", { class: "lab-table w-auto [&_:is(td,th)+:is(td,th)]:pl-8" });
  pane.append(tools, lineRow, status, table);

  function drawLineInfo() {
    const text = line ? lineText(line) : null;
    lineInfo.textContent = text ? t("Line: {text}", { text: text.text }) : lineOn ? t("Drag on the picture to measure. Every drag measures now: turn Measure a line off to turn or move the picture.") : "";
    setTallB.hidden = !text?.video;
    setTallB.textContent = host.ref()?.video === null ? t("Set as 1 H of the picture") : t("Set as 1 H of the video");
    lineRow.hidden = !lineInfo.textContent;
  }
  function offs() {
    offWhy(runB, noRun());
    offWhy(darkB, noDark());
    // Until something is measured: how to begin, with what is chosen, or why there is nothing to.
    if (lastResult || rec) return;
    const none = host.none(),
      name = host.chosen(),
      // Said before the move is played through for numbers that are wrong.
      ready = [t("Press Measure the move: “{name}” plays again and is measured.", { name }), ...(host.dark() ? [] : [t("The background is light, which makes the coverage numbers wrong: press Dark background first.")])].join(" "),
      say = none ? none + "." : (busyWhy() ?? (name ? ready : begin));
    if (status.textContent !== say) status.textContent = say;
  }
  function sync() {
    for (const [b, on] of [
      [rulerB, rulerOn],
      [lineB, lineOn],
      [liveB, liveOn],
    ] as const) {
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    }
    offs();
    drawLineInfo();
  }
  const NAMES: Record<string, string> = { cover: t("Coverage (%)"), coverH: t("Coverage (H²)"), white: t("White (%)"), gold: t("Gold (%)"), rise: t("Rise (frames)"), fall: t("Fall (frames)"), life: t("Alive (s)"), peak: t("Peak (s)") };
  function drawResult() {
    table.replaceChildren();
    const r = lastResult;
    if (!r) return;
    if (!r.game) {
      status.textContent = t("Cannot measure: the move is too short or there is no clip.");
      return;
    }
    const said = r.video ? t("{name}: {n} frames, {video} frames of video", { name: r.title, n: r.game.samples, video: r.video.samples }) : t("{name}: {n} frames, no video for this clip", { name: r.title, n: r.game.samples });
    status.textContent = [said, ...(r.light ? [t("measured on a light background, so the coverage numbers are wrong: measure again on Dark")] : [])].join(" · ");
    const head = h("tr");
    head.append(h("th"), h("th", null, "Game"), ...(r.video ? [h("th", null, "Video"), h("th", null, "1:1")] : []));
    table.append(head);
    for (const key of ["cover", "coverH", "white", "gold", "rise", "fall", "life", "peak"] as (keyof Reading)[]) {
      const tr = h("tr"),
        c = r.checks.find((x) => x.key === key);
      const show = (x: Reading | null) => (x && x[key] !== null ? num(Number(x[key])) : "—");
      tr.append(h("td", null, NAMES[key]), h("td", null, show(r.game)));
      if (r.video) tr.append(h("td", null, show(r.video)), h("td", null, c ? (c.ok ? "ok" : t("OFF")) : ""));
      if (c && !c.ok) tr.className = "lab-bad";
      table.append(tr);
    }
  }
  sync();
  // They follow the item, the bar and the stage while the tab is on screen.
  effect(() => {
    if (host.shown()) offs();
  });
  every(host.shown, offs, 300);

  return {
    ruler: (on: boolean) => ((rulerOn = on), sync()),
    line(on: boolean, at?: [number, number, number, number]) {
      lineOn = on;
      over.style.pointerEvents = on ? "auto" : "none";
      if (at) line = at;
      sync();
      return line ? lineText(line) : null;
    },
    live: (on: boolean) => ((liveOn = on), (live.length = 0), sync()),
    /** The last live reading. */
    now: () => live.at(-1) ?? null,
    figure,
    /** One character height: metres, and window pixels where the subject stands. */
    tall: () => ({ m: +tallNow().toFixed(3), px: +hPixels().toFixed(1) }),
    move: measureMove,
    setTall: () => setTallB.click(),
    get last() {
      return lastResult;
    },
  };
}
