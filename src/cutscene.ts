// Cutscene director: a multi-track sequencer that plays declarative timelines in
// the space of an anchor (a character standing somewhere, facing its target), so
// one authored sequence works wherever the fight happens to be.
//   camera  shots that CUT or travel on a spline from wherever the previous shot
//           ended, written in code or sampled from a Blender camera track, with
//           FOV, Dutch tilt, trauma and a close-up lighting rig per shot;
//   curves  letterbox, the two time scales, lighting domain, exposure and any
//           named value a sequence wants to animate (dissolve, atmosphere...);
//   beats   everything that happens at a moment: actor clips, control-rig tracks,
//           VFX, SFX, impact frames, UI overlays.
// stageAnchor() finds a safe place in the arena to put two actors for a sequence.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Spring } from "./motion";

const V = T.Vector3,
  Q = T.Quaternion;
const { clamp, lerp } = T.MathUtils;
const DEG = Math.PI / 180;
// Blender camera tracks carry the field of view in scale.x, in these units.
const FOV_UNIT = 50;

/** A point in anchor space, in metres: [right, up, forward]. */
export type P3 = [number, number, number];
/** (time, value) pairs; the value eases smoothly from one pair to the next. */
export type Curve = [number, number][];
type Range = number | [number, number];
export type Ease = "linear" | "in" | "out" | "inOut";
export type Shot = {
  /** Start time in seconds; the shot runs until the next one starts. */
  at: number;
  /** true: jump straight to this shot. false: travel from the previous shot's
   *  last frame (or from the gameplay camera, for the first shot). */
  cut?: boolean;
  ease?: Ease;
  /** Camera and look-at paths: one point holds still, more make a spline. */
  eye?: P3[];
  look?: P3[];
  /** Push the path forward by this fraction of the anchor-to-target distance. */
  eyeGap?: number;
  lookGap?: number;
  /** How far the framing follows the subject off the ground (0..1). */
  lift?: number;
  /** Vertical field of view in degrees: a value, or [from, to]. */
  fov?: Range;
  /** Dutch tilt in degrees. */
  roll?: Range;
  /** Camera trauma, 0..1. */
  shake?: Range;
  /** Hero face/rim lighting rig, 0..1, and the colour of its rim light. */
  light?: number;
  tint?: string;
  /** Frame this actor wherever it is now: the shot's points are measured from
   *  its live position (in the anchor's orientation) instead of from the anchor. */
  follow?: Actor;
  /** Hide the opposing actor: always, or after this fraction of the shot. */
  solo?: boolean | number;
  /** Name of a Blender camera track to play instead of eye/look/fov. */
  track?: string;
};
export type Actor = "hero" | "boss";
/** One moment on the timeline. The director only keeps time; the game acts. */
export type Beat = { at: number } & (
  | {
      /** Start one of Rin's clips; `hold` freezes it on its first frame. */
      hero: string;
      hold?: boolean;
    }
  | {
      /** Start a construct control-rig track, after `wait` s on its first frame. */
      boss: string;
      wait?: number;
    }
  | { vfx: string }
  | { sfx: string; rate?: number; gain?: number }
  | {
      /** Impact frame: this many rendered frames of high-contrast flash. */
      impact: number;
      crimson?: boolean;
    }
  | { ui: string; show: boolean }
  | { cue: string }
);
export type Cutscene = {
  name: string;
  /** "hero": runs on the character's clock, so hitstop holds the camera with the
   *  choreography. "real": wall-clock time. */
  clock: "hero" | "real";
  duration: number;
  /** Seconds the camera takes to settle back into the gameplay rig. */
  blend: number;
  skippable?: boolean;
  shots: Shot[];
  beats?: Beat[];
  /** Letterbox amount, 0..1. */
  bars: Curve;
  /** Time scale of the world (enemy, arena) and of the hero. */
  world?: Curve;
  hero?: Curve;
  /** Lighting-domain takeover, 0..1, and tone-mapping exposure. */
  domain?: Curve;
  exposure?: Curve;
  /** Any other animated value, by name; read back from `out.values`. */
  values?: Record<string, Curve>;
};
export type View = { eye: T.Vector3; look: T.Vector3; fov: number };
type Limits = {
  floor: number;
  radius: number;
  obstacles?: { x: number; z: number; r: number }[];
};
type Options = {
  /** Flip the sequence left-to-right. */
  mirror?: boolean;
  /** Current height of the subject above its standing pose. */
  lift?: () => number;
  /** Live ground positions of the actors, for shots that `follow` one. */
  actors?: Partial<Record<Actor, T.Vector3>>;
  /** Receives every beat as its time comes. Beats a skip jumps over are dropped. */
  on?: (beat: Beat) => void;
  /** Control returns to the game; `skipped` if the player cut it short. Whatever
   *  the sequence was meant to leave behind has to be applied here. */
  end?: (skipped: boolean) => void;
};
/** A construct control-rig pose (see tools/blender/cam_rig.py). */
export type RigPose = {
  position: T.Vector3;
  quaternion: T.Quaternion;
  scale: number;
  /** Left gauntlet lift, right gauntlet lift, spread. */
  hands: T.Vector3;
  /** Extra burn of the core and cracks; 0 = normal. */
  power: number;
};
type Sampler = { evaluate(t: number): ArrayLike<number> };
type Track = {
  duration: number;
  position: Sampler;
  quaternion: Sampler;
  scale: Sampler | null;
};
type Rig = {
  duration: number;
  position: Sampler | null;
  quaternion: Sampler | null;
  scale: Sampler | null;
  hands: Sampler | null;
  power: Sampler | null;
};
type Pose = {
  eye: T.Vector3;
  look: T.Vector3;
  quat: T.Quaternion;
  fixed: boolean;
  fov: number;
  roll: number;
};
const pose = (): Pose => ({
  eye: new V(),
  look: new V(0, 0, 1),
  quat: new Q(),
  fixed: false,
  fov: 50,
  roll: 0,
});
const eases: Record<Ease, (u: number) => number> = {
  linear: (u) => u,
  in: (u) => u * u * u,
  out: (u) => 1 - (1 - u) ** 3,
  inOut: (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2),
};
export function curve(keys: Curve | undefined, t: number, fallback: number) {
  if (!keys?.length) return fallback;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++)
    if (t < keys[i][0]) {
      const [t0, a] = keys[i - 1],
        [t1, b] = keys[i],
        u = (t - t0) / (t1 - t0);
      return a + (b - a) * u * u * (3 - 2 * u);
    }
  return keys[keys.length - 1][1];
}
const range = (r: Range | undefined, from: number, cut: boolean, e: number) =>
  r === undefined
    ? from
    : typeof r === "number"
      ? cut
        ? r
        : lerp(from, r, e)
      : lerp(r[0], r[1], e);
