// The studio's motion lab: plays a clip with its travel, samples both feet and the root every drawn frame,
// and reports how far a planted foot slides. "Planted" is the game's own rule for its foot lock
// (src/rin04/player.ts): within 2.5 cm of the foot's lowest point in the clip, moving up or down under 0.3 m/s.
// Plan: STUDIO_PLAN.md, loop 4.
import * as T from "three";
import "./lab.css";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { startTask } from "./ui/tasks";
import { lockWhileBusy } from "./ui/progress";
import { dataTable, measure as unit } from "./ui/table";
import { history } from "./ui/history";
import { toast } from "./toast";

const PLANT = 0.025,
  STILL = 0.3,
  // A planted ankle or toe is this close to the fighter's ground point.
  FLOOR = 0.2;
/** The graph's line for the left and the right foot (Studio v2 L5): blue and orange, apart for colour-blind eyes. */
const FOOT = ["#6b9eff", "#ff9f43"];

interface Sample {
  t: number;
  root: [number, number, number];
  /** The lower of ankle and toe, per foot. */
  feet: [number, number, number][];
}
export interface Motion {
  clip: string;
  frames: number;
  seconds: number;
  /** Straight-line and path length of the root's travel, m. */
  travel: number;
  path: number;
  /** Speed the planted feet share (m/s): the travel a clip drawn in place leaves out. */
  carry: number;
  /** Per foot (left, right): share of frames planted, slide while planted (cm) as drawn and with `carry` taken out
   *  (skate), and the fastest skate (m/s). */
  feet: { planted: number; slide: number; skate: number; fastest: number }[];
}
interface MotionHost {
  pos: T.Vector3;
  now(): { name: string; t?: number; dur?: number };
  play(name: string): boolean;
  inPlace(on: boolean): void;
  still(): boolean;
  clips(): { name: string; dur: number }[];
  bones(): T.Bone[];
  /** Back to the idle stance, nothing left from the last clip. */
  settle(): void;
}

/** Ankle and toe of each side, from bone names (Mixamo, VRoid and Blender conventions). */
function feetOf(bones: T.Bone[]) {
  const side = (re: RegExp) => {
    const own = bones.filter((b) => re.test(b.name));
    const ankle = own.find((b) => /foot|ankle/i.test(b.name) && !/toe|socket/i.test(b.name));
    const toe = own.find((b) => /toe/i.test(b.name));
    return ankle ? [ankle, toe ?? ankle] : null;
  };
  const l = side(/(^|[^a-z])(left|l)([^a-z]|$)|left|_l_|\.l$/i);
  const r = side(/(^|[^a-z])(right|r)([^a-z]|$)|right|_r_|\.r$/i);
  return l && r ? [l, r] : null;
}

/** The numbers of one recording. */
/** Seconds at the start of a clip where it still blends from the pose before: left out of the slide. */
const BLEND = 0.2;

