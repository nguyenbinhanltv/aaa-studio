// A written motion on a body: solved once for every frame, then an ordinary clip that the Studio plays like any other.
import * as T from "three";
import { carry, lies, type Body, type Frame } from "./body";
import { backOf, settled } from "./floor";
import { goes } from "./gait";
import { HUMANS, type Side } from "./human";
import { play, timesOfKeys, type Span } from "./keys";
import { seatOf, type Seat } from "./seat";
import { headroom, solve } from "./solve";
import { FPS, type Arm, type Held, type Leg, type Part, type Pose, type Text, type V3 } from "./text";

export { FPS };
/** A held pose comes round again after two breaths of 2.4 s. */
const BREATHS = 288;

export interface Motion {
  /** The body in every frame, and of a loop the first frame once more at its end. */
  frames: Frame[];
  loop: boolean;
  /** Metres a second that it travels on this body, - backwards. The clip itself stays over one spot. */
  speed: number;
  /** When each foot is planted, time after time: from the frame it comes down to the last one it stands. That one may lie after
   *  the loop's end. */
  stands: Record<Side, Span[]>;
  /** When each hand hangs or swings free, and when it lies on something. */
  free: Record<Side, Span[]>;
  rests: Record<Side, { span: Span; on: Part }[]>;
  /** What it sits on, and when. */
  seat?: Seat;
  sits: Span[];
  /** When it kneels, sits or lies on the floor. */
  down: Span[];
  /** When it leans on a wall, and how far behind the middle that stands. */
  wall?: number;
  leans: Span[];
  /** The hand that holds a sword, and the frames in which its blows land. */
  sword?: Side;
  hits?: readonly number[];
}

/** What a text says of its time before it is solved, alike on every body. */
export function timesOf(text: Text): Omit<Motion, "frames" | "speed" | "seat" | "wall"> & { frames: number } {
  if ("keys" in text) return { ...timesOfKeys(text.keys), sword: text.sword };
  if ("pose" in text) {
    const { L, R, l, r, sits, down, wall } = text.pose,
      always: Span[] = [[0, BREATHS]],
      lying = ({ rest }: Arm) => (rest ? [{ span: always[0], on: rest }] : []);
    return {
      frames: BREATHS, loop: true,
      stands: { left: l.ankle ? [] : always, right: r.ankle ? [] : always },
      free: { left: L.from === "shoulder" ? always : [], right: R.from === "shoulder" ? always : [] },
      rests: { left: lying(L), right: lying(R) },
      sits: sits ? always : [], down: down ? always : [], leans: wall ? always : [], sword: text.sword,
    };
  }
  const { frames: n, stance, back } = text.gait,
    planted = (side: Side): Span => {
      const long = stance * n,
        lands = side === "left" ? 0 : n / 2;
      if (!back) return [lands, Math.floor(lands + long)];
      // Backwards the foot comes down where it would have left.
      const from = Math.ceil(n - lands - long),
        round = from < 0 ? n : 0;
      return [from + round, n - lands + round];
    };
  return { frames: n, loop: true, stands: { left: [planted("left")], right: [planted("right")] }, free: { left: [[0, n]], right: [[0, n]] }, rests: { left: [], right: [] }, sits: [], down: [], leans: [] };
}
export function motionOf(text: Text, body: Body): Motion {
  const times = timesOf(text);
  if ("pose" in text) {
    const pose = breathing({ ...text, pose: settled(apart(text.pose, body), body) }),
      // The elbows find their place once and keep it: looked for in every frame they would jump.
      { found } = solve(pose(0), body),
      // No leg is pulled off its spot, on a body with shorter ones either: then all of it goes a little lower.
      down = Math.min(0, ...Array.from({ length: 24 }, (_, i) => headroom(pose(i / 24), body))),
      lower = (p: Pose): Pose => ({ ...p, hips: [p.hips[0], p.hips[1] + down, p.hips[2]] });
    const frames = closed(Array.from({ length: BREATHS }, (_, i) => solve(lower(pose(i / BREATHS)), body, found)));
    return { ...times, frames, speed: 0, ...thingsOf(times, frames, body) };
  }
  if ("keys" in text) {
    const frames = play(text.keys.map((key) => ({ ...key, pose: settled(apart(key.pose, body), body) })), body);
    return { ...times, frames, speed: 0, ...thingsOf(times, frames, body) };
  }
  const { gait } = text;
  return { ...times, frames: closed(goes(gait, body)), speed: (gait.back ? -1 : 1) * gait.speed * body.k };
}
/** The seat and the wall, where this body needs them: once it has sat down, or before it gets up. */
function thingsOf({ sits: [sat], leans: [leant] }: Pick<Motion, "sits" | "leans">, frames: readonly Frame[], body: Body): Pick<Motion, "seat" | "wall"> {
  const then = ([from, to]: Span) => carry(body, frames[from ? to : 0]);
  return { seat: sat && seatOf(body, then(sat)), wall: leant && (backOf(body, then(leant)) ?? undefined) };
}
/** Wide shoes on short legs stand further apart than the text says: neither the shoe nor its heel goes over the middle. */
function apart(pose: Pose, body: Body): Pose {
  const leg = (is: Leg, side: Side): Leg => {
    if (!is.toe) return is;
    const sg = side === "left" ? 1 : -1,
      heel = Math.max(0, (body.ball[side].z - Math.min(body.ball[side].z, ...body.soles[side].map(({ at }) => at.z))) / body.k),
      shoe = body.thick.shoe / body.k,
      turned = Math.sin(((sg * (is.yaw ?? sg * 8)) / 180) * Math.PI),
      // A heel is narrower than the ball.
      least = Math.max(shoe + 0.012, 0.75 * shoe + 0.004 + heel * turned);
    return { ...is, toe: [sg * Math.max(sg * is.toe[0], least), is.toe[1]] };
  };
  return { ...pose, l: leg(pose.l, "left"), r: leg(pose.r, "right") };
}
/** The last frame is the first one itself, so there is no seam. */
const closed = (frames: Frame[]) => [...frames, frames[0]];

