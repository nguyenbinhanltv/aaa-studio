// An effect placed in the scene that follows the move itself (docs/planning/vfx-library.md, V7), instead of one point:
//   blade   a weapon effect's trail runs along the real blade, from the grip to the point, through each swing
//   shots   a volley leaves the hand at each blow and lands on the target
//   steps   prints and dust come where and when a foot lands
// The clip is read ahead: moved through once between two frames and put back where it was, so the effect is a function
// of the clip's time like any other and every frame can be scrubbed to. A trial is not saved; an effect that is placed
// is part of the project's document, and what is read ahead here is worked out again each time. No vendor file is
// changed: the engine takes a blade's path as a setting (`bladePaths`), a volley's two ends through its own calls
// (setVolleyOrigins, setVolleyTargets), and keeps each print in two attributes (`stamp`, `phase`), written here as feet
// land. The two sweeps of 00GameDevs that follow a weapon are given the blade as theirs (adapters/vendor.ts).
import * as T from "three";
import type { Clip } from "../../../packages/project-api/scene";
import { isStudio } from "../characters/model";
import { footLocks, type Sample } from "../footlocks";
import { feetOf } from "../subject";
import type { VendorEntry } from "./adapters/vendor";
import { bladeOn, hasBlade, socketsOf, topOf, weaponHand, type Anchor, type PlaceHost } from "./place";
import type { Tweak } from "./tweaks";

export type Follow = "blade" | "shots" | "steps";

/** The clip's time as an effect that follows it reads it: seconds in, the clip's rounds so far, how long the round before
 *  was (without end before the first), so that what began at the end of one round ends in the next, and the seconds since
 *  the effect was placed, which only grow. */
export interface Beat {
  t: number;
  rounds: number;
  back: number;
  all: number;
}
/** One play of the effect: an instance with settings of its own, put in the world by `dress` once it is built, `at`
 *  seconds into itself on a beat (below 0: not shown), and moved by `pose` once it stands at that second. */
export interface Play {
  settings?: Record<string, unknown>;
  dress?(group: T.Group): void;
  at(b: Beat): number;
  pose?(group: T.Group, b: Beat): void;
}
/** The plays, for the user's own settings and the length they give the effect: size and speed change where and when. */
export type Plan = (tweak: Tweak, seconds: number) => Play[];
/** The seconds of the clip that an effect goes with: from the first of each two up to the second. */
export type Spans = readonly (readonly [from: number, to: number])[];
/** Where the blade is at a second of the clip, its grip and its point; false where it is unknown. */
export type Blade = (seconds: number, grip: T.Vector3, tip: T.Vector3) => boolean;

/** The weapon effects of Eteru, by preset: the strokes their author gave each, as shares of its length: where each of a
 *  stroke's cuts asks for a path, and when its blow falls. A swing of the clip takes one stroke, the next swing the next.
 *  `glow`: where its charge gathers before the swing, x and z. (vendor/eteru/effect.mjs, bladeScore) */
const BLADES: Record<number, { strokes: { cuts: number[]; blow: number }[]; glow?: [number, number] }> = {
  1981: { strokes: [{ cuts: [0.263], blow: 0.336 }], glow: [-1.83, -0.84] },
  2001: { strokes: [{ cuts: [0.095], blow: 0.131 }, { cuts: [0.318], blow: 0.289 }] },
  2014: { strokes: [{ cuts: [0.2], blow: 0.211 }, { cuts: [0.474], blow: 0.521 }] },
  2021: { strokes: [{ cuts: [0.113], blow: 0.151 }, { cuts: [0.26], blow: 0.298 }, { cuts: [0.407], blow: 0.445 }] },
  2041: { strokes: [{ cuts: [0.121, 0.197, 0.273, 0.349], blow: 0.337 }] },
  2071: { strokes: [[0.0935, 0.082], [0.2055, 0.194], [0.3175, 0.306], [0.4295, 0.418], [0.565, 0.57]].map(([cut, blow]) => ({ cuts: [cut], blow })) },
  2091: { strokes: [{ cuts: [0.192], blow: 0.2 }, { cuts: [0.472], blow: 0.399 }] },
  2192: { strokes: [{ cuts: [0.1007, 0.1477, 0.1947], blow: 0.163 }, { cuts: [0.3467, 0.3937, 0.4407], blow: 0.413 }] },
};
/** The volleys, by preset: how many shots, and the seconds between them. */
const SHOTS: Record<number, { count: number; gap: number }> = {
  1001: { count: 1, gap: 0 },
  1003: { count: 3, gap: 0.087 },
  1041: { count: 1, gap: 0 },
  1061: { count: 1, gap: 0 },
  1101: { count: 1, gap: 0 },
};
/** The effects under the feet, by preset: a trail of prints, or one step played again at each. */
const STEPS: Record<number, "prints" | "step"> = { 1477: "step", 2302: "prints", 2303: "prints", 2304: "prints", 2307: "prints", 2310: "prints", 2382: "prints", 2461: "prints" };
/** 00GameDevs' sweeps that draw behind the weapon they are given. */
const SWEEPS = new Set(["weapon-smear", "spatial-smear"]);

