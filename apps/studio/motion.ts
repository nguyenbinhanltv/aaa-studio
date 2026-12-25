// The studio's motion lab: plays a clip with its travel, samples both feet and the root every drawn frame,
// and reports how far a planted foot slides. "Planted" is the game's own rule for its foot lock
// (the old fight's foot lock): within 2.5 cm of the foot's lowest point in the clip, moving up or down under 0.3 m/s.
// See docs/studio/guide.md.
import { t } from "./lang";
import * as T from "three";
import { markStudio } from "./characters/model";
import { renderHooks } from "./renderhooks";
import "./lab.css";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button, offWhy } from "./ui/button";
import { pressed } from "./ui/field";
import { icon } from "./ui/icons";
import { busyWhy, job, startTask, type Task } from "./ui/tasks";
import { lockWhileBusy } from "./ui/progress";
import { effect, every } from "./ui/store";
import { dataTable, measure as unit } from "./ui/table";
import { history } from "./ui/history";
import { toast } from "./toast";
import type { Feet, Now } from "./subject";
import { fpsOf, type Clip } from "./timeline";
import { faultCheck, type FaultHost } from "./faultcheck";
import { onTheme } from "./ui/theme";
import { tokenColour } from "./ui/token-colour";

const PLANT = 0.025,
  STILL = 0.3,
  // A planted ankle or toe is this close to the fighter's ground point.
  FLOOR = 0.2;
/** The graph's line for the left and the right foot (Studio v2 L5): blue and orange, apart for colour-blind eyes. */
const FOOT = ["--st-foot-l", "--st-foot-r"] as const;

/** A clip's name as the clip list shows it. */
export const clipTitle = (c: Pick<Clip, "name" | "label">) => c.label ?? c.name.replace(/_/g, " ");

export interface Sample {
  t: number;
  root: [number, number, number];
  /** The lower of ankle and toe, per foot. */
  feet: [number, number, number][];
  /** Studio v2 A3: the watched bones (apps/studio/inspect.ts), in the order they were asked for. */
  bones?: [number, number, number][];
}
/** One planted stretch of one foot (Studio v2 A3): from and to (seconds), the samples it spans, how far the foot slid
 *  while planted with the speed both planted feet share taken out (cm, the skate of the motion table), and where it
 *  stood (the mean of its frames, its lowest height). */
export interface FootLock {
  foot: 0 | 1;
  from: number;
  to: number;
  first: number;
  last: number;
  slide: number;
  at: [number, number, number];
}
export interface Motion {
  clip: string;
  /** Its name on the clip list. */
  title: string;
  frames: number;
  seconds: number;
  /** Straight-line and path length of the root's travel, m. */
  travel: number;
  path: number;
  /** Speed the planted feet share (m/s): the travel a clip drawn in place leaves out. */
  carry: number;
  /** Per foot (left, right): share of frames planted, slide while planted (cm) as drawn and with `carry` taken out
   *  (skate), and the fastest skate (m/s). */
  feet: { planted: number; slide: number; skate: number; fastest: number; spans: number; worst: number }[];
}
/** U2.1: the lab measures the subject (apps/studio/subject.ts): its root, its feet, its clips, never the hidden fighter's. */
interface MotionHost extends FaultHost {
  /** The subject's root on its floor, world space, written into `out`. */
  root(out: T.Vector3): T.Vector3;
  /** Ankle and toe of each foot, or null when the subject's skeleton has none. */
  feet(): Feet | null;
  now(): Now;
  play(name: string): boolean;
  inPlace(on: boolean): void;
  still(): boolean;
  /** The clip on the bar: it stays there once it has run out, when now() names no clip. */
  clip(): Clip | null;
  /** Back to the idle stance, nothing left from the last clip. */
  settle(): void;
}

/** The numbers of one recording. */
/** Seconds at the start of a clip where it still blends from the pose before: left out of the slide. */
const BLEND = 0.2;