// Uniform Catmull-Rom through the first n points.
function spline(p: T.Vector3[], n: number, u: number, out: T.Vector3) {
  if (n === 1) return out.copy(p[0]);
  const s = clamp(u, 0, 1) * (n - 1),
    i = Math.min(n - 2, Math.floor(s)),
    f = s - i;
  const a = p[Math.max(0, i - 1)],
    b = p[i],
    c = p[i + 1],
    d = p[Math.min(n - 1, i + 2)];
  const f2 = f * f,
    f3 = f2 * f;
  const w0 = -0.5 * f3 + f2 - 0.5 * f,
    w1 = 1.5 * f3 - 2.5 * f2 + 1,
    w2 = -1.5 * f3 + 2 * f2 + 0.5 * f,
    w3 = 0.5 * f3 - 0.5 * f2;
  return out.set(
    a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3,
    a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3,
    a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3,
  );
}

/**
 * Dynamic safe staging. Finds where to stand two actors for a paired sequence:
 * on the line they already share, `spacing` apart and facing each other, moved
 * only as far as needed for the whole performance (including the room each needs
 * behind them for knock-backs and slides) to fit inside the inner ring and clear
 * of obstacles. Writes the new ground positions into `hero` and `boss` and
 * returns how far the pair had to move.
 */