export function followOf(e: VendorEntry): Follow | null {
  const n = e.preset ?? -1;
  return n in BLADES || (e.from === "00gamedevs" && SWEEPS.has(e.id)) ? "blade" : n in SHOTS ? "shots" : n in STEPS ? "steps" : null;
}

/** At most this many moments of a clip are read; a longer clip is read more coarsely. */
const MOST = 1200;
/** A blade that is named is read so many times a second again while it swings: in the fastest frame of a cut the elbow bends
 *  too, and between two frames the blade is 3 cm beside the way from one to the other. Of one that is only guessed (a
 *  forearm, the farthest corner of what is held) nobody knows a centimetre. */
const FINE = 240;
/** How many clips' readings are kept. */
const KEPT = 8;
/** The most swings of a clip that get a trail of their own; how many of those show at once, and how many volleys or dust
 *  clouds. */
const SWINGS = 32,
  TRAILS = 2,
  POOL = 3;
/** A volley leaves the hand and lands at these shares of its length, and the engine's own prints: a foot's number to its
 *  second, and how long a print lasts, as shares of the length (effect.mjs volleyShaders, trackShaders). */
const LEAVES = 0.184,
  PER_PRINT = 1 / 12.75,
  LASTS = 5.67 / 12.75,
  PRINTS = 8;
/** How large an effect is on a figure: its author drew blades 1.7 long, figures 3 tall and feet 0.85 long. */
const BLADE = 1.7,
  FIGURE = 3,
  FOOT = 0.85;
/** Off the picture: where the blows of the strokes a swing does not use fall. */
const AWAY = 1e4;
/** The whole clip. */
const ALL: Spans = [[0, Infinity]];
/** So long the blade stands where a span ends, for the trail of a sweep to go; after that it is a hair long, and nothing is
 *  drawn behind it. */
const FADES = 0.2,
  HAIR = 1e-4;

/** The clip as it was read: every `dt` seconds, the blades' grips and points, the hand, the feet and the root. */
interface Reading {
  clip: Clip;
  /** The ground under the subject. */
  floor: number;
  dt: number;
  n: number;
  blades: Row[];
  hand: Float32Array;
  /** Which way each foot points, x and z of a unit vector, and its length. */
  toes: [Float32Array, Float32Array] | null;
  foot: number;
  samples: Sample[];
  swings: Swing[];
}

const v = new T.Vector3(),
  w = new T.Vector3();
/** Where a blade is at each reading. */
interface Row {
  grip: Float32Array;
  tip: Float32Array;
}
/** The place at second `t` of a row of places read every `dt`. */
function along(row: Float32Array, dt: number, t: number, out: T.Vector3) {
  const last = row.length / 3 - 1,
    f = Math.min(last, Math.max(0, t / dt)),
    i = Math.min(last - 1, Math.floor(f)),
    k = f - i;
  if (last < 1) return out.fromArray(row, 0);
  return out.fromArray(row, i * 3).lerp(w.fromArray(row, i * 3 + 3), k);
}
/** The blade between two readings turns about its grip: a straight line from point to point would draw it in at the fastest of
 *  a swing, 4 cm on a sword. */
function bladeAt({ grip, tip }: Row, dt: number, t: number, from: T.Vector3, to: T.Vector3) {
  const last = grip.length / 3 - 1,
    f = Math.min(last, Math.max(0, t / dt)),
    i = Math.min(Math.max(0, last - 1), Math.floor(f)),
    j = Math.min(last, i + 1),
    k = f - i;
  to.fromArray(tip, i * 3).sub(from.fromArray(grip, i * 3));
  w.fromArray(tip, j * 3).sub(from.fromArray(grip, j * 3));
  const long = T.MathUtils.lerp(to.length(), w.length(), k);
  to.normalize().lerp(w.normalize(), k).setLength(long);
  return to.add(along(grip, dt, t, from));
}

/** Where the blade of a swing is, from the finer reading while it swings. */
function swungAt(r: Reading, { from, to, blade, fine }: Swing, t: number, grip: T.Vector3, tip: T.Vector3) {
  if (!fine || t < from || t > to) return bladeAt(r.blades[blade], r.dt, t, grip, tip);
  return bladeAt(fine, (to - from) / (fine.grip.length / 3 - 1), t - from, grip, tip);
}

