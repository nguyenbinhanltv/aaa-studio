// Studio v2 A3: the animation viewer's inspector (`__studio.inspect`, the "Soi clip" tab of the Hoạt ảnh workspace).
// It wraps the timeline (apps/studio/timeline.ts) and adds what the plan's section 7 asks of it:
//   - each clip's own frame rate: a clip without `fps` gets the median step between the keys of its tracks in the GLB
//     the game plays it from (RATE_SOURCE below), read once with the game's GLTFLoader and meshopt
//     decoder, meshes left out; frame numbers are round(t * fps);
//   - bone markers: the motion lab's sampler (apps/studio/motion.ts) also takes up to six bones every drawn frame; each
//     bone's path is drawn with a cross on every frame of the clip;
//   - foot-lock markers: the motion lab's rule for a planted foot (footLocks(): within 2.5 cm of its lowest, under
//     0.3 m/s, the old fight's foot-lock rule) drawn as rings on the floor, coloured by how far the foot slid while
//     planted, and as the "Khóa chân" lane of the dock (apps/studio/ui/lanes.ts);
//   - quick attach: a clip of another item of the book (apps/studio/characters/registry.ts) or of a file from this
//     machine, matched to the subject's bones by track name (PropertyBinding.parseTrackName); refused under 90 % or
//     without the clip's root bone. It runs on a Studio AnimationMixer, posed after the game's own update, while the
//     game's clock stands at rate 0; detach() gives the clock and the clip on the bar back. No retargeting (plan
//     section 11).
// Rule R2: nothing here writes the DOM from the frame loop. The markers are one LineSegments drawn with the rig's line
// material settings (apps/studio/rig.ts warms that program), rebuilt only when a new frame was sampled.
import { t } from "./lang";
import * as T from "three";
import { renderHooks } from "./renderhooks";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { fpsOf, type Clip, type timeline } from "./timeline";
import { footLocks, type FootLock, type Sample } from "./footlocks";
import { clipTitle, type studioMotion } from "./motion";
import { markStudio } from "./characters/model";
import type { CharacterEntry } from "./characters/registry";
import type { MeasuredLocks } from "./ui/lanes";
import { commands } from "./ui/commands";
import { history } from "./ui/history";
import { refill } from "./ui/refill";
import { h } from "./ui/dom";
import { emptyState } from "./ui/bits";
import { button, offWhy } from "./ui/button";
import { pressed, selectField } from "./ui/field";
import { dataTable, int, measure as unit } from "./ui/table";
import { asks, job, startTask } from "./ui/tasks";
import { lockWhileBusy } from "./ui/progress";
import { effect, type Read } from "./ui/store";
import { tokenColour } from "./ui/token-colour";
import { toast } from "./toast";

export interface ClipRef {
  id: string;
  /** The item it belongs to ("hiyuki", "tacet"…), or "file" for a file from this machine. */
  item: string;
  name: string;
  /** Its own frame rate; null while the GLB it is read from has not come in. */
  fps: number | null;
  frames: number | null;
  dur: number;
  source: "game" | "file";
}
export interface AttachReport {
  ok: boolean;
  /** Bones the clip's tracks name that the subject has, of all it names. */
  matched: number;
  total: number;
  /** The subject has the clip's root bone (and its own rig root). */
  root: boolean;
  missing: string[];
  /** Why it was refused, in words; empty when it went on. */
  reason: string;
}

/** Below this share of matched bones a clip is refused. */
const MATCH = 0.9;
/** At most this many bones carry markers. */
const MAX_BONES = 6;
/** The marker line's vertices (trails, frame crosses and rings). */
const MAX = 48000;
const CROSS = 0.008,
  RING = 0.07,
  RING_SIDES = 24;
/** A planted stretch that slid less than this is green, less than the second amber, more red (cm). */
const SLIDE_OK = 1,
  SLIDE_BAD = 3;
const BONE_INKS = [1, 2, 3, 4, 5, 6].map((n) => `--st-ink-bone-${n}` as const);
const FOOT = [t("Left"), t("Right")];

/** Where clips are read from: every .glb of the book that is served from public/. */
interface Source {
  id: string;
  item: string;
  label: string;
  url: string;
}
const sourcesOf = (book: readonly CharacterEntry[]): Source[] => [
  ...book.flatMap((e) =>
    e.files
      .filter((f) => f.startsWith("public/") && f.endsWith(".glb"))
      .map((f) => {
        const base = f.slice(f.lastIndexOf("/") + 1, -4);
        return { id: `${e.id}:${base}`, item: e.id, label: `${e.name} · ${base}.glb`, url: "/" + f.slice("public/".length) };
      }),
  ),
];
/** The GLB whose keys give an item's clips their rate: the one the game's mixer plays them from. None since 2026-12-21:
 *  the old fighter's clips were the only ones read so; the stand-in fighter has no clips. */
const RATE_SOURCE: Record<string, string> = {};

interface Loaded {
  clips: T.AnimationClip[];
  /** The file's nodes by name, for each clip's root bone. */
  nodes: Map<string, T.Object3D>;
}
/** A GLB's clips and node tree, read with the game's loader; meshes, materials and textures are never built. */
function readClips(url: string): Promise<Loaded> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: "studio_clips_only", loadMesh: () => Promise.resolve(new T.Group()) }) as never);
  return loader.loadAsync(url).then((g) => {
    const nodes = new Map<string, T.Object3D>();
    g.scene.traverse((o) => nodes.has(o.name) || nodes.set(o.name, o));
    return { clips: g.animations, nodes };
  });
}

/** The median step between keys of all the clip's tracks, as a frame rate (a whole number when it is within 0.05 of one).
 *  Null when they are farther apart than frames ever are: a clip with a key for each pose is read at the usual rate. */