export function stageAnchor(
  hero: T.Vector3,
  boss: T.Vector3,
  o: {
    spacing: number;
    /** Radius of the inner battle ring. */
    ring: number;
    /** Clear ground needed behind each actor, in metres. */
    behindHero?: number;
    behindBoss?: number;
    obstacles?: { x: number; z: number; r: number }[];
  },
) {
  let ax = hero.x - boss.x,
    az = hero.z - boss.z;
  const d = Math.hypot(ax, az);
  if (d < 1e-3) {
    ax = 0;
    az = 1;
  } else {
    ax /= d;
    az /= d;
  }
  const back = o.behindHero ?? 0,
    front = o.behindBoss ?? 0,
    half = (o.spacing + back + front) / 2,
    // Centre of the whole strip the performance uses, measured along the axis
    // from the pair's current midpoint.
    shift = (back - front) / 2;
  let cx = (hero.x + boss.x) / 2 + ax * shift,
    cz = (hero.z + boss.z) / 2 + az * shift;
  const fromX = cx,
    fromZ = cz,
    reach = Math.max(0, o.ring - half);
  for (let pass = 0; pass < 3; pass++) {
    for (const k of o.obstacles ?? []) {
      const dx = cx - k.x,
        dz = cz - k.z,
        l = Math.hypot(dx, dz),
        clear = k.r + half;
      if (l < clear) {
        const s = clear / Math.max(l, 1e-3);
        cx = k.x + (l < 1e-3 ? clear : dx * s);
        cz = k.z + dz * s;
      }
    }
    const l = Math.hypot(cx, cz);
    if (l > reach) {
      cx *= reach / l;
      cz *= reach / l;
    }
  }
  const b = -half + front;
  boss.set(cx + ax * b, 0, cz + az * b);
  hero.set(boss.x + ax * o.spacing, 0, boss.z + az * o.spacing);
  return Math.hypot(cx - fromX, cz - fromZ) + Math.abs(d - o.spacing) / 2;
}