/** What the subject strikes with, each read in the world as it stands: the blade its clip names; else the fight's own weapon
 *  point; else what hangs on a hand, from the hand to its farthest corner; else the forearm, for a fist. */
function weapons(host: PlaceHost): ((grip: T.Vector3, tip: T.Vector3) => void)[] {
  const blade = bladeOn(host);
  if (blade) return [(grip, tip) => (blade.node.localToWorld(grip.set(0, 0, 0)), blade.node.localToWorld(tip.copy(blade.point)))];
  if (hasBlade(host) && host.hilt) return [(grip, tip) => (grip.fromArray(host.hilt!()), tip.fromArray(host.tip!()))];
  const bones = host.bones?.() ?? [],
    top = topOf(host);
  const held = new Map<T.Object3D, { mesh: T.Object3D; at: T.Vector3; reach: number }>();
  top?.traverseVisible((o) => {
    const mesh = o as T.Mesh,
      m = mesh.material as T.Material | undefined;
    // What the Studio hangs on the model (a material mode) is no weapon.
    if (!mesh.isMesh || isStudio(mesh) || (mesh as unknown as T.SkinnedMesh).isSkinnedMesh || (mesh as unknown as T.InstancedMesh).isInstancedMesh || !m || Array.isArray(m) || m.transparent || (m as T.ShaderMaterial).isShaderMaterial) return;
    let hand: T.Object3D | null = mesh.parent;
    while (hand && hand !== top && !/hand|grip|weapon/i.test(hand.name)) hand = hand.parent;
    if (!hand || hand === top) return;
    const from = hand.getWorldPosition(new T.Vector3()),
      p = mesh.geometry.attributes.position;
    let best = held.get(hand);
    for (let i = 0, step = Math.max(1, Math.floor(p.count / 4000)); i < p.count; i += step) {
      const reach = mesh.localToWorld(v.fromBufferAttribute(p, i)).distanceTo(from);
      if (reach > (best?.reach ?? 0.25) && reach < 4) held.set(hand, (best = { mesh, at: new T.Vector3().fromBufferAttribute(p, i), reach }));
    }
  });
  if (held.size) return [...held].map(([hand, { mesh, at }]) => (grip: T.Vector3, tip: T.Vector3) => (hand.getWorldPosition(grip), mesh.localToWorld(tip.copy(at))));
  return bones
    .filter((b) => /hand$|hand[_.]?[lr]$|_hand/i.test(b.name) && b.parent && bones.includes(b.parent))
    .slice(0, 2)
    .map((b) => (grip: T.Vector3, tip: T.Vector3) => {
      b.getWorldPosition(tip);
      b.parent!.getWorldPosition(grip);
      tip.addScaledVector(w.subVectors(tip, grip), 0.6);
    });
}

/** Read the clip on the bar from end to end, and put it back at `at`. */
function read(host: PlaceHost, clip: Clip, at: number, bone?: string): Reading {
  const n = Math.max(2, Math.min(MOST, Math.ceil(clip.dur * 60) + 1)),
    dt = clip.dur / (n - 1),
    bones = (host.bones?.() ?? []) as T.Bone[],
    feet = feetOf(bones),
    sockets = socketsOf(host),
    hand = sockets.find((b) => b.name === bone) ?? sockets.find((b) => b.name === weaponHand(sockets.map((x) => x.name))),
    top = topOf(host);
  const strikes = weapons(host),
    row = () => new Float32Array(n * 3),
    out: Reading = { clip, floor: host.at().y, dt, n, blades: strikes.map(() => ({ grip: row(), tip: row() })), hand: row(), toes: feet && [row(), row()], foot: 0, samples: [], swings: [] },
    a = new T.Vector3(),
    b = new T.Vector3();
  const stand = (t: number) => (host.seek!(t), top?.updateMatrixWorld(true));
  for (let i = 0; i < n; i++) {
    // The last moment of a loop is its first.
    stand(Math.min(i * dt, clip.dur - 1e-4));
    strikes.forEach((s, k) => {
      s(a, b);
      a.toArray(out.blades[k].grip, i * 3);
      b.toArray(out.blades[k].tip, i * 3);
    });
    if (hand) hand.getWorldPosition(a);
    else a.copy(host.at()).setY(host.at().y + 1);
    a.toArray(out.hand, i * 3);
    const lowest: [number, number, number][] = [];
    feet?.forEach(([ankle, toe], f) => {
      ankle.getWorldPosition(a);
      toe.getWorldPosition(b);
      // Where the foot stands: under its middle, as high as its lower end.
      lowest.push([(a.x + b.x) / 2, Math.min(a.y, b.y), (a.z + b.z) / 2]);
      b.sub(a).setY(0);
      const long = b.length();
      out.foot = Math.max(out.foot, long);
      b.multiplyScalar(1 / (long || 1)).toArray(out.toes![f], i * 3);
    });
    out.samples.push({ t: i * dt, root: host.at().toArray(), feet: lowest });
  }
  out.swings = swingsOf(out);
  for (const s of clip.blade ? out.swings : []) {
    const m = Math.ceil((s.to - s.from) * FINE) + 1;
    s.fine = { grip: new Float32Array(m * 3), tip: new Float32Array(m * 3) };
    for (let i = 0; i < m; i++) {
      stand(Math.min(s.from + (i * (s.to - s.from)) / (m - 1), clip.dur - 1e-4));
      strikes[s.blade](a, b);
      a.toArray(s.fine.grip, i * 3);
      b.toArray(s.fine.tip, i * 3);
    }
  }
  stand(at);
  return out;
}

