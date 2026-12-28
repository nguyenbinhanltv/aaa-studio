// The studio's motion lab: poses a clip with its travel on each frame of its own rate, by seeking (posed.ts), reads both
// feet and the root there, and reports how far a planted foot slides. Nothing plays, so the numbers are the same every
// time, however fast the page draws. "Planted" is the game's own rule for its foot lock (the old fight's foot lock): within
// 2.5 cm of the foot's lowest point in the clip, moving up or down under 0.3 m/s.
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
import type { Feet, Now, SubjectKind } from "./subject";
import { footLocks, lowest, PLANT, STILL, type Sample } from "./footlocks";
import { eachPose, framesOf, timeOf, type Player, type PosedHost } from "./posed";
import type { Clip } from "./timeline";
import { faultCheck, type FaultHost } from "./faultcheck";
import { onTheme } from "./ui/theme";
import { tokenColour } from "./ui/token-colour";

/** The graph's line for the left and the right foot (Studio v2 L5): blue and orange, apart for colour-blind eyes. */
const FOOT = ["--st-foot-l", "--st-foot-r"] as const;

/** A clip's name as the clip list shows it. */
export const clipTitle = (c: Pick<Clip, "name" | "label">) => c.label ?? c.name.replace(/_/g, " ");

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
  taken: NonNullable<SubjectKind["taken"]>;
  now(): Now;
  /** An effect's own clip has the bar: it moves no feet. */
  effect(): boolean;
  /** Who plays an attached clip, which stands in front of the item's own. */
  lender(): Player;
}

/** The most rows the table keeps: a character with the longest list of clips, scanned a few times. */
const ROWS = 500;