function measure(clip: string, all: Sample[]): Motion {
  // Short clips are kept whole: their blend is most of them.
  const s = all.length > 2 && all[all.length - 1].t - all[0].t > 3 * BLEND ? all.filter((x) => x.t - all[0].t >= BLEND) : all;
  const lows = [0, 1].map((f) => Math.min(...s.map((x) => x.feet[f][1])));
  // Each planted step of each foot: its horizontal velocity and length of time.
  const steps = [0, 1].map((f) => {
    const out: { vx: number; vz: number; dt: number }[] = [];
    // Near its lowest and near the floor: a clip spent in the air (a fall, a flight) has a lowest point too.
    const down = (p: [number, number, number], root: [number, number, number]) => p[1] - lows[f] < PLANT && p[1] - root[1] < FLOOR;
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1].feet[f],
        b = s[i].feet[f],
        dt = s[i].t - s[i - 1].t;
      if (dt > 0 && down(a, s[i - 1].root) && down(b, s[i].root) && Math.abs(b[1] - a[1]) / dt < STILL) out.push({ vx: (b[0] - a[0]) / dt, vz: (b[2] - a[2]) / dt, dt });
    }
    return out;
  });
  // A clip drawn without its travel (the studio's take list has none for Rin) carries both planted feet backwards
  // at the travel speed: the median planted velocity is that travel, and what is left over is the skate.
  const median = (v: number[]) => (v.length ? [...v].sort((a, b) => a - b)[v.length >> 1] : 0);
  const flat = steps.flat(),
    mx = median(flat.map((x) => x.vx)),
    mz = median(flat.map((x) => x.vz));
  const feet = steps.map((st) => {
    let slide = 0,
      skate = 0,
      fastest = 0;
    for (const x of st) {
      slide += Math.hypot(x.vx, x.vz) * x.dt;
      const r = Math.hypot(x.vx - mx, x.vz - mz);
      skate += r * x.dt;
      fastest = Math.max(fastest, r);
    }
    return { planted: +(st.length / Math.max(1, s.length - 1)).toFixed(3), slide: +(slide * 100).toFixed(1), skate: +(skate * 100).toFixed(1), fastest: +fastest.toFixed(2) };
  });
  const first = s[0]?.root ?? [0, 0, 0],
    last = s[s.length - 1]?.root ?? first;
  let path = 0;
  for (let i = 1; i < s.length; i++) path += Math.hypot(s[i].root[0] - s[i - 1].root[0], s[i].root[2] - s[i - 1].root[2]);
  return {
    clip,
    frames: s.length,
    seconds: +((s[s.length - 1]?.t ?? 0) - (s[0]?.t ?? 0)).toFixed(3),
    travel: +Math.hypot(last[0] - first[0], last[2] - first[2]).toFixed(3),
    path: +path.toFixed(3),
    carry: +Math.hypot(mx, mz).toFixed(2),
    feet,
  };
}