export type Director = ReturnType<typeof cutsceneDirector>;
export function cutsceneDirector(limits: Limits) {
  const tracks = new Map<string, Track>(),
    rigs = new Map<string, Rig>();
  const anchor = new T.Matrix4(),
    inverse = new T.Matrix4(),
    anchorQ = new Q(),
    m = new T.Matrix4(),
    q = new Q(),
    gameQ = new Q(),
    a = new V(),
    b = new V(),
    eyeW = new V(),
    lookW = new V(),
    offset = new V(),
    before = new V();
  const UP = new V(0, 1, 0),
    Z = new V(0, 0, 1);
  const pts = Array.from({ length: 8 }, () => new V());
  // Poses are kept in anchor space; `begin` is where the current shot started.
  const entry = pose(),
    begin = pose(),
    now = pose();
  const weight = new Spring(1);
  let def: Cutscene | null = null,
    beats: Beat[] = [],
    actors: Options["actors"] = {},
    t = 0,
    shot = -1,
    beat = 0,
    gap = 0,
    mirror = 1,
    tail = 0,
    rate = 10,
    ended = false,
    skipped = false,
    // What the sequence this one interrupted was doing to the lighting, so it
    // fades out instead of snapping.
    carrying = false,
    carryDomain = 0,
    carryExposure = 1,
    lift = () => 0,
    on: NonNullable<Options["on"]> = () => {},
    done: NonNullable<Options["end"]> = () => {};
  const out = {
    active: false,
    /** Gameplay input is held while this is true. */
    locked: false,
    skippable: false,
    name: "",
    clock: "real" as Cutscene["clock"],
    time: 0,
    /** 1 while the cutscene owns the camera, easing to 0 as gameplay takes over. */
    weight: 0,
    eye: new V(),
    quat: new Q(),
    fov: 50,
    shake: 0,
    light: 0,
    tint: "",
    solo: false,
    bars: 0,
    world: 1,
    hero: 1,
    domain: 0,
    exposure: 1,
    values: {} as Record<string, number>,
  };
  /**
   * Load Blender tracks: every animation of the `cam_rig` node is a camera move,
   * every animation of `boss_rig` / `boss_hands` a construct performance.
   */
  async function load(url: string) {
    const gltf = await new GLTFLoader().loadAsync(url);
    for (const clip of gltf.animations) {
      const find = (name: string) => {
        const k = clip.tracks.find((k) => k.name === name);
        return k
          ? ((
              k as unknown as { createInterpolant(r?: unknown): Sampler }
            ).createInterpolant() as Sampler)
          : null;
      };
      const position = find("cam_rig.position"),
        quaternion = find("cam_rig.quaternion");
      if (position && quaternion)
        tracks.set(clip.name, {
          duration: clip.duration,
          position,
          quaternion,
          scale: find("cam_rig.scale"),
        });
      if (clip.tracks.some((k) => k.name.startsWith("boss_")))
        rigs.set(clip.name, {
          duration: clip.duration,
          position: find("boss_rig.position"),
          quaternion: find("boss_rig.quaternion"),
          scale: find("boss_rig.scale"),
          hands: find("boss_hands.position"),
          power: find("boss_hands.scale"),
        });
    }
    return [...tracks.keys(), ...rigs.keys()];
  }
  /** Sample a construct track at `time` seconds into `o`; false if unknown. */
  function rig(name: string, time: number, o: RigPose) {
    const r = rigs.get(name);
    if (!r) return false;
    const at = clamp(time, 0, r.duration);
    const p = r.position?.evaluate(at),
      e = r.quaternion?.evaluate(at),
      h = r.hands?.evaluate(at);
    if (p) o.position.set(p[0], p[1], p[2]);
    else o.position.set(0, 0, 0);
    if (e) o.quaternion.set(e[0], e[1], e[2], e[3]).normalize();
    else o.quaternion.identity();
    o.scale = r.scale ? r.scale.evaluate(at)[0] : 1;
    // Exported Y-up: Blender (left, right, spread) arrives as (x, -z, y).
    if (h) o.hands.set(h[0], -h[2], h[1]);
    else o.hands.set(0, 0, 0);
    o.power = r.power ? r.power.evaluate(at)[0] - 1 : 0;
    return true;
  }
  const rigDuration = (name: string) => rigs.get(name)?.duration ?? 0;
  // Slide a camera point back toward what it is looking at until it is inside the
  // arena ring, clear of every obstacle and above the floor.
  function confine(p: T.Vector3, subject: T.Vector3) {
    const R = limits.radius,
      c = subject.x * subject.x + subject.z * subject.z - R * R;
    if (p.x * p.x + p.z * p.z > R * R && c < 0) {
      const dx = p.x - subject.x,
        dz = p.z - subject.z,
        A = dx * dx + dz * dz,
        B = 2 * (subject.x * dx + subject.z * dz),
        s = clamp((-B + Math.sqrt(B * B - 4 * A * c)) / (2 * A), 0, 1);
      p.set(
        subject.x + dx * s,
        subject.y + (p.y - subject.y) * s,
        subject.z + dz * s,
      );
    }
    for (const o of limits.obstacles ?? []) {
      const dx = p.x - o.x,
        dz = p.z - o.z,
        d = Math.hypot(dx, dz);
      if (d < o.r) {
        const k = o.r / Math.max(d, 1e-3);
        p.x = o.x + dx * k;
        p.z = o.z + dz * k;
      }
    }
    p.y = Math.max(p.y, limits.floor);
    return p;
  }
  function path(
    keys: P3[] | undefined,
    first: T.Vector3 | null,
    forward: number,
    up: number,
    e: number,
    o: T.Vector3,
  ) {
    let n = 0;
    if (first) pts[n++].copy(first);
    if (keys)
      for (const k of keys)
        if (n < pts.length)
          pts[n++].set(-k[0] * mirror, k[1] + up, k[2] + forward);
    return n ? spline(pts, n, e, o) : o;
  }
  function sample(s: Shot, seconds: number, e: number, o: Pose) {
    const track = s.track && tracks.get(s.track);
    if (track) {
      const time = Math.min(seconds, track.duration);
      const p = track.position.evaluate(time);
      o.eye.set(p[0] * mirror, p[1], p[2]);
      const r = track.quaternion.evaluate(time);
      o.quat.set(r[0], r[1] * mirror, r[2] * mirror, r[3]).normalize();
      o.fixed = true;
      o.fov = track.scale ? track.scale.evaluate(time)[0] * FOV_UNIT : o.fov;
      o.roll = 0;
      o.look.set(0, 0, -6).applyQuaternion(o.quat).add(o.eye);
      return;
    }
    const cut = !!s.cut,
      up = (s.lift ?? 0) * lift();
    path(s.eye, cut ? null : begin.eye, (s.eyeGap ?? 0) * gap, up, e, o.eye);
    path(
      s.look,
      cut ? null : begin.look,
      (s.lookGap ?? 0) * gap,
      up,
      e,
      o.look,
    );
    o.fixed = false;
    o.fov = range(s.fov, begin.fov, cut, e);
    o.roll =
      s.roll === undefined
        ? begin.roll
        : typeof s.roll === "number"
          ? cut
            ? s.roll * DEG * mirror
            : lerp(begin.roll, s.roll * DEG * mirror, e)
          : lerp(s.roll[0], s.roll[1], e) * DEG * mirror;
  }
  function copy(from: Pose, to: Pose) {
    to.eye.copy(from.eye);
    to.look.copy(from.look);
    to.quat.copy(from.quat);
    to.fixed = false;
    to.fov = from.fov;
    to.roll = from.roll;
  }
  // Where the shot's origin sits relative to the anchor, in anchor space: zero,
  // or the live position of the actor it follows.
  function origin(s: Shot | undefined, o: T.Vector3) {
    const p = s?.follow && actors?.[s.follow];
    if (!p) return o.set(0, 0, 0);
    return o.set(p.x, 0, p.z).applyMatrix4(inverse).setY(0);
  }
  /**
   * Start a cutscene. The anchor stands at `position` (on the ground) facing
   * `towards`; `game` is the live gameplay camera, used as the first frame of a
   * sequence that does not open on a cut.
   */
  function play(
    scene: Cutscene,
    position: T.Vector3,
    towards: T.Vector3,
    game: View,
    options: Options = {},
  ) {
    carrying = !!def;
    carryDomain = out.domain;
    carryExposure = out.exposure;
    def = scene;
    beats = [...(scene.beats ?? [])].sort((x, y) => x.at - y.at);
    t = beat = 0;
    shot = -1;
    ended = skipped = false;
    mirror = options.mirror ? -1 : 1;
    lift = options.lift ?? (() => 0);
    on = options.on ?? (() => {});
    done = options.end ?? (() => {});
    actors = options.actors ?? {};
    for (const k in out.values) delete out.values[k];
    a.subVectors(towards, position).setY(0);
    gap = a.length();
    if (gap < 1e-4) a.set(0, 0, 1);
    a.normalize();
    // Columns: the anchor's left, up and forward.
    anchor
      .makeBasis(b.set(a.z, 0, -a.x), UP, a)
      .setPosition(position.x, 0, position.z);
    inverse.copy(anchor).invert();
    anchorQ.setFromRotationMatrix(anchor);
    entry.eye.copy(game.eye).applyMatrix4(inverse);
    entry.look.copy(game.look).applyMatrix4(inverse);
    entry.fov = game.fov;
    entry.roll = 0;
    copy(entry, now);
    weight.reset(1);
    rate = 6.64 / Math.max(0.05, scene.blend);
    tail = Math.max(
      scene.duration,
      ...[
        scene.bars,
        scene.world,
        scene.hero,
        scene.domain,
        scene.exposure,
        ...Object.values(scene.values ?? {}),
      ].map((c) => (c?.length ? c[c.length - 1][0] : 0)),
    );
    out.active = out.locked = true;
    out.skippable = !!scene.skippable;
    out.name = scene.name;
    out.clock = scene.clock;
    out.weight = 1;
    update(0, 0, game);
  }
  function stop() {
    def = null;
    out.active = out.locked = out.solo = out.skippable = false;
    out.name = out.tint = "";
    out.weight = out.shake = out.light = out.bars = out.domain = 0;
    out.world = out.hero = out.exposure = 1;
  }
  /**
   * End a skippable cutscene now: the beats still ahead are dropped, `end(true)`
   * fires on the next update so the game can apply the final state in one go, and
   * the camera settles into the gameplay rig in a fifth of a second.
   */
  function skip() {
    if (!def?.skippable || ended) return false;
    t = tail;
    beat = beats.length;
    skipped = true;
    rate = 6.64 / 0.22;
    return true;
  }
  /**
   * Advance the timeline and write the camera into `out`. `heroDt` is the hero's
   * clock, `real` the wall clock; `game` is the live gameplay camera to blend to.
   */
  function update(heroDt: number, real: number, game: View) {
    if (!def) return;
    t += def.clock === "hero" ? heroDt : real;
    out.time = t;
    const playing = def;
    while (beat < beats.length && beats[beat].at <= t && !ended) {
      on(beats[beat++]);
      // A beat may have stopped this sequence or started another one.
      if (def !== playing) return;
    }
    if (!ended && t >= def.duration) {
      ended = true;
      out.locked = out.skippable = false;
      done(skipped);
      if (def !== playing) return;
    }
    const shots = def.shots,
      tt = Math.min(t, def.duration - 1e-4);
    let i = 0;
    while (i + 1 < shots.length && shots[i + 1].at <= tt) i++;
    if (i !== shot) {
      copy(shot < 0 ? entry : now, begin);
      // Keep the hand-over continuous when the two shots follow different things.
      origin(shots[shot], before).sub(origin(shots[i], offset));
      begin.eye.add(before);
      begin.look.add(before);
      shot = i;
    }
    const s = shots[i],
      end = i + 1 < shots.length ? shots[i + 1].at : def.duration,
      u = clamp((tt - s.at) / Math.max(1e-4, end - s.at), 0, 1),
      e = eases[s.ease ?? "inOut"](u);
    sample(s, tt - s.at, e, now);
    origin(s, offset);
    eyeW.copy(now.eye).add(offset).applyMatrix4(anchor);
    lookW.copy(now.look).add(offset).applyMatrix4(anchor);
    confine(eyeW, lookW);
    if (now.fixed) q.copy(anchorQ).multiply(now.quat);
    else {
      q.setFromRotationMatrix(m.lookAt(eyeW, lookW, UP));
      if (now.roll) q.multiply(gameQ.setFromAxisAngle(Z, now.roll));
    }
    const w = ended ? Math.max(0, weight.to(0, rate, real)) : 1;
    gameQ.setFromRotationMatrix(m.lookAt(game.eye, game.look, UP));
    out.weight = w;
    out.eye.lerpVectors(game.eye, eyeW, w);
    out.quat.copy(gameQ).slerp(q, w);
    out.fov = lerp(game.fov, now.fov, w);
    out.shake =
      (typeof s.shake === "number"
        ? s.shake
        : s.shake
          ? lerp(s.shake[0], s.shake[1], u)
          : 0) * (ended ? 0 : 1);
    out.light = ended ? 0 : (s.light ?? 0);
    out.tint = s.tint ?? "";
    out.solo =
      !ended &&
      (s.solo === true || (typeof s.solo === "number" && u >= s.solo));
    out.bars = curve(def.bars, t, 0);
    out.world = curve(def.world, t, 1);
    out.hero = curve(def.hero, t, 1);
    const carry = carrying ? 1 - clamp(t / 0.3, 0, 1) : 0;
    out.domain = Math.max(curve(def.domain, t, 0), carryDomain * carry);
    out.exposure = lerp(curve(def.exposure, t, 1), carryExposure, carry);
    if (def.values)
      for (const k in def.values) out.values[k] = curve(def.values[k], t, 0);
    if (ended && w < 0.002 && t >= tail) stop();
  }
  return { out, load, play, update, skip, stop, tracks, rig, rigDuration };
}