export function keyRate(clip: T.AnimationClip): number | null {
  const gaps: number[] = [];
  for (const tr of clip.tracks) for (let i = 1; i < tr.times.length; i++) if (tr.times[i] - tr.times[i - 1] > 1e-6) gaps.push(tr.times[i] - tr.times[i - 1]);
  if (!gaps.length) return null;
  gaps.sort((a, b) => a - b);
  const fps = 1 / gaps[gaps.length >> 1];
  if (fps < 6) return null;
  return Math.abs(fps - Math.round(fps)) < 0.05 ? Math.round(fps) : +fps.toFixed(2);
}

const nodeOf = (track: T.KeyframeTrack) => T.PropertyBinding.parseTrackName(track.name).nodeName;
/** The topmost bone above `b`. */
function topOf(b: T.Object3D) {
  while ((b.parent as T.Bone | null)?.isBone) b = b.parent!;
  return b;
}

export interface InspectHost {
  scene: T.Scene;
  tl(): ReturnType<typeof timeline>;
  /** The item on stage, and its key with the fighter out (changes when either does). */
  item(): string;
  key(): string;
  /** The book's entry of the item on stage. */
  entry(): CharacterEntry | undefined;
  /** The timeline's clips of the item on stage. */
  clips(): Clip[];
  /** The item is loaded: what has no clip or bone now has none. */
  whole(): boolean;
  /** The item's file did not come: its clips and bones are in it. */
  lost(): boolean;
  /** The subject's body bones (apps/studio/rig.ts bones()). */
  bones(): T.Bone[];
  /** The game's clock (0 stops it). */
  rate(r?: number): number;
  /** The clip runs or stands as the user has it, also if an agent held it for a picture. */
  giveBack(): void;
  /** What plays on the bar (apps/studio/studio.ts nowOf). */
  now(): { name: string; t?: number; dur?: number };
  motion: ReturnType<typeof studioMotion>;
  /** The "Soi clip" tab is on screen. */
  shown: Read<boolean>;
  /** The project's book of characters (its characters capability), whose public GLBs are clip sources. */
  book: readonly CharacterEntry[];
}