interface Swing {
  from: number;
  to: number;
  blow: number;
  blade: number;
  fine?: Row;
}
/** Of what comes in the clip, each at its second, that in the spans: with the second its span begins at, and as the how many-th
 *  of that span. An effect on a cut is the same each time the cut comes. */
const inSpans = <X>(all: readonly X[], when: (x: X) => number, spans: Spans) =>
  spans.flatMap(([from, to]) => all.filter((x) => when(x) >= from && when(x) < to).map((is, nth) => ({ is, opens: from, nth })));

/** The swings of the clip, each with the blade that goes farthest in it and the moment its blow falls: those the clip
 *  names, else where a blade's point is at its fastest. */
function swingsOf(r: Reading): Swing[] {
  const speed = (k: number, i: number) => {
    const { tip } = r.blades[k],
      a = i * 3 - 3,
      root = r.samples[i].root,
      was = r.samples[i - 1].root;
    return Math.hypot(tip[a + 3] - tip[a] - root[0] + was[0], tip[a + 4] - tip[a + 1] - root[1] + was[1], tip[a + 5] - tip[a + 2] - root[2] + was[2]) / r.dt;
  };
  let spans = r.clip.swings ?? [];
  if (!spans.length) {
    const fastest = r.samples.map((_, i) => (i ? Math.max(0, ...r.blades.map((_, k) => speed(k, i))) : 0)),
      floor = Math.max(4, 0.4 * Math.max(...fastest)),
      found: [number, number][] = [];
    fastest.forEach((s, i) => {
      if (s < floor) return;
      const last = found.at(-1);
      if (last && (i - 1) * r.dt - last[1] < 0.06) last[1] = i * r.dt;
      else found.push([(i - 1) * r.dt, i * r.dt]);
    });
    spans = found.filter(([from, to]) => to - from > 0.04);
  }
  const out: Swing[] = [],
    { drawn } = r.clip.blade ?? {};
  if (!r.blades.length) return out;
  for (const [from, to] of spans) {
    const first = Math.max(1, Math.floor(from / r.dt)),
      last = Math.min(r.n - 1, Math.ceil(to / r.dt));
    let blade = 0,
      far = 0,
      peak = first;
    r.blades.forEach((_, k) => {
      let long = 0,
        top = 0,
        when = first;
      for (let i = first; i <= last; i++) {
        const s = speed(k, i);
        long += s * r.dt;
        if (s > top) (top = s), (when = i);
      }
      if (long > far) (far = long), (blade = k), (peak = when);
    });
    if (far < 0.15) continue;
    const hit = r.clip.hits?.find((x) => x > from - 0.04 && x < to + 0.05),
      blow = hit ?? peak * r.dt;
    // An arm that swings while its blade is put away leaves no trail.
    if (drawn && !drawn.some(([a, b]) => blow >= a && blow <= b)) continue;
    out.push({ from, to, blow, blade });
  }
  return out.slice(0, SWINGS);
}

/** How far a walk that goes on over several rounds has taken the subject from where the clip was read, `ago` rounds back. */
function drift(r: Reading, at: () => T.Vector3) {
  const roots = new Float32Array(r.samples.flatMap((s) => s.root)),
    round = new T.Vector3().fromArray(roots, r.n * 3 - 3).sub(v.fromArray(roots)).setY(0),
    long = round.lengthSq(),
    now = new T.Vector3();
  return (b: Beat, ago: number, out: T.Vector3) => {
    if (long < 1e-4) return out.set(0, 0, 0);
    const far = Math.round(out.subVectors(at(), along(roots, r.dt, b.t, now)).dot(round) / long);
    return out.copy(round).multiplyScalar(Math.max(0, far - ago));
  };
}