/** Each planted step of each foot (between two samples: its horizontal velocity and length of time), the speed the
 *  planted feet share (`mx`, `mz`: the travel a clip drawn in place leaves out) and the planted stretches the steps make,
 *  by the game's rule, each with its skate (cm: the slide with that shared speed taken out). The one code the motion
 *  table and the foot-lock markers of apps/studio/inspect.ts both count with (Studio v2 A3). */
export function footLocks(s: Sample[]) {
  const lows = [0, 1].map((f) => Math.min(...s.map((x) => x.feet[f][1])));
  const steps = ([0, 1] as const).map((f) => {
    const out: { i: number; vx: number; vz: number; dt: number }[] = [];
    // Near its lowest and near the floor: a clip spent in the air (a fall, a flight) has a lowest point too.
    const down = (p: [number, number, number], root: [number, number, number]) => p[1] - lows[f] < PLANT && p[1] - root[1] < FLOOR;
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1].feet[f],
        b = s[i].feet[f],
        dt = s[i].t - s[i - 1].t;
      if (dt > 0 && down(a, s[i - 1].root) && down(b, s[i].root) && Math.abs(b[1] - a[1]) / dt < STILL) out.push({ i, vx: (b[0] - a[0]) / dt, vz: (b[2] - a[2]) / dt, dt });
    }
    return out;
  });
  // A clip drawn without its travel (an in-place take) carries both planted feet backwards
  // at the travel speed: the median planted velocity is that travel, and what is left over is the skate.
  const median = (v: number[]) => (v.length ? [...v].sort((a, b) => a - b)[v.length >> 1] : 0);
  const flat = steps.flat(),
    mx = median(flat.map((x) => x.vx)),
    mz = median(flat.map((x) => x.vz));
  const spans = steps.map((st, f) => {
    // Steps on consecutive samples are one stretch.
    const out: FootLock[] = [];
    for (const x of st) {
      const last = out.at(-1);
      const d = Math.hypot(x.vx - mx, x.vz - mz) * x.dt * 100;
      if (last && last.last === x.i - 1) {
        last.last = x.i;
        last.to = s[x.i].t;
        last.slide += d;
      } else out.push({ foot: f as 0 | 1, from: s[x.i - 1].t, to: s[x.i].t, first: x.i - 1, last: x.i, slide: d, at: [0, 0, 0] });
    }
    for (const sp of out) {
      let px = 0,
        pz = 0,
        y = Infinity;
      for (let i = sp.first; i <= sp.last; i++) {
        const p = s[i].feet[f];
        px += p[0];
        pz += p[2];
        y = Math.min(y, p[1]);
      }
      const n = sp.last - sp.first + 1;
      sp.at = [px / n, y, pz / n];
    }
    return out;
  });
  return { steps, mx, mz, spans };
}

function measure(clip: string, title: string, all: Sample[]): Motion {
  // Short clips are kept whole: their blend is most of them.
  const s = all.length > 2 && all[all.length - 1].t - all[0].t > 3 * BLEND ? all.filter((x) => x.t - all[0].t >= BLEND) : all;
  const { steps, mx, mz, spans: locks } = footLocks(s);
  const feet = steps.map((st, f) => {
    let slide = 0,
      skate = 0,
      fastest = 0;
    for (const x of st) {
      slide += Math.hypot(x.vx, x.vz) * x.dt;
      const r = Math.hypot(x.vx - mx, x.vz - mz);
      skate += r * x.dt;
      fastest = Math.max(fastest, r);
    }
    const spans = locks[f];
    return {
      planted: +(st.length / Math.max(1, s.length - 1)).toFixed(3),
      slide: +(slide * 100).toFixed(1),
      skate: +(skate * 100).toFixed(1),
      fastest: +fastest.toFixed(2),
      // Studio v2 A3: planted stretches and the most one of them skated (cm), as the foot-lock markers count them.
      spans: spans.length,
      worst: Math.max(0, ...spans.map((x) => x.slide)),
    };
  });
  const first = s[0]?.root ?? [0, 0, 0],
    last = s[s.length - 1]?.root ?? first;
  let path = 0;
  for (let i = 1; i < s.length; i++) path += Math.hypot(s[i].root[0] - s[i - 1].root[0], s[i].root[2] - s[i - 1].root[2]);
  return {
    clip,
    title,
    frames: s.length,
    seconds: +((s[s.length - 1]?.t ?? 0) - (s[0]?.t ?? 0)).toFixed(3),
    travel: +Math.hypot(last[0] - first[0], last[2] - first[2]).toFixed(3),
    path: +path.toFixed(3),
    carry: +Math.hypot(mx, mz).toFixed(2),
    feet,
  };
}