export function studioMotion(scene: T.Scene, pane: HTMLElement, host: MotionHost) {
  let recording: { clip: string; samples: Sample[]; feet: T.Bone[][]; last: number; started: number; wall?: number; done: (m: Motion | null) => void } | null = null;
  let lastSamples: Sample[] = [];
  const results: Motion[] = [];
  const p = new T.Vector3();
  const world = (b: T.Bone): [number, number, number] => (b.getWorldPosition(p), [p.x, p.y, p.z]);

  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (...a) {
    before.apply(this, a);
    const r = recording;
    if (!r) return;
    const n = host.now();
    const wall = (performance.now() - r.started) / 1000,
      dur = n.dur ?? host.clips().find((c) => c.name === r.clip)?.dur;
    // A loop the fighter plays without an action clock (Xiao's idle, run, glide) is timed by the wall, for one cycle.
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
      root: [host.pos.x, host.pos.y, host.pos.z],
      feet: r.feet.map(([ankle, toe]) => {
        const a = world(ankle),
          b = world(toe);
        return a[1] <= b[1] ? a : b;
      }),
    });
    if (dur !== undefined && n.t >= dur - 1 / 120) finish();
  };

  let keepStill = true;
  function finish() {
    const r = recording;
    if (!r) return;
    recording = null;
    host.inPlace(keepStill);
    if (r.samples.length < 3) return r.done(null);
    lastSamples = r.samples;
    const m = measure(r.clip, r.samples);
    results.unshift(m);
    if (results.length > 120) results.pop();
    draw();
    trail();
    r.done(m);
  }
  /** Play `clip` once with its travel and measure it. */
  function record(clip: string): Promise<Motion | null> {
    finish();
    const bones = host.bones(),
      feet = feetOf(bones);
    if (!feet) return Promise.resolve(null);
    return new Promise((done) => {
      keepStill = host.still();
      host.inPlace(false);
      recording = { clip, samples: [], feet, last: -1, started: performance.now(), done };
      if (!host.play(clip)) {
        recording = null;
        host.inPlace(keepStill);
        done(null);
      }
    });
  }
  /** Every clip in turn, as a task (Studio v2 L3b: n of N, "Dừng" stops after the clip being measured). */
  async function scan() {
    const list = host.clips().map((c) => c.name),
      out: Motion[] = [],
      t = startTask("Quét tất cả", list.length);
    try {
      for (const c of list) {
        if (t.signal.aborted) break;
        // From the idle stance each time: a blend out of the clip before would count as slide.
        host.settle();
        await new Promise((r) => setTimeout(r, 350));
        const m = await record(c);
        if (m) out.push(m);
        t.step();
        await new Promise((r) => setTimeout(r, 120));
      }
    } finally {
      t.end();
    }
    return out;
  }

  // ---- In the scene: the root's path and the planted frames ----------------------
  const MAX = 2048;
  const line = new T.Line(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(MAX * 3), 3)), new T.LineBasicMaterial({ color: 0x2f6bff, depthTest: false, transparent: true }));
  const prints = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(MAX * 3), 3)), new T.PointsMaterial({ color: 0xff5a1f, size: 6, sizeAttenuation: false, depthTest: false, transparent: true }));
  for (const o of [line, prints]) {
    o.frustumCulled = false;
    o.renderOrder = 999;
    o.visible = false;
  }
  scene.add(line, prints);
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
  }

  // ---- Drawer ----------------------------------------------------------------
  const head = h("div", { class: "chips" });
  const graph = h("canvas", { class: "lab-graph", width: 600, height: 240 });
  // Studio v2 L5: one row per recording, newest first until a column is sorted (src/studio/ui/table.ts).
  const SKATE = 15;
  const table = dataTable<Motion>({
    id: "motion",
    label: "Trượt chân từng clip",
    class: "lab-table",
    empty: "Chưa đo clip nào. Bấm Đo clip này, hoặc Quét tất cả.",
    columns: [
      { id: "clip", label: "Clip", value: (m) => m.clip },
      { id: "left", label: "Trượt trái", title: "Quãng chân trái trượt khi chạm đất, đã trừ tốc độ mang, cm", num: true, value: (m) => m.feet[0].skate, cell: (m) => unit(m.feet[0].skate, 1, "cm") },
      { id: "right", label: "Trượt phải", title: "Quãng chân phải trượt khi chạm đất, đã trừ tốc độ mang, cm", num: true, value: (m) => m.feet[1].skate, cell: (m) => unit(m.feet[1].skate, 1, "cm") },
      {
        id: "planted",
        label: "Chạm đất",
        title: "Phần khung chân trái và chân phải chạm đất, %",
        num: true,
        value: (m) => m.feet[0].planted + m.feet[1].planted,
        cell: (m) => `${Math.round(m.feet[0].planted * 100)}/${Math.round(m.feet[1].planted * 100)}\u00a0%`,
      },
      { id: "carry", label: "Mang", title: "Tốc độ chung của hai chân chạm đất (quãng di chuyển clip không kèm), m/s", num: true, value: (m) => m.carry, cell: (m) => unit(m.carry, 2, "m/s") },
    ],
    flag: (m) => {
      const worst = Math.max(m.feet[0].skate, m.feet[1].skate);
      return worst > SKATE ? `trượt ${unit(worst, 1, "cm")}, quá ${SKATE} cm` : null;
    },
    title: (m) => `${m.frames} khung, ${m.seconds} s; gốc đi ${m.travel} m; trượt như vẽ ${m.feet[0].slide}/${m.feet[1].slide} cm; trượt nhanh nhất ${m.feet[0].fastest}/${m.feet[1].fastest} m/s`,
  });
  const foot = h(
    "p",
    { class: "st-soon" },
    "Trượt (cm): quãng chân trượt khi đang chạm đất (cách điểm thấp nhất dưới 2,5 cm, theo quy tắc khóa chân của game), đã trừ tốc độ chung của hai chân (cột mang): clip trong danh sách không kèm quãng di chuyển của game.",
  );
  pane.append(head, graph, table.root, foot);
  /** A button in the drawer's head, as a command (Studio v2 L1). */
  const add = (id: string, text: string, title: string, act: () => void) => {
    commands.add({ id, title, group: "Chuyển động", run: act });
    const b = button({ variant: "bare", cmd: id, attrs: { title } }, text);
    head.append(b);
    return b;
  };
  let busy = false;
  const record1 = add("motion.record", "● Đo clip này", "Phát clip đang chọn một lần, có di chuyển, và đo hai chân", () => {
    const c = host.now().name;
    if (!busy && c) {
      busy = true;
      void record(c).finally(() => (busy = false));
    }
  });
  const scanAll = add("motion.scanAll", "▶ Quét tất cả", "Đo lần lượt mọi clip của mục này", () => {
    if (busy) return;
    busy = true;
    void scan().finally(() => (busy = false));
  });
  for (const b of [record1, scanAll]) lockWhileBusy(b);
  const trailButton = add("motion.trail", "Vết", "Vẽ đường đi của gốc và các khung chân chạm đất", () => {
    trailOn = !trailOn;
    trailButton.setAttribute("aria-pressed", String(trailOn));
    trail();
  });
  // Studio v2 L6: at once, with "Hoàn tác" in the message for 8 s (src/studio/ui/history.ts).
  add("motion.clear", "Xóa", "Xóa bảng", () => {
    if (!results.length && !lastSamples.length) return;
    const was = { results: results.slice(), samples: lastSamples };
    const put = (r: Motion[], s: Sample[]) => {
      results.splice(0, results.length, ...r);
      lastSamples = s;
      trail();
      draw();
    };
    put([], []);
    const e = history.push({ label: "Xóa bảng Chuyển động", undo: () => put(was.results, was.samples), redo: () => put([], []) });
    toast("Đã xóa bảng Chuyển động", { action: { label: "Hoàn tác", run: () => history.take(e) } });
  });

  function plot() {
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
    g.fillStyle = "#ffffff14";
    g.fillRect(0, Y(PLANT), W, Y(0) - Y(PLANT));
    [0, 1].forEach((f) => {
      g.strokeStyle = FOOT[f];
      g.lineWidth = 2;
      g.setLineDash(f ? [8, 5] : []);
      g.beginPath();
      s.forEach((x, i) => (i ? g.lineTo : g.moveTo).call(g, X(x.t), Y(x.feet[f][1] - lows[f])));
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = "#ff8266";
      for (let i = 1; i < s.length; i++) {
        const a = s[i - 1].feet[f],
          b = s[i].feet[f],
          dt = s[i].t - s[i - 1].t;
        if (dt > 0 && a[1] - lows[f] < PLANT && b[1] - lows[f] < PLANT && Math.hypot(b[0] - a[0], b[2] - a[2]) / dt > STILL) g.fillRect(X(s[i].t) - 1.5, Y(0) + 3, 3, 6);
      }
    });
    g.fillStyle = "#ededed";
    g.font = "18px system-ui";
    g.fillText(`${results[0]?.clip ?? ""}  ·  trái: xanh dương, nét liền · phải: cam, nét đứt · cao ${Math.round(top * 100)} cm`, 10, 20);
  }
  function draw() {
    plot();
    table.set(results);
  }

  return {
    record,
    scan,
    /** The frames of the last recording. */
    samples: () => lastSamples.slice(),
    feet: () => feetOf(host.bones())?.map((s) => s.map((b) => b.name)) ?? null,
    get results() {
      return results.slice();
    },
    trail: (on: boolean) => {
      trailOn = on;
      trail();
      return line.visible;
    },
  };
}