function bladePlan(r: Reading, spans: Spans, preset: number, size: number, at: () => T.Vector3): Plan {
  const { strokes, glow } = BLADES[preset],
    swings = inSpans(r.swings, (s) => s.blow, spans),
    gone = drift(r, at),
    grip = new T.Vector3(),
    tip = new T.Vector3();
  return (tweak, seconds) =>
    swings.map(({ is: s, opens, nth }) => {
      const stroke = strokes[nth % strokes.length],
        on = (t: number, share: number) => swungAt(r, s, t, grip, tip).sub(grip).multiplyScalar(share).add(grip);
      const long = swungAt(r, s, s.blow, grip, tip).distanceTo(grip),
        k = (long / BLADE) * size * (tweak.scale ?? 1),
        // The blow falls when the clip's does; the swing itself may not begin before the effect does.
        begins = Math.min(s.blow - stroke.blow * seconds, s.from - 0.02 * seconds),
        from = glow ? on(s.from, 1).clone().sub(v.set(glow[0] * k, 0, glow[1] * k)) : on(s.blow, 0.86).clone();
      from.y = r.floor;
      // What gathers before the swing is not there before the part it comes with.
      const shows = Math.max(begins, opens);
      const share = (t: number) => (t - begins) / seconds,
        lanes = stroke.cuts.length;
      return {
        settings: {
          scale: 1,
          // The haze its author hung round a figure 3 tall: it would stand beside this one, not on the blade.
          volume: 0,
          bladePaths: strokes.flatMap((x) =>
            x.cuts.map((at, lane) =>
              x === stroke
                ? {
                    at,
                    start: share(s.from),
                    end: share(s.to),
                    // The engine asks for a trail where 0.78 of the blade is, for a blow where 0.86 of it is. Cuts side by side
                    // share the blade between them.
                    sample: (f: number, part: number) =>
                      (part > 0.8 ? on(s.blow, part) : on(s.from + f * (s.to - s.from), lanes > 1 ? part + 0.3 - (0.6 * lane) / (lanes - 1) : part)).sub(from).divideScalar(k).toArray(),
                  }
                : { at, start: 9, end: 9.1, sample: () => [AWAY, 0, AWAY] },
            ),
          ),
        },
        dress: (group) => void group.scale.setScalar(k),
        at(b) {
          // In this round, or still going from the one before. Its smoke goes when the second swing after it comes: a long
          // combo draws no more than two, and the next one gathering.
          const before = b.t < shows,
            since = swings.filter(({ is: x }) => (x.from > s.from && (before || x.from <= b.t)) || (before && x.from <= b.t)).length;
          return since < TRAILS ? b.t - begins + (before ? b.back : 0) : -1;
        },
        pose: (group, b) => void group.position.copy(gone(b, b.t >= shows ? 0 : 1, v)).add(from),
      };
    });
}

/** Which of the things that come again and again (blows, footfalls) each of `slots` instances shows: the newest ones, each
 *  instance the latest of its turn; null before there is one. `n` counts them over every round, `s` is the seconds since.
 *  `shows`: from when each is there, where that is later. */
function turn(times: readonly number[], b: Beat, slot: number, slots: number, dur: number, shows = times) {
  let last = b.rounds * times.length - 1;
  for (const t of shows) if (t <= b.t) last++;
  const n = last - ((((last - slot) % slots) + slots) % slots);
  if (n < 0) return null;
  const i = n % times.length,
    ago = b.rounds - Math.floor(n / times.length);
  return { n, i, ago, s: b.t - times[i] + (ago ? b.back + (ago - 1) * dur : 0) };
}

type Points = (points: { x: number; y: number; z: number }[]) => void;
function shotPlan(r: Reading, spans: Spans, preset: number, size: number, target: T.Vector3, at: () => T.Vector3): Plan {
  const { count, gap } = SHOTS[preset],
    gone = drift(r, at),
    from = new T.Vector3().fromArray(r.samples[0].root),
    // Shots side by side land side by side.
    side = new T.Vector3(target.z - from.z, 0, from.x - target.x).normalize().multiplyScalar(0.35);
  return (tweak, seconds) => {
    const pace = tweak.rate ?? 1,
      // The engine spreads a volley over what its length leaves once every shot has waited its turn.
      leaves = (LEAVES * (seconds * pace - gap * (count - 1))) / pace,
      k = size * (tweak.scale ?? 1),
      throws = throwsOf(r, seconds, spans),
      begins = throws.map(({ t }) => t - leaves),
      shows = throws.map(({ t, opens }) => Math.max(t - leaves, opens)),
      slots = Math.min(POOL, begins.length * Math.ceil(seconds / r.clip.dur));
    return Array.from({ length: slots }, (_, slot): Play => {
      const local = (p: T.Vector3) => p.sub(from).divideScalar(k).clone(),
        targets = Array.from({ length: count }, (_, n) => local(v.copy(target).addScaledVector(side, n - (count - 1) / 2)));
      /** What gathers in the hand goes with it until it leaves: `s` seconds into the throw. */
      function aim(i: number, s: number) {
        const origins = targets.map((_, n) => local(along(r.hand, r.dt, begins[i] + Math.min(s, leaves + (n * gap) / pace), v)));
        for (const o of ends) (o.setVolleyOrigins!(origins), o.setVolleyTargets!(targets));
      }
      let ends: { setVolleyOrigins?: Points; setVolleyTargets?: Points }[] = [];
      return {
        settings: { scale: 1 },
        dress(group) {
          group.scale.setScalar(k);
          ends = [];
          group.traverse((o) => void (o.userData.setVolleyOrigins && ends.push(o.userData)));
          aim(slot % begins.length, leaves);
        },
        at: (b) => turn(begins, b, slot, slots, r.clip.dur, shows)?.s ?? -1,
        pose(group, b) {
          const x = turn(begins, b, slot, slots, r.clip.dur, shows);
          if (!x) return;
          aim(x.i, x.s);
          group.position.copy(gone(b, x.ago, v)).add(from);
        },
      };
    });
  };
}
/** When a volley leaves the hand: at each blow, as many as the instances keep in the air at once; a clip, or a part of one,
 *  without a blow throws once. */