/**
 * Two-point lighting rig for close-ups: a warm key on the camera side of the
 * subject's face and a tinted rim behind it. Both lights exist for the whole
 * session, so switching the rig on never changes a shader's light count.
 */
export function heroLights(scene: T.Scene) {
  const key = new T.PointLight(0xfff0e2, 0, 7, 2),
    rim = new T.PointLight(0xffffff, 0, 7, 2);
  scene.add(key, rim);
  const amount = new Spring(0),
    toCam = new V(),
    side = new V(),
    up = new V(0, 1, 0),
    white = new T.Color(0xffffff);
  return (
    target: number,
    dt: number,
    camera: T.Camera,
    head: T.Vector3,
    tint: T.ColorRepresentation,
  ) => {
    const w = Math.max(0, amount.to(target, 40, dt));
    key.intensity = w * 9;
    rim.intensity = w * 22;
    if (w < 0.003) return;
    toCam.subVectors(camera.position, head).normalize();
    side.crossVectors(up, toCam).normalize();
    key.position
      .copy(head)
      .addScaledVector(toCam, 1.5)
      .addScaledVector(side, 0.9).y += 0.55;
    rim.position
      .copy(head)
      .addScaledVector(toCam, -1.3)
      .addScaledVector(side, -0.95).y += 0.8;
    rim.color.set(tint).lerp(white, 0.5);
  };
}