/** The numbers of one clip. */
function measure(clip: string, title: string, s: Sample[]): Motion {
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
  let lastSamples: Sample[] = [];
  /** The item they are of, by its id and a foot of it. Their path is drawn while it stands there, and neither beside another
   *  nor beside another model that came in its place under the same id. */
  let lastOf: { item: string; foot: WeakRef<T.Object3D> } | null = null;
  const standsHere = (o?: T.Object3D) => {
    while (o?.parent) o = o.parent;
    return o === scene;
  };
  const path = () => (lastOf?.item === host.item() && standsHere(lastOf.foot.deref()) ? lastSamples : []);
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
    // Another item came, or the one of the path is back.
    if (line.visible !== (trailOn && path().length > 1)) trail();
    const w = watching;
    if (!w) return;
    const n = host.now();
    if (n.name && n.t !== undefined)
      w.sink(n.name, {
        t: n.t,
        root: rootNow(),
        feet: w.feet ? w.feet.map(([ankle, toe]) => lower(ankle, toe)) : [],
        bones: w.bones.map(world),
        taken: host.taken(),
      });
  });

  /** The last one measured in view: its graph, its path and the table. */
  function show() {
    first(slides);
    draw();
    trail();
  }
  /** Measure each of `clips` for whoever plays them; `task` is asked for at each pause, with the frames read of the clip it
   *  comes in, and `each` told of every clip that was read: its numbers, or null for one of fewer than three frames. */
  async function read(clips: readonly Clip[], by: PosedHost, task: (frames: number) => Task, each: (m: Motion | null) => void) {
    const feet = host.feet();
    if (!feet) return;
    const of = { item: host.item(), foot: new WeakRef<T.Object3D>(feet[0][0]) };
    let samples: Sample[] = [],
      seen = performance.now(),
      unseen = false;
    await eachPose(
      by,
      clips,
      () => task(samples.length),
      (c, f) => {
        if (!f) samples = [];
        samples.push({ t: timeOf(c, f), root: rootNow(), feet: feet.map(([ankle, toe]) => lower(ankle, toe)) });
      },
      (c) => {
        if (samples.length < 3) return each(null);
        [lastSamples, lastOf] = [samples, of];
        const m = measure(c.name, clipTitle(c), samples);
        results.unshift(m);
        if (results.length > ROWS) results.pop();
        each(m);
        // Twice a second, and not for each of a hundred clips.
        unseen = performance.now() - seen < 500;
        if (!unseen) show(), (seen = performance.now());
      },
    );
    if (unseen) show();
  }
  /** The clip on the bar, or one of the item's by name; null when nothing was measured. */
  async function record(name?: string): Promise<Motion | null> {
    const on = host.clip(),
      clip = !name || on?.name === name ? on : host.clips().find((c) => c.name === name);
    if (!clip) return null;
    const c = clipTitle(clip);
    let task: Task | undefined,
      got: Motion | null = null;
    try {
      await read(
        [clip],
        // Detached, or another clip chosen in the middle: what plays then is not this one.
        clip === on && host.borrowed() ? { ...host, subject: host.lender, item: () => `${host.item()} ${host.clip()?.name}` } : host,
        (frames) => {
          // Most clips are read before the first pause, and need no bar.
          task ??= startTask(t("Measure {c}", { c }), framesOf(clip));
          task.step(frames - task.done.peek());
          return task;
        },
        (m) => {
          got = m;
          // Research Chuyển động UI 2: a run that measures nothing says why.
          if (!m) toast(t("Cannot measure {c}: it has fewer than three frames.", { c }));
        },
      );
    } finally {
      task?.end();
    }
    return got;
  }
  /** Every clip in turn, as a task (Studio v2 L3b: n of N; "Dừng" keeps those measured so far). One that grows as it is
   *  played has no frames to read ahead. */
  async function scan() {
    const list = host.clips().filter((c) => !c.open && !c.written?.dead),
      out: Motion[] = [];
    // Without feet there is nothing to measure.
    if (!host.feet()) return out;
    const task = startTask(t("Scan every clip"), list.length);
    try {
      await read(
        list,
        host,
        () => task,
        (m) => {
          if (m) out.push(m);
          task.step();
        },
      );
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
    const s = path().slice(0, MAX);
    const a = line.geometry.attributes.position as T.BufferAttribute,
      b = prints.geometry.attributes.position as T.BufferAttribute;
    s.forEach((x, i) => a.setXYZ(i, x.root[0], x.root[1] + 0.01, x.root[2]));
    let n = 0;
    const low = [0, 1].map((f) => lowest(s, f));
    for (let i = 1; i < s.length && n < MAX; i++)
      for (const f of [0, 1]) {
        const q = s[i].feet[f];
        if (q[1] - low[f] < PLANT && n < MAX) b.setXYZ(n++, q[0], q[1], q[2]);
      }
    a.needsUpdate = b.needsUpdate = true;
    line.geometry.setDrawRange(0, s.length);
    prints.geometry.setDrawRange(0, n);
    line.visible = prints.visible = trailOn && s.length > 1;
    // Lit only while something is drawn; the choice is kept for the next measure.
    pressed(trailButton, line.visible);
  }

  // ---- Drawer ----------------------------------------------------------------
  // UX9: the two measures first, the trail and the clearing at the other end; the graph and its key come with a measure.
  const head = h("div", { class: "flex scroll-mt-5 flex-wrap items-center gap-2 pb-2 [&>button]:w-auto" });
  const graph = h("canvas", { class: "lab-graph", width: 600, height: 240 });
  const key = h("p", { class: "m-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-dim" });
  const line2 = (f: number) => h("span", { class: "inline-block h-0 w-5 border-0 border-t-2 " + (f ? "border-dashed" : "border-solid"), style: { borderTopColor: `var(${FOOT[f]})` }, "aria-hidden": "true" });
  const drawn = h("div", { class: "my-3 flex flex-col gap-1", hidden: true }, key, graph);
  // Studio v2 L5: one row per clip measured, newest first until a column is sorted (apps/studio/ui/table.ts).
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
  /** A button in the drawer's head, as a command (Studio v2 L1); `why` says what keeps it from doing anything now, `plays` that it poses clips on the stage. */
  const add = (id: string, pic: "circleDot" | "play" | "footprints" | "trash", variant: "secondary" | "outline" | "ghost", text: string, title: string, act: () => void | Promise<void>, why?: () => string | undefined, plays = false) => {
    const c = { id, title, group: t("Motion"), run: act, ...(why && { enabled: () => !why(), why }) };
    // U1.4: the two that pose clips on the stage are exclusive jobs: off while another runs.
    commands.add(plays ? job(c) : c);
    const b = button({ variant, size: "sm", cmd: id, attrs: { title } }, icon(pic), text);
    head.append(b);
    return b;
  };
  /** Why nothing of the item, not the clip on the bar, or not all its clips can be measured. One that grows as it is
   *  played would begin again; an attached one is measured on an item without clips, too. */
  const noFeet = () => (host.feet() ? undefined : t("This item has no feet to measure"));
  const nothing = () => (host.clip() ? undefined : noClip()) ?? noFeet();
  const grows = () => (host.clip()?.open ? t("Choose another clip first: measuring would start this one over") : undefined);
  const noRecord = () => nothing() ?? (!host.clip() ? t("Choose a clip in the list first") : host.effect() ? t("An effect has no feet to measure") : grows());
  const noScan = () => noClip() ?? noFeet() ?? (host.borrowed() ? t("Choose one of the item's own clips first") : grows());
  const record1 = add("motion.record", "circleDot", "secondary", t("Measure this clip"), t("Read every frame of the chosen clip, travelling, and measure both feet"), async () => void (await record()), noRecord, true);
  const scanAll = add("motion.scanAll", "play", "outline", t("Scan every clip"), t("Measure every clip of this item, one after another"), async () => void (await scan()), noScan, true);
  for (const b of [record1, scanAll]) lockWhileBusy(b);
  head.append(faults.button);
  /** Why there is no path to draw. */
  const noTrail = () => (path().length > 1 ? undefined : (nothing() ?? t("Measure a clip first: there is no path to draw yet")));
  const trailButton = add("motion.trail", "footprints", "outline", t("Trail"), t("Draw the root's path and the frames with a planted foot"), () => {
    trailOn = !trailOn;
    trail();
  }, noTrail);
  pressed(trailButton, false);
  // Studio v2 L6: at once, with "Hoàn tác" in the message for 8 s (apps/studio/ui/history.ts). Both lists of the tab go.
  const clearButton = add("motion.clear", "trash", "ghost", t("Clear"), t("Clear the Motion results"), () => {
    if (!results.length && !lastSamples.length && !faults.found) return;
    const was = [results.slice(), lastSamples, faults.found] as const,
      item = host.item(),
      of = lastOf;
    const put = (r: readonly Motion[], s: Sample[], f: typeof faults.found) => {
      results.splice(0, results.length, ...r);
      [lastSamples, lastOf] = [s, of];
      faults.put(item, f);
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
    const none = nothing(),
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
    const lows = [0, 1].map((f) => lowest(s, f));
    const top = s.reduce((h, x) => Math.max(h, x.feet[0][1] - lows[0], x.feet[1][1] - lows[1]), 0.2);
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
    /** The frames of the last clip measured. */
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
    /** The planted stretches of `samples` (those of the last clip measured when left out), per foot, by footLocks(). */
    locks: (samples?: Sample[]) => footLocks(samples ?? lastSamples).spans,
    /** U2.1: the speed both planted feet share in `samples` (the last clip measured when left out), m/s, as the table's Mang
     *  column counts it: the travel a clip played on the spot leaves out. */
    carry(samples?: Sample[]) {
      const { mx, mz } = footLocks(samples ?? lastSamples);
      return +Math.hypot(mx, mz).toFixed(2);
    },
  };
}