function throwsOf(r: Reading, seconds: number, spans: Spans) {
  const blows = r.clip.hits?.length ? r.clip.hits : r.swings.map((s) => s.blow),
    out: { t: number; opens: number }[] = [];
  for (const span of spans) {
    const [opens, to] = span,
      own = inSpans(blows, (t) => t, [span]).map(({ is }) => is);
    for (const t of own.length ? own : [opens + Math.min(0.5, (Math.min(to, r.clip.dur) - opens) / 3)]) if (out.length < POOL || t - out[out.length - POOL].t >= seconds) out.push({ t, opens });
  }
  return out;
}

interface Landing {
  t: number;
  side: -1 | 1;
  at: T.Vector3;
  /** The way the foot points, turned from away (-z) to the right. */
  angle: number;
}
/** Where and when a foot comes down (one that stands from the clip's start on has not), and the ground's own travel under
 *  a clip played on the spot: a planted foot goes back with it. */
function landingsOf(r: Reading) {
  const { spans } = footLocks(r.samples),
    out: Landing[] = [],
    ground = new Float32Array(r.n * 3);
  let vx = 0,
    vz = 0;
  const pace = (i: number) => {
    let n = 0,
      x = 0,
      z = 0;
    for (const f of [0, 1])
      if (spans[f].some((s) => i > s.first && i <= s.last)) {
        const a = r.samples[i - 1].feet[f],
          b = r.samples[i].feet[f];
        x += (b[0] - a[0]) / r.dt;
        z += (b[2] - a[2]) / r.dt;
        n++;
      }
    // Slower than a slow walk it is the foot that slides, not the ground.
    if (n) (vx = x / n), (vz = z / n), Math.hypot(vx, vz) < 0.3 && (vx = vz = 0);
  };
  // Between two steps the ground goes on as it did, at the start as it does at the end.
  for (let i = 1; i < r.n; i++) pace(i);
  for (let i = 1; i < r.n; i++) {
    pace(i);
    ground[i * 3] = ground[i * 3 - 3] + vx * r.dt;
    ground[i * 3 + 2] = ground[i * 3 - 1] + vz * r.dt;
  }
  const first = r.samples[0].root,
    last = r.samples[r.n - 1].root,
    walks = Math.hypot(ground[r.n * 3 - 3], ground[r.n * 3 - 1]) + Math.hypot(last[0] - first[0], last[2] - first[2]) > 0.3 * r.clip.dur;
  for (const f of [0, 1] as const) {
    let before = -1;
    for (const s of spans[f]) {
      const again = before >= 0 && (s.first - before) * r.dt < 0.1,
        // Down from the first moment on, and up at the last: a walk goes round, and the foot lands as it does.
        stood = s.first === 0 && !(walks && spans[f].at(-1)!.last < r.n - 2);
      before = s.last;
      if (stood || again || s.last - s.first < 2) continue;
      // A moment after it touches, when the foot lies flat.
      const i = Math.min(s.last, s.first + Math.round(0.04 / r.dt)),
        p = r.samples[i].feet[f];
      out.push({ t: s.from, side: f ? 1 : -1, at: new T.Vector3(p[0] - ground[i * 3] + ground[s.first * 3], r.floor, p[2] - ground[i * 3 + 2] + ground[s.first * 3 + 2]), angle: Math.atan2(r.toes![f][i * 3], -r.toes![f][i * 3 + 2]) });
    }
  }
  return { landings: out.sort((a, b) => a.t - b.t), ground };
}