/** Two breaths, the weight over to one leg and to the other, and the eyes a little about: on top of the pose as it is written. */
function breathing({ pose, sway = 0.3 }: Held) {
  const plus = (a: V3 = [0, 0, 0], b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  return (ph: number): Pose => {
    const wave = (times: number, late = 0) => Math.sin(Math.PI * 2 * (times * ph - late)),
      breath = wave(2),
      after = wave(2, 0.09),
      over = wave(1) * sway,
      follows = wave(1, 0.06) * sway;
    /** A hanging arm is lifted by the breath and trails behind the weight. */
    const hangs = (arm: Arm, sg: number): Arm =>
      arm.from === "shoulder" && arm.wrist
        ? {
            ...arm,
            at: plus(arm.at, [sg * 0.008 * after, 0.008 * after, sg * 0.012 * follows]),
            wrist: { roll: arm.wrist.roll + after, bend: [arm.wrist.bend[0] - 1.5 * after, arm.wrist.bend[1]] },
          }
        : arm;
    // Whoever sits or leans breathes with the chest alone.
    const free = +!(pose.sits || pose.down || pose.wall);
    return {
      ...pose,
      hips: plus(pose.hips, [0.028 * over * free, -0.003 * breath * free, 0.004 * follows * free]),
      pelvis: plus(pose.pelvis, [0.4 * breath * free, 1.5 * over * free, -2.6 * over * free]),
      chest: plus(pose.chest, [-1.3 * breath, 1.2 * follows, 3.1 * follows]),
      head: plus(pose.head, [0.8 * after, -3.3 * wave(1, -0.2), -1.2 * follows]),
      L: hangs(pose.L, 1),
      R: hangs(pose.R, -1),
    };
  };
}

/** As a clip on the bones that a clip turns. */
export function clipOf(name: string, { frames }: Pick<Motion, "frames">, body: Body) {
  const times = Float32Array.from(frames, (_, i) => i / FPS),
    tracks: T.KeyframeTrack[] = [],
    turn = new T.Quaternion(),
    holds = new T.Quaternion(),
    place = new T.Vector3();
  for (const bone of HUMANS) {
    const node = body.rig.bones.get(bone);
    if (!node) continue;
    const up = body.up.get(bone)!,
      between = body.hangs.get(bone)!,
      turns = new Float32Array(frames.length * 4);
    frames.forEach((frame, i) => {
      // Which way the bone lies, seen from the node it hangs on.
      if (up) lies(body, frame, up, holds).multiply(between);
      else holds.copy(between);
      lies(body, frame, bone, turn).premultiply(holds.invert());
      // The two signs of a turn say the same; kept alike from frame to frame, no player goes the long way round.
      const was = i * 4 - 4;
      if (i && turns[was] * turn.x + turns[was + 1] * turn.y + turns[was + 2] * turn.z + turns[was + 3] * turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
      turn.toArray(turns, i * 4);
    });
    tracks.push(new T.QuaternionKeyframeTrack(`${node.name}.quaternion`, times, turns));
    if (bone === "hips") {
      const places = new Float32Array(frames.length * 3);
      frames.forEach((frame, i) => place.copy(frame.at.get("hips")!).applyMatrix4(body.toHips).toArray(places, i * 3));
      tracks.push(new T.VectorKeyframeTrack(`${node.name}.position`, times, places));
    }
  }
  return new T.AnimationClip(name, times[frames.length - 1], tracks);
}