export function studioInspect(pane: HTMLElement, host: InspectHost) {
  const SOURCES = sourcesOf(host.book);
  // ---- Frame rates -------------------------------------------------------------------------------------------
  const files = new Map<string, Promise<Loaded>>();
  const load = (url: string) => {
    let p = files.get(url);
    if (!p) {
      p = readClips(url);
      files.set(url, p);
      p.catch(() => files.delete(url));
    }
    return p;
  };
  const rates = new Map<string, Map<string, number | null>>();
  const pending = new Map<string, Promise<void>>();
  let ratesIn: (() => void) | null = null;
  /** Rates of an item's clips, loading them once; resolves when they are known (or could not be read). */
  function ratesOf(item: string): Promise<void> {
    const src = SOURCES.find((s) => s.id === RATE_SOURCE[item]);
    if (!src || rates.has(item)) return Promise.resolve();
    let p = pending.get(item);
    if (!p) {
      p = load(src.url).then(
        (l) => {
          rates.set(item, new Map(l.clips.map((c) => [c.name, keyRate(c)])));
          ratesIn?.();
        },
        () => void rates.set(item, new Map()),
      );
      pending.set(item, p);
    }
    return p;
  }
  /** The clips with the rate of their keys where they have none of their own (apps/studio/mount/playback.ts). */
  function rated(item: string, list: Clip[]): Clip[] {
    if (list.every((c) => c.fps)) return list;
    const r = rates.get(item);
    if (!r) {
      void ratesOf(item);
      return list;
    }
    return list.map((c) => (c.fps || !r.get(c.name) ? c : { ...c, fps: r.get(c.name)! }));
  }

  // ---- Clip refs ---------------------------------------------------------------------------------------------
  const loaded: { ref: ClipRef; clip: T.AnimationClip; nodes: Map<string, T.Object3D>; label: string }[] = [];
  const refOf = (item: string, c: Clip): ClipRef => ({ id: `${item}:${c.name}`, item, name: c.name, fps: c.fps ?? null, frames: c.fps ? Math.round(c.dur * c.fps) : null, dur: c.dur, source: "game" });
  function clips(): ClipRef[] {
    const item = host.item();
    return [...host.clips().map((c) => refOf(item, c)), ...loaded.map((l) => l.ref)];
  }
  /** Read a source of the book (its id), a URL or a file from this machine: its clips become refs of source "file". */
  async function loadClips(from: string | File): Promise<ClipRef[]> {
    const src = typeof from === "string" ? SOURCES.find((s) => s.id === from) : undefined;
    const label = src?.label ?? (typeof from === "string" ? from.slice(from.lastIndexOf("/") + 1) : from.name);
    const item = src?.item ?? "file";
    let l: Loaded;
    if (typeof from === "string") l = await load(src?.url ?? from);
    else {
      const url = URL.createObjectURL(from);
      try {
        l = await readClips(url);
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    const key = src?.id ?? label;
    return l.clips.map((clip) => {
      const id = `${key}:${clip.name}`;
      const had = loaded.find((x) => x.ref.id === id);
      if (had) return had.ref;
      const fps = keyRate(clip);
      const ref: ClipRef = { id, item, name: clip.name, fps, frames: fps ? Math.round(clip.duration * fps) : null, dur: clip.duration, source: "file" };
      loaded.push({ ref, clip, nodes: l.nodes, label });
      return ref;
    });
  }

  // ---- Quick attach ------------------------------------------------------------------------------------------
  const PREFIX = "attach:";
  let attached: {
    ref: ClipRef;
    key: string;
    clip: Clip;
    mixer: T.AnimationMixer;
    action: T.AnimationAction;
    top: T.Object3D;
    saved: [T.Object3D, T.Vector3, T.Quaternion, T.Vector3][];
    before: { clip: string | null; t: number | undefined; stopped: boolean; rate: number };
  } | null = null;
  let time = 0,
    speed = 1,
    wall = 0,
    over = false;
  let report: AttachReport | null = null;

  function check(ref: ClipRef, to: string): { report: AttachReport; top?: T.Object3D; names?: Map<string, T.Object3D>; tracks?: T.KeyframeTrack[] } {
    const fail = (reason: string, part: Partial<AttachReport> = {}) => ({ report: { ok: false, matched: 0, total: 0, root: false, missing: [], reason, ...part } });
    const l = loaded.find((x) => x.ref.id === ref.id);
    if (!l) return fail(t("This clip was not opened from a file or another item."));
    if (to !== host.item()) return fail(t("A clip can only be attached to the item on stage."));
    const bones = host.bones();
    if (!bones.length) return fail(t("This item has no skeleton."));
    const top = topOf(bones[0]);
    const names = new Map<string, T.Object3D>();
    top.traverse((o) => names.has(o.name) || names.set(o.name, o));
    const wanted = [...new Set(l.clip.tracks.map(nodeOf))];
    const missing = wanted.filter((n) => !names.has(n));
    const matched = wanted.length - missing.length;
    // The clip's root: its topmost bone in its own file (none of the bones above it has a track).
    const set = new Set(wanted);
    const roots = wanted.filter((n) => {
      let o = l.nodes.get(n)?.parent;
      for (; o; o = o.parent) if (set.has(o.name)) return false;
      return true;
    });
    const clipRoot = roots[0] ?? wanted[0];
    const rigRoot = host.entry()?.rigRoot;
    const rootOk = names.has(clipRoot) && (!rigRoot || names.has(T.PropertyBinding.sanitizeNodeName(rigRoot)));
    const share = wanted.length ? matched / wanted.length : 0;
    const reason = !wanted.length
      ? t("The clip has no tracks.")
      : !rootOk
        ? t("The root bone {x} is missing.", { x: (names.has(clipRoot) ? rigRoot : clipRoot) ?? "" })
        : share < MATCH
          ? t("Only {share}% of the bones match, under {MATCH}%.", { share: Math.round(share * 100), MATCH: MATCH * 100 })
          : "";
    const r: AttachReport = { ok: !reason, matched, total: wanted.length, root: rootOk, missing, reason };
    return { report: r, top, names, tracks: l.clip.tracks.filter((t) => names.has(nodeOf(t))) };
  }

  /** Put the clip on the subject's bones, or refuse it; the report says which. */
  function attach(c: ClipRef | string, to = host.item(), record = true): AttachReport {
    const ref = typeof c === "string" ? clips().find((x) => x.id === c) : c;
    if (!ref) return (report = { ok: false, matched: 0, total: 0, root: false, missing: [], reason: t("There is no clip {c}", { c: String(c) }) });
    const tl = host.tl();
    const got = check(ref, to);
    report = got.report;
    drawReport();
    if (!got.report.ok) return got.report;
    const l = loaded.find((x) => x.ref.id === ref.id)!;
    host.giveBack();
    const before = attached?.before ?? { clip: tl.clip, t: nowT(), stopped: tl.stopped, rate: host.rate() };
    release();
    const clip = new T.AnimationClip(l.clip.name, l.clip.duration, got.tracks!);
    const mixer = new T.AnimationMixer(got.top!);
    const action = mixer.clipAction(clip);
    action.setLoop(T.LoopRepeat, Infinity).play();
    const saved: [T.Object3D, T.Vector3, T.Quaternion, T.Vector3][] = [];
    for (const n of new Set(got.tracks!.map(nodeOf))) {
      const o = got.names!.get(n)!;
      saved.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
    }
    attached = {
      ref,
      key: host.key(),
      clip: { name: PREFIX + l.clip.name, label: t("{name} · attached from {label}", { name: l.clip.name, label: l.label }), group: t("Attached clip"), dur: l.clip.duration, fps: ref.fps ?? undefined },
      mixer,
      action,
      top: got.top!,
      saved,
      before,
    };
    time = 0;
    over = false;
    // The game's clock stands still while the Studio's mixer has the bones.
    host.rate(0);
    tl.pick(attached.clip.name);
    drawAttach();
    if (record) history.push({ label: t("Attach {name}", { name: l.clip.name }), undo: () => detach(), redo: () => attach(ref, to, false) });
    return got.report;
  }
  /** Seconds into the clip on the bar, when it is the one playing. */
  const nowT = () => {
    const n = host.now();
    return host.tl().clip === n.name ? n.t : undefined;
  };
  /** Take the Studio's mixer off the bones and put back what it moved. */
  function release() {
    const a = attached;
    if (!a) return null;
    a.action.stop();
    a.mixer.stopAllAction();
    a.mixer.uncacheRoot(a.top);
    for (const [o, p, q, s] of a.saved) {
      o.position.copy(p);
      o.quaternion.copy(q);
      o.scale.copy(s);
    }
    attached = null;
    return a;
  }
  /** Back to the game's clip: its clock, and the clip that was on the bar where it stood. `restore` false: only the clock. */
  function detach(restore = true, record = true) {
    const a = release();
    if (!a) return false;
    host.rate(a.before.rate);
    const tl = host.tl();
    if (restore) {
      if (a.before.clip && tl.pick(a.before.clip)) {
        if (a.before.stopped) tl.seek(a.before.t ?? 0);
      } else tl.reset();
    }
    drawAttach();
    if (record && restore) history.push({ label: t("Detach {name}", { name: a.ref.name }), undo: () => attach(a.ref, host.item(), false), redo: () => detach(true, false) });
    return true;
  }

  // ---- Markers -----------------------------------------------------------------------------------------------
  const marks = { bones: [] as string[], feet: false, bonesOn: false };
  const buffer = new Map<number, Sample>();
  let bufKey = "",
    lastT = -1,
    dirty = false,
    published = false;
  let locks: FootLock[][] = [[], []];
  let lanesLocks: MeasuredLocks | null = null;
  const material = new T.LineBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, toneMapped: false, transparent: true });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(MAX * 3), 3));
  geometry.setAttribute("color", new T.BufferAttribute(new Float32Array(MAX * 3), 3));
  geometry.setDrawRange(0, 0);
  const lines = markStudio(new T.LineSegments(geometry, material));
  lines.name = "studio_markers";
  lines.frustumCulled = false;
  lines.renderOrder = 999;
  lines.visible = false;
  host.scene.add(lines);

  const on = () => marks.bonesOn || marks.feet;
  const boneObjects = () => {
    const all = host.bones();
    return marks.bones.map((n) => all.find((b) => b.name === n)).filter((b): b is T.Bone => !!b);
  };
  /** The default bones: both hands, the weapon's tip, the head. */
  function defaults() {
    const names = host.bones().map((b) => b.name);
    const pick = (re: RegExp) => names.find((n) => re.test(n) && !/finger|index|thumb|middle|ring|pinky|socket_l/i.test(n));
    return [pick(/(^|_)(l|left)_?hand$|lefthand$|hand[._]l$/i), pick(/(^|_)(r|right)_?hand$|righthand$|hand[._]r$/i), pick(/weapon_tip|blade_tip|tip$/i), pick(/(^|_)head$/i)].filter((n): n is string => !!n);
  }
  function rewatch() {
    buffer.clear();
    published = false;
    locks = [[], []];
    lanesLocks = null;
    dirty = true;
    host.motion.watch(on() ? { bones: marks.bonesOn ? boneObjects() : [], sink } : null);
    drawLocks();
  }
  function sink(name: string, s: Sample) {
    const tl = host.tl(),
      c = tl.current;
    if (!c || name !== c.name) return;
    // Off the spot, a new round of the clip starts a new trail.
    if (!tl.still && !tl.stopped && s.t < lastT - 1e-6) {
      buffer.clear();
      published = false;
    }
    lastT = s.t;
    const f = Math.round(s.t * fpsOf(c)),
      had = buffer.has(f);
    buffer.set(f, s);
    // A frame seen again (a loop held on the spot, a step back) changes nothing worth drawing once the clip is whole.
    if (!had || !published) dirty = true;
  }
  const sorted = () => [...buffer.entries()].sort((a, b) => a[0] - b[0]).map(([, s]) => s);
  /** Every frame of the clip on the bar has been sampled. Played in a loop, the first and last frames are where one
   *  round meets the next, which the game starts again a step in: a frame drawn every 1/60 s can miss them each time,
   *  so there they may be left out. */
  function complete() {
    const tl = host.tl(),
      c = tl.current;
    if (!c) return false;
    const last = Math.round((c.dur - 1e-3) * fpsOf(c)),
      ends = !(tl.loop && !tl.stopped);
    for (let f = ends ? 0 : 1; f <= (ends ? last : last - 1); f++) if (!buffer.has(f)) return false;
    return true;
  }
  const colour = new T.Color();
  function rebuild() {
    dirty = false;
    const s = sorted();
    const pos = geometry.attributes.position as T.BufferAttribute,
      col = geometry.attributes.color as T.BufferAttribute;
    let n = 0;
    const put = (x: number, y: number, z: number) => {
      if (n >= MAX) return;
      pos.setXYZ(n, x, y, z);
      col.setXYZ(n, colour.r, colour.g, colour.b);
      n++;
    };
    if (marks.bonesOn)
      for (let b = 0; b < marks.bones.length; b++) {
        colour.set(tokenColour(BONE_INKS[b % BONE_INKS.length]));
        for (let i = 0; i < s.length; i++) {
          const p = s[i].bones?.[b];
          if (!p) continue;
          const q = s[i - 1]?.bones?.[b];
          if (q) {
            put(q[0], q[1], q[2]);
            put(p[0], p[1], p[2]);
          }
          for (const [dx, dy, dz] of [[CROSS, 0, 0], [0, CROSS, 0], [0, 0, CROSS]]) {
            put(p[0] - dx, p[1] - dy, p[2] - dz);
            put(p[0] + dx, p[1] + dy, p[2] + dz);
          }
        }
      }
    const spans = marks.feet && s.length > 2 && s[0].feet.length ? footLocks(s).spans : [[], []];
    if (marks.feet)
      for (const sp of spans.flat()) {
        colour.set(tokenColour(sp.slide < SLIDE_OK ? "--st-ink-held" : sp.slide < SLIDE_BAD ? "--st-ink-slips" : "--st-ink-slides"));
        for (let k = 0; k < RING_SIDES; k++) {
          const a = (k / RING_SIDES) * Math.PI * 2,
            b = ((k + 1) / RING_SIDES) * Math.PI * 2;
          put(sp.at[0] + Math.cos(a) * RING, sp.at[1] + 0.004, sp.at[2] + Math.sin(a) * RING);
          put(sp.at[0] + Math.cos(b) * RING, sp.at[1] + 0.004, sp.at[2] + Math.sin(b) * RING);
        }
      }
    pos.needsUpdate = col.needsUpdate = true;
    geometry.setDrawRange(0, n);
    lines.visible = on() && n > 0;
    // The panels learn the locks once, when every frame of the clip is in (rule R2: not while it fills).
    if (!published && complete()) {
      published = true;
      locks = spans;
      lanesLocks = marks.feet ? spans.flat().map((x) => [x.foot, x.from, x.to, x.slide] as const) : null;
      drawLocks();
    }
  }

  /** Step through every frame of the clip on the bar, one drawn frame each, so the markers hold all of them. */
  async function bake(): Promise<Sample[] | null> {
    const tl = host.tl(),
      c = tl.current;
    if (!c || !on()) return null;
    const fps = fpsOf(c),
      last = Math.round((c.dur - 1e-3) * fps);
    const was = { t: nowT(), stopped: tl.stopped };
    buffer.clear();
    published = false;
    const task = startTask(t("Take every frame"), last + 1);
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    try {
      for (let f = 0; f <= last && !task.signal.aborted; f++) {
        tl.seek(Math.min(f / fps, c.dur - 1e-3));
        await frame();
        await frame();
        task.step();
      }
    } finally {
      task.end();
    }
    if (dirty) rebuild();
    tl.seek(was.t ?? 0);
    if (!was.stopped) tl.stop(false);
    return sorted();
  }

  // ---- Panel -------------------------------------------------------------------------------------------------
  // UX9: the clip on the bar first, then the two markers, each with its switch in its heading, then a clip from elsewhere.
  const SECTION = "flex flex-col gap-2 border-0 border-t border-solid border-line pt-4 mt-4";
  const heading = (text: string, ...tools: Node[]) => h("div", { class: "flex min-h-7 items-center justify-between gap-2 [&>button]:w-auto" }, h("h3", { class: "m-0 text-sm font-semibold text-fg" }, text), ...tools);
  const clipName = h("h3", { class: "m-0 text-sm font-semibold text-fg [overflow-wrap:anywhere]" }),
    clipFacts = h("p", { class: "m-0 text-xs text-dim tabular-nums" });
  // A select under its label, as wide as the panel, with the room between them that every field has.
  const OVER =
    "ui-field grid-cols-[minmax(0,1fr)] [&_.ui-select]:w-full [&_.ui-select]:max-w-full [&_select]:w-full [&_select]:max-w-full [&_select]:min-w-0";
  const boneToggle = button({ variant: "outline", size: "sm", cmd: "anim.markers.bones", attrs: { "aria-pressed": "false", title: t("Draw the path of the chosen bones, one cross per frame") } }, t("Bone traces"));
  const boneSelect = selectField({ label: t("Bones"), options: [], class: "min-w-0 flex-1 " + OVER });
  const addBone = button({ variant: "outline", size: "sm", cmd: "anim.markers.add", attrs: { title: t("Add the chosen bone to the traces ({MAX_BONES} at most)", { MAX_BONES }) } }, t("Add"));
  const chips = h("div", { class: "flex flex-wrap gap-1", role: "list", "aria-label": t("Traced bones") });
  const feetToggle = button({ variant: "outline", size: "sm", cmd: "anim.markers.feet", attrs: { "aria-pressed": "false", title: t("Draw a ring on the floor at each foot contact, coloured by how far it slides") } }, t("Foot lock"));
  const bakeButton = button({ variant: "outline", size: "sm", cmd: "anim.markers.bake", attrs: { title: t("Step through every frame of the clip so the traces have them all") } }, t("Take every frame"));
  lockWhileBusy(bakeButton);
  const table = dataTable<FootLock>({
    id: "footlocks",
    label: t("Foot contacts"),
    empty: asks(t("Turn on Foot lock and play the clip through once, or press Take every frame.")),
    columns: [
      { id: "foot", label: t("Foot"), value: (l) => l.foot, cell: (l) => FOOT[l.foot] },
      { id: "from", label: t("From"), title: t("First frame of the contact"), num: true, value: (l) => l.from, cell: (l) => int(Math.round(l.from * fps())) },
      { id: "to", label: t("To"), title: t("Last frame of the contact"), num: true, value: (l) => l.to, cell: (l) => int(Math.round(l.to * fps())) },
      { id: "slide", label: t("Slide", "foot"), title: t("How far the foot slides while it touches the ground, less the speed both feet share, cm"), num: true, value: (l) => l.slide, cell: (l) => unit(l.slide, 1, "cm") },
    ],
    flag: (l) => (l.slide >= SLIDE_BAD ? t("slides {unit}, from {SLIDE_BAD} cm", { unit: unit(l.slide, 1, "cm"), SLIDE_BAD }) : null),
  });
  const fps = () => fpsOf(host.tl().current);
  const sourceSelect = selectField({
    label: t("Source", "step"),
    options: [{ value: "", label: t("Choose a source…") }, ...SOURCES.map((s) => ({ value: s.id, label: s.label })), { value: "file", label: t("A file on this computer…") }],
    class: OVER,
    onChange: (v) => void pickSource(v),
  });
  const file = h("input", { type: "file", accept: ".glb,.gltf", hidden: true, "aria-label": t("File with clips"), data: { attachFile: true } });
  const clipSelect = selectField({ label: "Clip", options: [], class: OVER, onChange: () => drawAttach() });
  clipSelect.root.hidden = true;
  const attachButton = button({ variant: "default", size: "sm", cmd: "anim.attach", attrs: { title: t("Attach the chosen clip to the item on stage, when the bone names match") } }, t("Attach"));
  const detachButton = button({ variant: "outline", size: "sm", cmd: "anim.detach", attrs: { title: t("Detach the clip and give back the game's clip and clock") } }, t("Detach"));
  const said = h("p", { class: "m-0 text-xs text-dim empty:hidden [overflow-wrap:anywhere]", role: "status", "aria-live": "polite" });
  const boneRow = h("div", { class: "flex items-end gap-2 [&>button]:w-auto" }, boneSelect.root, addBone);
  // An item without a skeleton (the boss, a weapon, an empty stage) has none of the parts: one line says so instead of
  // dead controls. (A clip from elsewhere goes on by the names of the bones.)
  const noBones = emptyState({ compact: true, hidden: true, hook: "no-bones", class: "border-0 border-t border-solid border-line pt-4 mt-4", say: t("This item has no skeleton, so it has no bone paths and no foot contacts.") }),
    bonePart = h("section", { class: SECTION }, heading(t("Bone paths"), boneToggle), boneRow, chips),
    feetPart = h(
      "section",
      { class: SECTION },
      heading(t("Foot contacts", "heading"), feetToggle),
      table.root,
      // One part of three: in the two columns of a very wide window it stays whole.
      h(
        "div",
        { class: "flex flex-col items-start gap-2 [&>button]:w-auto" },
        bakeButton,
        h("p", { class: "m-0 text-xs text-dim" }, t("Rings on the floor: green slides under {SLIDE_OK} cm, yellow under {SLIDE_BAD} cm, red from {SLIDE_BAD2} cm. A contact is a foot less than 2.5 cm above its lowest point and moving up or down slower than 0.3 m/s.", { SLIDE_OK, SLIDE_BAD, SLIDE_BAD2: SLIDE_BAD })),
      ),
    ),
    attachPart = h("section", { class: SECTION }, heading(t("Attach another clip")), sourceSelect.root, file, clipSelect.root, h("div", { class: "flex gap-2 [&>button]:w-auto" }, attachButton, detachButton), said);
  pane.append(h("section", { class: "flex flex-col gap-1", data: { ui: "clip-facts" } }, clipName, clipFacts), noBones, bonePart, feetPart, attachPart);
  file.addEventListener("change", () => {
    const f = file.files?.[0];
    file.value = "";
    if (!f) return;
    // It stands in the list by its name, so "A file on this computer…" can be chosen again, for another one.
    mine.option.textContent = f.name;
    mine.clips = loadClips(f);
    if (!mine.option.parentNode) sourceSelect.select.lastElementChild!.before(mine.option);
    sourceSelect.select.value = "mine";
    pickSource("mine");
  });
  /** The file chosen last from this computer, and the source on show. */
  const mine = { option: h("option", { value: "mine" }), clips: null as Promise<ClipRef[]> | null };
  let source = "";
  /** The source asked for last: with the arrows several are passed, and a big file comes in after a small one. */
  let asked: Promise<ClipRef[]> | null = null;
  async function fill(p: Promise<ClipRef[]>, name: string) {
    asked = p;
    drawReport();
    clipSelect.root.hidden = false;
    clipSelect.select.replaceChildren(h("option", { value: "" }, t("Reading…")));
    drawAttach();
    try {
      const refs = await p;
      if (p !== asked) return;
      // A sword or a boss has none. Without a word on it the box is empty and Gắn stays off for no reason to be seen.
      clipSelect.root.hidden = !refs.length;
      if (!refs.length) said.textContent = t("{name} has no clip.", { name });
      clipSelect.select.replaceChildren(...refs.map((r) => h("option", { value: r.id }, `${r.name} · ${r.dur.toFixed(2)} s`)));
    } catch (e) {
      if (p !== asked) return;
      clipSelect.select.replaceChildren();
      clipSelect.root.hidden = true;
      toast(t("Could not read the clip: {error}", { error: (e as Error).message }));
    }
    drawAttach();
  }
  function pickSource(v: string) {
    if (v === "file") {
      // The source stays what it was until a file is chosen: Cancel changes nothing.
      sourceSelect.select.value = source;
      return file.click();
    }
    source = v;
    if (v) void fill(v === "mine" ? mine.clips! : loadClips(v), sourceSelect.select.selectedOptions[0].textContent!);
  }
  /** Thêm says why the chosen bone cannot be added; turned off under the keyboard, as after a press, it hands the place to
   *  the box where the next bone is chosen. */
  function drawAdd() {
    const had = addBone.matches(":focus-visible"),
      full = marks.bones.length >= MAX_BONES;
    offWhy(addBone, full ? t("{MAX_BONES} bones at most: remove one first", { MAX_BONES }) : marks.bones.includes(boneSelect.select.value) && t("This bone is in the list already: choose another one"));
    if (had && addBone.disabled) boneSelect.select.focus();
  }
  boneSelect.select.addEventListener("change", drawAdd);
  function drawChips() {
    drawAdd();
    refill(
      chips,
      marks.bones.map((n, i) =>
        h(
          "span",
          { role: "listitem", class: "inline-flex items-center gap-1 rounded-sm border border-solid border-line pl-1.5 text-xs before:size-2 before:rounded-pill before:bg-(--dot) before:content-['']", style: `--dot: var(${BONE_INKS[i % BONE_INKS.length]})` },
          n,
          button({ variant: "ghost", size: "sm", cmd: "anim.markers.remove", args: n, label: t("Remove the trace of {n}", { n }), attrs: { class: "h-[22px] min-h-0 w-auto px-1.5" } }, "×"),
        ),
      ),
      addBone.disabled ? boneSelect.select : addBone,
    );
    chips.hidden = !marks.bones.length;
  }
  /** The item has no skeleton (the boss, a weapon, an empty stage), and is not one still coming in. */
  const bare = () => !host.bones().length && (!!host.clips().length || host.whole() || host.lost());
  const ofBones = { enabled: () => !bare(), why: () => (host.lost() ? t("Its file did not load") : t("This item has no skeleton")) };
  let bonesFor = "";
  function drawBones() {
    if (bonesFor === host.key()) return;
    const names = host.bones().map((b) => b.name);
    // The first tab of the workspace is open before the model is in: no bones yet, so ask again with the first clip.
    bonesFor = names.length ? host.key() : "";
    noBones.hidden = !bare() || host.lost();
    bonePart.hidden = feetPart.hidden = attachPart.hidden = bare();
    boneSelect.select.replaceChildren(...names.map((n) => h("option", { value: n }, n)));
    drawAdd();
  }
  function drawLocks() {
    pressed(feetToggle, marks.feet);
    pressed(boneToggle, marks.bonesOn);
    table.set(published ? locks.flat().sort((a, b) => a.from - b.from || a.foot - b.foot) : []);
  }
  function drawReport() {
    const r = report;
    const text = !r ? "" : r.ok ? t("{matched}/{total} bones match ({matched2}%).", { matched: r.matched, total: r.total, matched2: Math.round((r.matched / Math.max(1, r.total)) * 100) }) : t("Not attached: {reason}{x}", { reason: r.reason, x: r.missing.length ? t(" Missing {n}: {missing}{x}.", { n: r.missing.length, missing: r.missing.slice(0, 6).join(", "), x: r.missing.length > 6 ? "…" : "" }) : "" });
    if (said.textContent !== text) said.textContent = text;
  }
  function drawAttach() {
    offWhy(attachButton, !clipSelect.select.value && t("Choose a source and one of its clips first"));
    // Bỏ gắn goes once it is done: the keyboard's place passes to the button beside it.
    const had = !attached && detachButton.matches(":focus-visible");
    detachButton.hidden = !attached;
    if (had) (attachButton.disabled ? sourceSelect.select : attachButton).focus();
    pane.dataset.attached = attached ? attached.ref.id : "";
  }
  // Written only when the clip or its rate changes (rule R2).
  let clipSeen: Clip | null | undefined,
    rateSeen = 0,
    noneSeen = "";
  function drawClip(c: Clip | null) {
    const rate = c ? fpsOf(c) : 0,
      none = c || host.clips().length ? "" : host.lost() ? t("Its clips are in its file, which did not load.") : host.whole() ? t("This item has no clip.") : "";
    if (c === clipSeen && rate === rateSeen && none === noneSeen) return;
    clipSeen = c;
    rateSeen = rate;
    noneSeen = none;
    if (host.shown.peek()) drawBones();
    clipName.textContent = c ? clipTitle(c) : t("No clip on the transport bar");
    clipFacts.textContent = c ? t("{s} s · {n} frames · {rate} FPS", { s: c.dur.toFixed(2), n: Math.round(c.dur * rate), rate }) : none || t("Choose a clip in the list.");
  }
  drawChips();
  drawLocks();
  drawAttach();

  // ---- Commands ----------------------------------------------------------------------------------------------
  const group = t("Clip inspector");
  function setBones(on: boolean, names?: string[]) {
    marks.bonesOn = on;
    if (names) {
      const have = new Set(host.bones().map((b) => b.name));
      marks.bones = names.filter((n) => have.has(n)).slice(0, MAX_BONES);
    }
    else if (on && !marks.bones.length) marks.bones = defaults();
    drawChips();
    rewatch();
  }
  function setFeet(v: boolean) {
    marks.feet = v;
    rewatch();
  }
  commands.add(
    {
      id: "anim.markers.bones",
      title: t("Bone traces: on or off (with a list of bone names to set them)"),
      group,
      ...ofBones,
      run(args) {
        const was = { on: marks.bonesOn, bones: marks.bones.slice() };
        const names = Array.isArray(args) ? args.map(String) : undefined,
          to = names ? names.length > 0 : typeof args === "boolean" ? args : !was.on;
        setBones(to, names);
        if (names || to !== was.on) history.push({ label: t("Bone traces"), undo: () => setBones(was.on, was.bones), redo: () => setBones(to, names) });
        return to;
      },
    },
    {
      id: "anim.markers.feet",
      title: t("Foot lock traces: on or off"),
      group,
      ...ofBones,
      run(args) {
        const was = marks.feet,
          to = typeof args === "boolean" ? args : !was;
        setFeet(to);
        if (to !== was) history.push({ label: t("Foot lock traces"), undo: () => setFeet(was), redo: () => setFeet(to) });
        return to;
      },
    },
    {
      id: "anim.markers.add",
      title: t("Add a bone to the traces"),
      group,
      enabled: () => marks.bones.length < MAX_BONES && !bare(),
      run(args) {
        const n = typeof args === "string" ? args : boneSelect.select.value;
        if (!n || marks.bones.includes(n)) return false;
        const was = { on: marks.bonesOn, bones: marks.bones.slice() };
        setBones(true, [...marks.bones, n]);
        history.push({ label: t("Trace {n}", { n }), undo: () => setBones(was.on, was.bones), redo: () => setBones(true, [...was.bones, n]) });
        return true;
      },
    },
    {
      id: "anim.markers.remove",
      title: t("Remove a bone from the traces"),
      group,
      run(args) {
        const n = String(args);
        if (!marks.bones.includes(n)) return false;
        const was = marks.bones.slice();
        setBones(marks.bonesOn, was.filter((x) => x !== n));
        history.push({ label: t("Remove trace {n}", { n }), undo: () => setBones(marks.bonesOn, was), redo: () => setBones(marks.bonesOn, was.filter((x) => x !== n)) });
        return true;
      },
    },
    // U1.4: an exclusive job (it scrubs the timeline): off while Đo tất cả or another such job runs.
    job({ id: "anim.markers.bake", title: t("Take every frame of the clip for the traces"), group, enabled: () => !!host.tl().current && on(), run: () => bake() }),
    {
      id: "anim.attach",
      title: t("Attach a clip of another item or a file to the item on stage"),
      group,
      run(args) {
        const id = typeof args === "string" ? args : clipSelect.select.value;
        if (!id) return null;
        return attach(id);
      },
    },
    { id: "anim.detach", title: t("Detach the clip"), group, enabled: () => !!attached, run: () => detach() },
  );

  // ---- Each frame and on screen ------------------------------------------------------------------------------
  /** The bones as the attached clip has them now. */
  function pose() {
    const at = attached;
    if (!at) return;
    // Begun anew each time: a mixer writes a track only when its value is another than the one it wrote last, and the item's
    // own clip has moved the bones since.
    at.action.stop().play();
    at.action.time = time;
    at.mixer.update(0);
    at.top.updateMatrixWorld(true);
  }
  // It goes on after the game's update, before the markers sample it and the frame is drawn.
  renderHooks(host.scene).before("inspect.attach", pose);
  // The bone list follows the subject while the tab is on screen (a store effect, no polling).
  effect(() => {
    if (host.shown()) drawBones();
  });

  ratesIn = () => host.tl().refresh();

  return {
    rated,
    /** For the timeline host (apps/studio/mount/playback.ts): the attached clip stands in for the game's while it is on. */
    now: () => (!attached ? null : over ? { name: "" } : { name: attached.clip.name, t: time, dur: attached.clip.dur }),
    play(name: string) {
      if (!attached) return false;
      if (name === attached.clip.name) {
        time = 0;
        over = false;
        return true;
      }
      // Another clip from the list: the game's clock and bones come back first.
      detach(false, false);
      return false;
    },
    seekTime(t: number) {
      if (!attached) return false;
      time = Math.min(Math.max(0, t), attached.clip.dur - 1e-3);
      over = false;
      // At once, for what reads it frame by frame between two pictures (apps/studio/posed.ts).
      pose();
      return true;
    },
    rate(r?: number) {
      if (!attached) return undefined;
      if (r !== undefined) speed = r;
      return speed;
    },
    clip: (name: string) => (attached && name === attached.clip.name ? attached.clip : undefined),
    /** The clips of a file from this machine, and one of them for the bones on stage without playing it: the tracks these
     *  bones have, or why it was refused. */
    open: (file: File) => loadClips(file),
    fit(ref: ClipRef): { report: AttachReport; clip?: T.AnimationClip } {
      const { report, tracks } = check(ref, host.item());
      return { report, clip: tracks && new T.AnimationClip(ref.name, ref.dur, tracks) };
    },
    /** Each frame, from the Studio's `each`: the attached clip's time (`step` in fixed steps, else the wall's), and the
     *  markers' line when a frame came in. */
    tick(step?: number) {
      const now = performance.now(),
        real = step ?? (wall ? Math.min(1 / 24, (now - wall) / 1000) : 0);
      wall = now;
      const tl = host.tl();
      drawClip(tl.current);
      if (attached) {
        if (host.key() !== attached.key) detach(false, false);
        else {
          // With Lặp off it holds its last frame, and once that frame was shown it reads as ended, as a stand's clip does.
          const last = attached.clip.dur - 1e-3;
          if (time === last && speed && !tl.loop) over = true;
          else time += real * speed;
          if (time >= attached.clip.dur) time = tl.loop ? time % attached.clip.dur : last;
          if (host.rate() !== 0) host.rate(0);
        }
      }
      const key = on() ? `${host.key()}|${tl.clip}|${tl.still}|${marks.bones.join()}` : "";
      if (key !== bufKey) {
        bufKey = key;
        if (on()) {
          if (bonesFor !== host.key() && host.shown.peek()) drawBones();
          rewatch();
        }
      }
      if (dirty && on()) rebuild();
      else if (!on() && lines.visible) lines.visible = false;
    },
    /** The measured foot locks on the clip, for the dock's lane (a new array only when they change). */
    feet: () => lanesLocks,
    api: {
      clips,
      /** Wait until the item on stage knows its clips' rates. */
      ready: () => ratesOf(host.item()),
      sources: () => SOURCES.map(({ id, item, label, url }) => ({ id, item, label, url })),
      load: loadClips,
      play(id: string, o: { loop?: boolean; speed?: number } = {}) {
        const ref = clips().find((x) => x.id === id);
        if (!ref) return false;
        const tl = host.tl();
        if (ref.source === "file") {
          if (!attach(ref).ok) return false;
        } else if (!tl.pick(ref.name)) return false;
        if (o.loop !== undefined) tl.setLoop(o.loop);
        if (o.speed !== undefined) tl.setSpeed(o.speed);
        return true;
      },
      pause: () => host.tl().stop(true),
      /** With a number, go to that frame of the clip on the bar (held there); always the frame it stands on. */
      frame(n?: number) {
        const tl = host.tl(),
          c = tl.current;
        if (!c) return -1;
        if (n !== undefined) tl.seek(n / fpsOf(c));
        const t = nowT() ?? 0;
        return Math.round(t * fpsOf(c));
      },
      markers(o: { bones?: string[]; feet?: boolean } = {}) {
        if (o.bones) setBones(o.bones.length > 0, o.bones);
        if (o.feet !== undefined) setFeet(o.feet);
        return { bones: marks.bonesOn ? marks.bones.slice() : [], feet: marks.feet };
      },
      bake,
      /** The planted stretches the markers measured, per foot (published once every frame of the clip is in). */
      locks: () => (published ? locks.map((l) => l.map((x) => ({ ...x }))) : null),
      /** What the marker line holds: vertices drawn and whether it is on screen. */
      drawn: () => ({ vertices: geometry.drawRange.count, visible: lines.visible, frames: buffer.size, first: Math.min(...buffer.keys()), last: Math.max(...buffer.keys()) }),
      attach,
      detach: () => detach(),
      attached: () => attached?.ref ?? null,
      report: () => report,
    },
  };
}