function stepPlan(r: Reading, { landings, ground }: ReturnType<typeof landingsOf>, kind: "prints" | "step", size: number, at: () => T.Vector3): Plan {
  const times = landings.map((l) => l.t),
    { dur } = r.clip,
    gone = drift(r, at),
    // How far one round of the clip carries the ground.
    under = new T.Vector3().fromArray(ground, r.n * 3 - 3),
    now = new T.Vector3(),
    then = new T.Vector3();
  /** The ground's travel since the effect was placed. */
  const moved = (rounds: number, t: number, out: T.Vector3) => along(ground, r.dt, t, out).addScaledVector(under, rounds);
  /** Where the landing `x` was made, on the ground as it lay when the first round began. */
  const place = (x: { i: number; ago: number }, b: Beat, out: T.Vector3) => gone(b, x.ago, out).add(landings[x.i].at).sub(moved(b.rounds - x.ago, times[x.i], then));
  return (tweak, seconds) => {
    if (!landings.length) return [];
    const k = size * (tweak.scale ?? 1),
      pace = tweak.rate ?? 1;
    if (kind === "step") {
      const slots = Math.min(POOL, landings.length * Math.ceil(seconds / dur));
      return Array.from({ length: slots }, (_, slot): Play => ({
        settings: { scale: 1 },
        dress: (group) => void group.scale.setScalar(k),
        at: (b) => turn(times, b, slot, slots, dur)?.s ?? -1,
        pose(group, b) {
          const x = turn(times, b, slot, slots, dur);
          if (x) group.position.copy(place(x, b, v)).add(moved(b.rounds, b.t, now)).setY(r.floor);
        },
      }));
    }
    const sets = Math.min(3, Math.ceil((((LASTS * seconds) / dur) * landings.length + 1) / PRINTS)),
      slots = sets * PRINTS;
    return Array.from({ length: sets }, (_, set): Play => {
      let meshes: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = [];
      const shown = new Array<number>(PRINTS).fill(-1);
      /** Write one print of the set: where it is, and when it was made on the engine's clock. */
      function write(j: number, stamp: [number, number, number, number], made: number, side: number) {
        for (const { geometry } of meshes) {
          const s = geometry.attributes.stamp,
            p = geometry.attributes.phase,
            n = s.count / PRINTS;
          for (let i = j * n; i < (j + 1) * n; i++) s.setXYZW(i, ...stamp), p.setX(i, made), p.setZ(i, side);
          s.needsUpdate = p.needsUpdate = true;
        }
      }
      return {
        // Each print keeps a time of its own, so the engine's own loop is not needed.
        settings: { scale: 1, loop: false },
        dress(group) {
          group.scale.setScalar(k);
          meshes = [];
          group.traverse((o) => void ((o as T.Mesh).geometry?.attributes.stamp && meshes.push(o as (typeof meshes)[number])));
          for (let j = 0; j < PRINTS; j++) write(j, [0, 0, 0, 0], 1e6, 1);
        },
        at: () => seconds / 2,
        pose(group, b) {
          for (let j = 0; j < PRINTS; j++) {
            const x = turn(times, b, set * PRINTS + j, slots, dur);
            if ((x?.n ?? -1) === shown[j]) continue;
            shown[j] = x?.n ?? -1;
            if (!x) write(j, [0, 0, 0, 0], 1e6, 1);
            else {
              const p = place(x, b, v),
                { angle, side } = landings[x.i];
              write(j, [p.x / k, p.z / k, angle, 0.95], (b.all - x.s) / (seconds * PER_PRINT), side);
            }
          }
          group.position.copy(moved(b.rounds, b.t, now)).setY(r.floor);
          for (const m of meshes) m.material.uniforms.clock.value = b.all * pace;
        },
      };
    });
  };
}

/** An effect's hold on the clip that plays: what it follows there, read again when another clip, another subject or another
 *  setting of the two comes. `within`: the seconds it goes with, where it comes with a part of the clip; null for all of it. */