export function studioMotion(scene: T.Scene, pane: HTMLElement, host: MotionHost) {
  let recording: { clip: string; title: string; samples: Sample[]; feet: Feet; last: number; started: number; wall?: number; task?: Task; stop?: AbortSignal; done: (m: Motion | null) => void } | null = null;
  let lastSamples: Sample[] = [];
  const results: Motion[] = [];
  const p = new T.Vector3(),
    q = new T.Vector3();
  const world = (b: T.Bone): [number, number, number] => (b.getWorldPosition(p), [p.x, p.y, p.z]);
  const rootNow = (): [number, number, number] => (host.root(q), [q.x, q.y, q.z]);
  /** The lower of a foot's ankle and toe. */
  const lower = (ankle: T.Bone, toe: T.Bone) => {
    const a = world(ankle),
      b = world(toe);
    return a[1] <= b[1] ? a : b;
  };

  // Studio v2 A3: the inspector's markers watch the clip on the bar every drawn frame, root, feet and up to six bones.
  let watching: { bones: T.Bone[]; feet: Feet | null; sink(name: string, s: Sample): void } | null = null;
  renderHooks(scene).before("motion.sample", () => {
    const w = watching;
    if (w) {
      const n = host.now();
      if (n.name && n.t !== undefined)
        w.sink(n.name, {
          t: n.t,
          root: rootNow(),
          feet: w.feet ? w.feet.map(([ankle, toe]) => lower(ankle, toe)) : [],
          bones: w.bones.map(world),
        });
    }
    const r = recording;
    if (!r) return;
    if (r.stop?.aborted) return drop();
    const n = host.now();
    const wall = (performance.now() - r.started) / 1000,
      dur = n.dur ?? host.clips().find((c) => c.name === r.clip)?.dur;
    // A loop the fighter plays without an action clock (an idle, a run) is timed by the wall, for one cycle.
    if (n.name === r.clip && n.t === undefined) {
      if (!r.wall) r.wall = performance.now();
      n.t = (performance.now() - r.wall) / 1000;
    }
    const over = wall > (dur ?? 10) * 4 + 3;
    // Over when the clip ends, goes back to its start (a loop) or gives way to another.
    if (over || n.name !== r.clip || n.t === undefined || n.t < r.last - 1e-3) {
      if (r.samples.length > 2 || over) finish();
      return;
    }
    if (n.t === r.last && r.samples.length) return;
    r.last = n.t;
    r.samples.push({
      t: n.t,
      root: rootNow(),
      feet: r.feet.map(([ankle, toe]) => lower(ankle, toe)),
    });
    // Four times a second: the bar and its count are not written every frame.
    if (r.task && dur) {
      const more = Math.floor((n.t / dur) * r.task.total) - r.task.done.peek();
      if (more >= r.task.total / dur / 4) r.task.step(more);
    }
    if (dur !== undefined && n.t >= dur - 1 / 120) finish();
  });

  let keepStill = true;
  /** End the recording with nothing measured. */
  function drop() {
    const r = recording!;
    recording = null;
    host.inPlace(keepStill);
    r.done(null);
  }
  function finish() {
    const r = recording;
    if (!r) return;
    if (r.samples.length < 3) return drop();
    recording = null;
    host.inPlace(keepStill);
    lastSamples = r.samples;
    const m = measure(r.clip, r.title, r.samples);
    results.unshift(m);
    if (results.length > 120) results.pop();
    first(slides);
    draw();
    trail();
    r.done(m);
  }
  /** Play `clip` once with its travel and measure it; `task` counts its frames, and `stop` (the Dừng of the task) ends it
   *  with nothing measured. */
  function record(clip: string, task?: Task, stop = task?.signal): Promise<Motion | null> {
    finish();
    const feet = host.feet();
    if (!feet) return Promise.resolve(null);
    return new Promise((done) => {
      keepStill = host.still();
      host.inPlace(false);
      recording = { clip, title: clip, samples: [], feet, last: -1, started: performance.now(), task, stop, done };
      if (host.play(clip)) recording.title = clipTitle(host.clip() ?? { name: clip });
      else drop();
    });
  }
  /** Every clip in turn, as a task (Studio v2 L3b: n of N, "Dừng" leaves out the clip being measured). */
  async function scan() {
    // Without feet every clip would play through and measure nothing.
    if (!host.feet()) return [];
    const list = host.clips().map((c) => c.name),
      out: Motion[] = [],
      task = startTask(t("Scan every clip"), list.length);
    try {
      for (const c of list) {
        if (task.signal.aborted) break;
        // From the idle stance each time: a blend out of the clip before would count as slide.
        host.settle();
        await new Promise((r) => setTimeout(r, 350));
        const m = await record(c, undefined, task.signal);
        if (m) out.push(m);
        task.step();
        await new Promise((r) => setTimeout(r, 120));
      }
    } finally {
      task.end();
    }
    return out;
  }

  // ---- In the scene: the root's path and the planted frames ----------------------
  const MAX = 2048;
  const line = new T.Line(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(MAX * 3), 3)), new T.LineBasicMaterial({ color: tokenColour("--st-ink-path"), depthTest: false, transparent: true }));
  const prints = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(MAX * 3), 3)), new T.PointsMaterial({ color: tokenColour("--st-ink-print"), size: 6, sizeAttenuation: false, depthTest: false, transparent: true }));
  for (const o of [line, prints]) {
    o.frustumCulled = false;
    o.renderOrder = 999;
    o.visible = false;
  }
  scene.add(markStudio(line), markStudio(prints));
  let trailOn = false;
  function trail() {
    const s = lastSamples.slice(0, MAX);
    const a = line.geometry.attributes.position as T.BufferAttribute,
      b = prints.geometry.attributes.position as T.BufferAttribute;
    s.forEach((x, i) => a.setXYZ(i, x.root[0], x.root[1] + 0.01, x.root[2]));
    let n = 0;
    const low = [0, 1].map((f) => Math.min(...s.map((x) => x.feet[f][1])));
    for (let i = 1; i < s.length && n < MAX; i++)
      for (const f of [0, 1]) {
        const q = s[i].feet[f];
        if (q[1] - low[f] < PLANT && n < MAX) b.setXYZ(n++, q[0], q[1], q[2]);
      }
    a.needsUpdate = b.needsUpdate = true;
    line.geometry.setDrawRange(0, s.length);
    prints.geometry.setDrawRange(0, n);
    line.visible = prints.visible = trailOn && s.length > 1;
    // Lit only while something is drawn; the choice is kept for the next recording.
    pressed(trailButton, line.visible);
  }

  // ---- Drawer ----------------------------------------------------------------
  // UX9: the two recordings first, the trail and the clearing at the other end; the graph and its key come with a recording.
  const head = h("div", { class: "flex scroll-mt-5 flex-wrap items-center gap-2 pb-2 [&>button]:w-auto" });
  const graph = h("canvas", { class: "lab-graph", width: 600, height: 240 });
  const key = h("p", { class: "m-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-dim" });
  const line2 = (f: number) => h("span", { class: "inline-block h-0 w-5 border-0 border-t-2 " + (f ? "border-dashed" : "border-solid"), style: { borderTopColor: `var(${FOOT[f]})` }, "aria-hidden": "true" });
  const drawn = h("div", { class: "my-3 flex flex-col gap-1", hidden: true }, key, graph);
  // Studio v2 L5: one row per recording, newest first until a column is sorted (apps/studio/ui/table.ts).
  const SKATE = 15;
  const begin = t("No clip measured yet. Press Measure this clip, or Scan every clip."),
    said = document.createTextNode(begin);
  const table = dataTable<Motion>({
    id: "motion",
    label: t("Foot slide of each clip"),
    class: "lab-table",
    empty: said,
    columns: [
      // Studio v3 F2: a clip with no name of its own shows its code, which is not words.
      { id: "clip", label: "Clip", value: (m) => m.title, cell: (m) => (m.title === clipTitle({ name: m.clip }) ? h("span", { translate: "no", lang: "en" }, m.title) : m.title) },
      { id: "left", label: t("Left slide"), title: t("How far the left foot slides while planted, less the carried speed, cm"), num: true, value: (m) => m.feet[0].skate, cell: (m) => unit(m.feet[0].skate, 1, "cm") },
      { id: "right", label: t("Right slide"), title: t("How far the right foot slides while planted, less the carried speed, cm"), num: true, value: (m) => m.feet[1].skate, cell: (m) => unit(m.feet[1].skate, 1, "cm") },
      {
        id: "planted",
        label: t("Planted"),
        title: t("The share of frames with the left and the right foot planted, %"),
        num: true,
        value: (m) => m.feet[0].planted + m.feet[1].planted,
        cell: (m) => `${Math.round(m.feet[0].planted * 100)}/${Math.round(m.feet[1].planted * 100)}%`,
      },
      { id: "carry", label: t("Travel"), title: t("The common speed of the two planted feet (the travel the clip does not hold), m/s"), num: true, value: (m) => m.carry, cell: (m) => unit(m.carry, 2, "m/s") },
    ],
    flag: (m) => {
      const worst = Math.max(m.feet[0].skate, m.feet[1].skate);
      return worst > SKATE ? t("slides {unit}, over {SKATE} cm", { unit: unit(worst, 1, "cm"), SKATE }) : null;
    },
    title: (m) => t("{frames} frames, {seconds} s; the root travels {travel} m; slide as drawn {slide}/{slide2} cm; fastest slide {fastest}/{fastest2} m/s", { frames: m.frames, seconds: m.seconds, travel: m.travel, slide: m.feet[0].slide, slide2: m.feet[1].slide, fastest: m.feet[0].fastest, fastest2: m.feet[1].fastest }),
  });
  const foot = h(
    "p",
    { class: "st-soon" },
    t("Slide (cm): how far a foot slides while it is planted (less than 2.5 cm above its lowest point, by the game's foot lock rule), less the common speed of the two feet (the Travel column): the clips in the list do not hold the game's travel."),
  );
  const noClip = () => (host.clips().length ? undefined : t("This item has no clip to measure"));
  const faults = faultCheck(host, clipTitle, noClip, () => (first(faults.root), offs())),
    slides = h("div", { class: "mb-5" }, drawn, table.root, foot);
  pane.append(head, slides, faults.root);
  /** What was asked for last stands first, and in view. It is the one that moves: the keyboard may be in the other. */
  function first(part: HTMLElement) {
    if (head.nextSibling === part) return;
    head.after(part);
    head.scrollIntoView({ block: "nearest" });
  }
  /** A button in the drawer's head, as a command (Studio v2 L1); `why` says what keeps it from doing anything now, `plays` that it plays clips on the stage. */
  const add = (id: string, pic: "circleDot" | "play" | "footprints" | "trash", variant: "secondary" | "outline" | "ghost", text: string, title: string, act: () => void, why?: () => string | undefined, plays = false) => {
    const c = { id, title, group: t("Motion"), run: act, ...(why && { enabled: () => !why(), why }) };
    // U1.4: the two that play clips on the stage are exclusive jobs: off while another runs.
    commands.add(plays ? job(c) : c);
    const b = button({ variant, size: "sm", cmd: id, attrs: { title } }, icon(pic), text);
    head.append(b);
    return b;
  };
  /** Why no clip of the item, or not the one on the bar, can be measured. */
  const noScan = () => noClip() ?? (host.feet() ? undefined : t("This item has no feet to measure"));
  const noRecord = () => noScan() ?? (host.clip() ? undefined : t("Choose a clip in the list first"));
  let busy = false;
  const record1 = add("motion.record", "circleDot", "secondary", t("Measure this clip"), t("Play the chosen clip once, travelling, and measure both feet"), () => {
    if (busy) return;
    const clip = host.clip()!,
      c = clipTitle(clip),
      task = startTask(t("Measure {c}", { c }), Math.max(1, Math.round(clip.dur * fpsOf(clip))));
    busy = true;
    // Research Chuyển động UI 2: a run that measures nothing says why.
    void record(clip.name, task)
      .then((m) => m || task.signal.aborted || toast(t("Cannot measure {c}: the clip did not run for three frames.", { c })))
      .finally(() => (task.end(), (busy = false)));
  }, noRecord, true);
  const scanAll = add("motion.scanAll", "play", "outline", t("Scan every clip"), t("Measure every clip of this item, one after another"), () => {
    if (busy) return;
    busy = true;
    void scan().finally(() => (busy = false));
  }, noScan, true);
  for (const b of [record1, scanAll]) lockWhileBusy(b);
  head.append(faults.button);
  /** Why there is no path to draw. */
  const noTrail = () => (lastSamples.length > 1 ? undefined : (noScan() ?? t("Measure a clip first: there is no path to draw yet")));
  const trailButton = add("motion.trail", "footprints", "outline", t("Trail"), t("Draw the root's path and the frames with a planted foot"), () => {
    trailOn = !trailOn;
    trail();
  }, noTrail);
  pressed(trailButton, false);
  // Studio v2 L6: at once, with "Hoàn tác" in the message for 8 s (apps/studio/ui/history.ts). Both lists of the tab go.
  const clearButton = add("motion.clear", "trash", "ghost", t("Clear"), t("Clear the Motion results"), () => {
    if (!results.length && !lastSamples.length && !faults.found) return;
    const was = [results.slice(), lastSamples, faults.found] as const;
    const put = (r: readonly Motion[], s: Sample[], f: typeof faults.found) => {
      results.splice(0, results.length, ...r);
      lastSamples = s;
      faults.put(f);
      trail();
      draw();
    };
    put([], [], null);
    const e = history.push({ label: t("Clear the Motion results"), undo: () => put(...was), redo: () => put([], [], null) });
    toast(t("Motion results cleared"), { action: { label: t("Undo"), run: () => history.take(e) } });
  });
  clearButton.hidden = true;
  // They follow the item and the clip on the bar while the tab is on screen.
  const offs = () => {
    offWhy(record1, noRecord());
    offWhy(scanAll, noScan());
    offWhy(trailButton, noTrail());
    faults.follow();
    clearButton.hidden = !results.length && !lastSamples.length && faults.root.hidden;
    // The empty table asks for a press only where one can measure something, and while no job locks the buttons.
    const none = noScan(),
      say = none ? none + "." : (busyWhy() ?? begin);
    if (said.data !== say) said.data = say;
  };
  effect(() => {
    if (host.shown()) offs();
  });
  every(host.shown, offs, 300);

  function plot() {
    // As many pixels as it shows, so the lines keep their width at any size of the panel (0 while its tab is closed).
    const dpr = Math.min(2, devicePixelRatio || 1);
    drawn.hidden = lastSamples.length < 2;
    if (graph.clientWidth) {
      graph.width = Math.round(graph.clientWidth * dpr);
      graph.height = Math.round(graph.clientHeight * dpr);
    }
    const g = graph.getContext("2d")!,
      W = graph.width,
      H = graph.height;
    g.clearRect(0, 0, W, H);
    const s = lastSamples;
    if (s.length < 2) return;
    const t0 = s[0].t,
      span = Math.max(1e-3, s[s.length - 1].t - t0);
    const lows = [0, 1].map((f) => Math.min(...s.map((x) => x.feet[f][1])));
    const top = Math.max(0.2, ...s.flatMap((x) => [0, 1].map((f) => x.feet[f][1] - lows[f])));
    const X = (t: number) => ((t - t0) / span) * (W - 20) + 10,
      Y = (h: number) => H - 14 - (h / top) * (H - 28);
    // The plant band, then each foot's height; slides faster than STILL as red marks under the band.
    // Studio v2 L5: the two feet in blue and orange, a pair that stays apart for red-green colour blindness, and the
    // right foot dashed as well, so the lines differ by more than their colour.
    g.fillStyle = tokenColour("--border");
    g.fillRect(0, Y(PLANT), W, Y(0) - Y(PLANT));
    [0, 1].forEach((f) => {
      g.strokeStyle = tokenColour(FOOT[f]);
      g.lineWidth = 2;
      g.setLineDash(f ? [8, 5] : []);
      g.beginPath();
      s.forEach((x, i) => (i ? g.lineTo : g.moveTo).call(g, X(x.t), Y(x.feet[f][1] - lows[f])));
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = tokenColour("--destructive");
      for (let i = 1; i < s.length; i++) {
        const a = s[i - 1].feet[f],
          b = s[i].feet[f],
          dt = s[i].t - s[i - 1].t;
        if (dt > 0 && a[1] - lows[f] < PLANT && b[1] - lows[f] < PLANT && Math.hypot(b[0] - a[0], b[2] - a[2]) / dt > STILL) g.fillRect(X(s[i].t) - 1.5, Y(0) + 3, 3, 6);
      }
    });
    key.replaceChildren(
      h("b", { class: "font-semibold text-fg" }, results[0]?.title ?? ""),
      h("span", { class: "inline-flex items-center gap-1.5" }, line2(0), t("Left foot")),
      h("span", { class: "inline-flex items-center gap-1.5" }, line2(1), t("Right foot")),
      h("span", null, t("Highest {top} cm", { top: Math.round(top * 100) })),
    );
  }
  function draw() {
    plot();
    table.set(results);
    offs();
  }
  onTheme(plot);

  return {
    record,
    scan,
    faults,
    /** The frames of the last recording. */
    samples: () => lastSamples.slice(),
    feet: () => host.feet()?.map((s) => s.map((b) => b.name)) ?? null,
    get results() {
      return results.slice();
    },
    trail: (on: boolean) => {
      trailOn = on;
      trail();
      return line.visible;
    },
    /** Studio v2 A3: hand every drawn frame of the clip playing to `sink` (null stops): the root, both feet when the
     *  fighter has them, and `bones` in their order. */
    watch(w: { bones: T.Bone[]; sink(name: string, s: Sample): void } | null) {
      watching = w && { ...w, feet: host.feet() };
      return !!watching?.feet;
    },
    /** The planted stretches of `samples` (the last recording when left out), per foot, by footLocks(). */
    locks: (samples?: Sample[]) => footLocks(samples ?? lastSamples).spans,
    /** U2.1: the speed both planted feet share in `samples` (the last recording when left out), m/s, as the table's Mang
     *  column counts it: the travel a clip played on the spot leaves out. */
    carry(samples?: Sample[]) {
      const { mx, mz } = footLocks(samples ?? lastSamples);
      return +Math.hypot(mx, mz).toFixed(2);
    },
  };
}
