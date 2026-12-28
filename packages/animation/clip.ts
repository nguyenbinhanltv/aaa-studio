// A written motion on a body: solved once for every frame, then an ordinary clip that the Studio plays like any other.
import * as T from "three";
import { amiss } from "./amiss";
import { carry, lies, type Body, type Frame } from "./body";
import { BREATHS, breathing } from "./breath";
import { backOf, settled } from "./floor";
import { goes } from "./gait";
import { HUMANS, type Human, type Side } from "./human";
import { play, timesOfKeys, type Span } from "./keys";
import { paces, timesOfPaces } from "./paces";
import { seatOf, type Seat } from "./seat";
import { headroom, solve } from "./solve";
import { FPS, type Arm, type Held, type Leg, type Part, type Pose, type Text, type Way } from "./text";

export { FPS };

export interface Motion {
  /** The body in every frame, and of a loop the first frame once more at its end. */
  frames: Frame[];
  loop: boolean;
  /** Metres a second that it travels on this body, - backwards. The clip itself stays over one spot. */
  speed: number;
  /** The same to its left, - to its right. */
  aside?: number;
  /** How far all of it has gone inside the clip by each frame, metres to its left and ahead of where it began: what **In place**
   *  takes out. How the hips sway over that belongs to the motion. */
  way?: readonly Way[];
  /** How far it has turned round on the spot by its end, degrees, + to the left. */
  turns?: number;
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
  if ("keys" in text) return { ...timesOfKeys(text.keys, text.loop), sword: text.sword };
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
  if ("stand" in text) {
    const { frames, stands } = timesOfPaces(text);
    return { frames, loop: false, stands, free: { left: [[0, frames]], right: [[0, frames]] }, rests: { left: [], right: [] }, sits: [], down: [], leans: [] };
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
/** It throws the reason where a text cannot be solved on any body. */
export function motionOf(text: Text, body: Body): Motion {
  const wrong = amiss(text);
  if (wrong) throw Error(wrong);
  const times = timesOf(text);
  if ("pose" in text) {
    const { pose, lower } = holding(text, body),
      // The elbows find their place once and keep it: looked for in every frame they would jump.
      { found } = solve(pose(0), body);
    const frames = closed(Array.from({ length: BREATHS }, (_, i) => solve(lower(pose(i / BREATHS)), body, found)));
    return { ...times, frames, speed: 0, ...thingsOf(times, frames, body) };
  }
  if ("keys" in text) {
    const { keys, goes: [left] = [0, 0] } = text,
      /** A foot that has landed for good has the middle where all of it has gone, and before that as far as it has come itself. */
      middles = (own: (pose: Pose) => Leg) => {
        const legs = keys.map(({ pose }) => own(pose)),
          up = legs.map(({ ankle }) => !!ankle).lastIndexOf(true),
          home = legs.find(({ toe }) => toe)?.toe![0] ?? 0;
        return legs.map(({ toe }, i) => (i > up ? left : Math.max(Math.min(0, left), Math.min(Math.max(0, left), (toe?.[0] ?? home) - home))));
      },
      [lefts, rights] = [middles(({ l }) => l), middles(({ r }) => r)],
      frames = play(keys.map((key, i) => ({ ...key, pose: settled(apart(key.pose, body, { left: lefts[i], right: rights[i] }), body) })), body, text.loop);
    return { ...times, frames, speed: 0, ...(text.goes && { way: wayOf(frames, text.goes, body) }), ...thingsOf(times, frames, body) };
  }
  if ("stand" in text) {
    const { pose, lower } = holding(text.stand, body),
      made = paces(text, lower(pose(0)), body);
    return { ...times, ...made, speed: 0, ...("turn" in text && { turns: text.turn }) };
  }
  const { gait } = text,
    fast = gait.speed * body.k,
    frames = closed(goes(gait, body));
  if (gait.aside) return { ...times, frames, speed: 0, aside: gait.aside === "left" ? fast : -fast };
  return { ...times, frames, speed: gait.back ? -fast : fast };
}
/** A held pose at each part of its loop, and how much lower all of it goes so that no leg is pulled off its spot, on a body with
 *  shorter ones either. */
function holding(text: Held, body: Body) {
  // The held poses were approved with the hem of a robe counted as part of the shin, and their numbers are kept.
  const pose = breathing({ ...text, pose: settled(apart(text.pose, body), body, true) }),
    down = Math.min(0, ...Array.from({ length: 24 }, (_, i) => headroom(pose(i / 24), body)));
  return { pose, lower: (p: Pose): Pose => ({ ...p, hips: [p.hips[0], p.hips[1] + down, p.hips[2]] }) };
}
/** How far a motion by its keys has gone: as far as its hips, which go back before a hop and on after it, and then stand still. */
function wayOf(frames: readonly Frame[], goes: Way, { k }: Body): Way[] {
  const [left, ahead] = goes.map((x) => x * k),
    { x, z } = frames[0].at.get("hips")!;
  let most = 0;
  const gone = frames.map(({ at }) => {
    const hips = at.get("hips")!;
    return (most = Math.min(1, Math.max(most, ((hips.x - x) * left + (hips.z - z) * ahead) / (left ** 2 + ahead ** 2 || 1))));
  });
  gone[gone.length - 1] = 1;
  // Without a corner where it sets off and where it arrives.
  return gone.map((_, i): Way => {
    const wide = Math.min(5, i, gone.length - 1 - i),
      share = gone.slice(i - wide, i + wide + 1).reduce((sum, x) => sum + x, 0) / (2 * wide + 1);
    return [left * share, ahead * share];
  });
}
/** The seat and the wall, where this body needs them: once it has sat down, or before it gets up. */
function thingsOf({ sits: [sat], leans: [leant] }: Pick<Motion, "sits" | "leans">, frames: readonly Frame[], body: Body): Pick<Motion, "seat" | "wall"> {
  const then = ([from, to]: Span) => carry(body, frames[from ? to : 0]);
  return { seat: sat && seatOf(body, then(sat)), wall: leant && (backOf(body, then(leant)) ?? undefined) };
}
/** Wide shoes on short legs stand further apart than the text says: neither the shoe nor its heel goes over the middle, which may
 *  be another one for each foot while the body goes to the side. */
function apart(pose: Pose, body: Body, middle: Record<Side, number> = { left: 0, right: 0 }): Pose {
  const leg = (is: Leg, side: Side): Leg => {
    if (!is.toe) return is;
    const sg = side === "left" ? 1 : -1,
      heel = Math.max(0, (body.ball[side].z - Math.min(body.ball[side].z, ...body.soles[side].map(({ at }) => at.z))) / body.k),
      shoe = body.thick.shoe / body.k,
      turned = Math.sin(((sg * (is.yaw ?? sg * 8)) / 180) * Math.PI),
      // A heel is narrower than the ball.
      least = Math.max(shoe + 0.012, 0.75 * shoe + 0.004 + heel * turned);
    return { ...is, toe: [middle[side] + sg * Math.max(sg * (is.toe[0] - middle[side]), least), is.toe[1]] };
  };
  return { ...pose, l: leg(pose.l, "left"), r: leg(pose.r, "right") };
}
/** The last frame is the first one itself, so there is no seam. */
const closed = (frames: Frame[]) => [...frames, frames[0]];

// ---- On the bones ------------------------------------------------------------------------------------------------------
const holds = new T.Quaternion();
/** Which way a bone lies in a frame, seen from the node it hangs on: what a clip turns. */
function boneIn(body: Body, frame: Frame, bone: Human, out: T.Quaternion) {
  const up = body.up.get(bone)!,
    between = body.hangs.get(bone)!;
  if (up) lies(body, frame, up, holds).multiply(between);
  else holds.copy(between);
  return lies(body, frame, bone, out).premultiply(holds.invert());
}
/** Where the hips are in a frame, seen from the node they hang on: what a clip moves. */
const hipsIn = (body: Body, { at }: Frame, out: T.Vector3) => out.copy(at.get("hips")!).applyMatrix4(body.toHips);

/** Puts one frame on those bones, without a clip: for a motion that is made while it plays (playset.ts). It leaves them as a mixer
 *  would, so what goes with them comes after it, a VRM's skin too. */
export function posedBy(body: Body): (frame: Frame) => void {
  const { bones } = body.rig,
    hips = bones.get("hips")!;
  return (frame) => {
    for (const [bone, node] of bones) boneIn(body, frame, bone, node.quaternion);
    hipsIn(body, frame, hips.position);
  };
}
/** As a clip on the bones that a clip turns. */
export function clipOf(name: string, motion: Pick<Motion, "frames">, body: Body): T.AnimationClip {
  const steps = clipping(name, motion, body);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}
/** The same one bone after another, for a page that draws pictures in the meantime: a minute of frames takes a quarter of a second. */
export function* clipping(name: string, { frames }: Pick<Motion, "frames">, body: Body): Generator<undefined, T.AnimationClip> {
  const times = Float32Array.from(frames, (_, i) => i / FPS),
    tracks: T.KeyframeTrack[] = [],
    turn = new T.Quaternion(),
    place = new T.Vector3();
  for (const bone of HUMANS) {
    const node = body.rig.bones.get(bone);
    if (!node) continue;
    const turns = new Float32Array(frames.length * 4);
    frames.forEach((frame, i) => {
      boneIn(body, frame, bone, turn);
      // The two signs of a turn say the same; kept alike from frame to frame, no player goes the long way round.
      const was = i * 4 - 4;
      if (i && turns[was] * turn.x + turns[was + 1] * turn.y + turns[was + 2] * turn.z + turns[was + 3] * turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
      turn.toArray(turns, i * 4);
    });
    tracks.push(new T.QuaternionKeyframeTrack(`${node.name}.quaternion`, times, turns));
    if (bone === "hips") {
      const places = new Float32Array(frames.length * 3);
      frames.forEach((frame, i) => hipsIn(body, frame, place).toArray(places, i * 3));
      tracks.push(new T.VectorKeyframeTrack(`${node.name}.position`, times, places));
    }
    yield;
  }
  return new T.AnimationClip(name, times[frames.length - 1], tracks);
}