export function follower(entry: VendorEntry, host: PlaceHost, anchor: Anchor, within: () => Spans | null = () => null) {
  const kind = followOf(entry);
  if (!kind || !host.seek || !host.clip || !host.now) return null;
  const target = (from: T.Vector3) => host.target?.(from) ?? from.add(new T.Vector3(0, 1, 5));
  let key = "",
    reading: Reading | null = null,
    readKey = "",
    /** Whose clip it is, and what of the clip is read. */
    who = "",
    reads = "",
    clip: Clip | null = null,
    plan: Plan = () => [],
    found: number | null = null;
  let last = 0,
    over = 0,
    passed = 0,
    rounds = 0,
    back = Infinity,
    all = 0;
  /** The clips read last, so that going back to one costs nothing. */
  const kept = new Map<string, Reading>();
  return {
    kind,
    /** The plays to build; the same function until look() says there is another. */
    get plan() {
      return plan;
    },
    /** How many swings, throws or landings the clip has; null when no clip of the subject's own can be read. */
    get found() {
      return found;
    },
    /** Look at the clip that plays: true when the plan is another now. Between two frames only: it moves the clip. */
    look(): boolean {
      const now = host.now!();
      // A clip that has run out keeps what it had.
      if (!now) return false;
      const bones = host.bones?.() ?? [],
        at = host.at(),
        is = [now.name, now.still, bones[0]?.uuid, bones.length, at.y.toFixed(2), kind === "shots" && anchor.bone].join();
      const its = host.clip!();
      if (is !== who || its !== clip || its?.tools) {
        [who, clip] = [is, its];
        // Its row may tell the swings and the blade only once it was worked out.
        reads = its && !its.open ? JSON.stringify([is, its.dur, its.tools?.revision, its.swings, its.hits, its.blade]) : "";
      }
      if (reads !== readKey) {
        readKey = reads;
        reading = reads ? (kept.get(reads) ?? read(host, clip!, now.t, anchor.bone)) : null;
        if (reading) {
          kept.delete(reads);
          kept.set(reads, reading);
          if (kept.size > KEPT) kept.delete(kept.keys().next().value!);
        }
        last = over = rounds = all = 0;
        back = Infinity;
      }
      const r = reading,
        n = entry.preset ?? -1,
        aim = r && kind === "shots" ? target(v.fromArray(r.samples[0].root).clone()) : null,
        // Nothing was read of a clip that grows, and each move would make another plan of nothing.
        own = r && within(),
        spans = own ?? ALL,
        next = [reads, anchor.scale, aim?.toArray().map((x) => x.toFixed(1)), own?.join(";")].join();
      if (next === key) return false;
      key = next;
      if (!r) (plan = () => []), (found = null);
      else if (kind === "blade") (plan = n in BLADES ? bladePlan(r, spans, n, anchor.scale, host.at) : () => []), (found = inSpans(r.swings, (s) => s.blow, spans).length);
      else if (kind === "shots") (plan = shotPlan(r, spans, n, (tallOf(host) / FIGURE) * anchor.scale, aim!, host.at)), (found = throwsOf(r, entry.seconds, spans).length);
      else if (!r.toes) (plan = () => []), (found = 0);
      else {
        const { landings, ground } = landingsOf(r),
          mine = inSpans(landings, (l) => l.t, spans).map(({ is }) => is);
        plan = stepPlan(r, { landings: mine, ground }, STEPS[n], (Math.min(0.4, Math.max(0.12, r.foot * 1.6)) / FOOT) * anchor.scale, host.at);
        found = mine.length;
      }
      return true;
    },
    /** The clip's time now, or as if it stood at `held` in its first round. */
    beat(held: number | null = null): Beat {
      if (held !== null) return { t: held, rounds: 0, back: Infinity, all: held };
      const now = host.now!();
      if (now && reading) {
        const { dur } = reading.clip;
        if (now.t < last - 1e-3) {
          // Round again: it was near its end, and is near its start. Moved back by hand, it is the first round again.
          const near = 0.1 + passed * 3;
          if (dur - last < near && now.t < near) (back = dur + over), (all += back), rounds++;
          else (rounds = all = 0), (back = Infinity);
        }
        last = now.t;
        over = passed = 0;
      }
      return { t: last + over, rounds, back, all: all + last + over };
    },
    /** Each frame: once a clip has run out, what it began goes on. */
    tick(raw: number) {
      passed += raw;
      if (!host.now!()) over += raw;
    },
    /** The blade at a second of the clip: that of the swing it is in, or of the next. */
    blade: ((t, grip, tip) => {
      const r = reading,
        s = r?.swings.find((s) => s.to >= t) ?? r?.swings.at(-1);
      if (!r?.blades.length) return false;
      let ends = -Infinity;
      for (const [from, to] of within() ?? ALL) if (from <= t) ends = to;
      const at = t < ends + FADES ? Math.min(t, ends) : t;
      if (s) swungAt(r, s, at, grip, tip);
      else bladeAt(r.blades[0], r.dt, at, grip, tip);
      if (t >= ends + FADES) tip.sub(grip).setLength(HAIR).add(grip);
      return true;
    }) as Blade,
  };
}
export type Follower = NonNullable<ReturnType<typeof follower>>;

/** How tall the subject stands: from the ground to its highest bone. */
function tallOf(host: PlaceHost) {
  const y = host.at().y;
  let top = 0;
  for (const b of host.bones?.() ?? []) top = Math.max(top, b.getWorldPosition(v).y - y);
  return top > 0.3 && top < 6 ? top : 1.6;
}
