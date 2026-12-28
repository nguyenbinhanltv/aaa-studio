// A quick move in lines. In a blow nothing moves at the same time: the hips begin, then come chest, shoulder, elbow and wrist, and the
// blade is last. So each part has a line of its own, by the frames in which it is somewhere, and the key poses are read off all of them.
import * as T from "three";
import { smoothly } from "../curve";
import type { Arm, Key, Leg, Pose, V3 } from "../text";
import { FPS } from "../text";
import type { Side } from "../human";
import { gripping } from "../weapon";

/** Where something is, by its frame. It goes from one to the next softly and never past one. */
export type Line = readonly (readonly [frame: number, ...values: number[]])[];
const along = (points: Line) => {
  const at = points.map(([frame]) => frame),
    ways = points[0].slice(1).map((_, c) => smoothly(at, points.map((point) => point[c + 1])));
  return (frame: number) => ways.map((way) => way(frame));
};
const RAD = Math.PI / 180;
const turned = ([pitch, yaw, roll]: readonly number[]) => new T.Quaternion().setFromEuler(new T.Euler(pitch * RAD, yaw * RAD, roll * RAD, "YXZ"));
const rounded = (v: T.Vector3 | readonly number[], by = 1000) => (v instanceof T.Vector3 ? v.toArray() : v).map((x) => Math.round(x * by) / by + 0) as unknown as V3;

/** How a blade lies: `deg` from the front, on the way of a cut that goes to `to` as it passes there: 0 straight down, 90 to the left, -90
 *  to the right, 180 up. So a cut is a line of `deg` alone, and its edge is in front all the way. `roll` turns the edge about the blade. */
export function blade(deg: number, to: number, roll = 0): { point: V3; edge: V3 } {
  const [cos, sin] = [Math.cos(deg * RAD), Math.sin(deg * RAD)],
    goes = new T.Vector3(Math.sin(to * RAD), -Math.cos(to * RAD), 0),
    front = new T.Vector3(0, 0, 1),
    point = front.clone().multiplyScalar(cos).addScaledVector(goes, sin),
    edge = goes.multiplyScalar(cos).addScaledVector(front, -sin).applyAxisAngle(point, roll * RAD);
  return { point: rounded(point), edge: rounded(edge) };
}

/** A foot: where its toe joint stands, from one frame to another. Between two of them it is in the air. */
export interface Step {
  from: number;
  to: number;
  toe: readonly [x: number, z: number];
}
export interface Foot {
  steps: readonly Step[];
  /** Which way it points and how far its heel is up. */
  yaw: Line;
  pitch: Line;
  /** How high its ankle is carried in the middle of a step. */
  high?: number;
  /** Where its ankle is in a leap, from the hips as they are turned: aside, how far the leg is drawn up, and in front. Without it the
   *  foot goes straight from one place to the next. */
  air?: Line;
}
/** From the toe joint back to the ankle, and how high that is over a foot that stands. */
const [LONG, ANKLE] = [0.115, 0.08];
function footOf({ steps, yaw, pitch, high = 0.17, air = [] }: Foot, hips: ReturnType<typeof along>, pelvis: ReturnType<typeof along>) {
  const [turns, lifts] = [along(yaw), along(pitch)],
    ankle = ({ toe: [x, z] }: Step, frame: number) => {
      const [[y], [p]] = [turns(frame), lifts(frame)],
        back = LONG * Math.cos(p * RAD);
      return [x - back * Math.sin(y * RAD), ANKLE + LONG * Math.sin(Math.max(0, p) * RAD), z - back * Math.cos(y * RAD)];
    },
    flights = steps.slice(1).map((is, i) => {
      const was = steps[i],
        [a, b] = [ankle(was, was.to), ankle(is, is.from)],
        over = air
          .filter(([frame]) => frame > was.to && frame < is.from)
          .map(([frame, x, up, z]) => {
            const [hx, hy, hz] = hips(frame),
              [sin, cos] = [Math.sin(pelvis(frame)[1] * RAD), Math.cos(pelvis(frame)[1] * RAD)];
            return [frame, hx + x * cos + z * sin, ANKLE + hy + up, hz - x * sin + z * cos] as const;
          });
      if (over.length) return along([[was.to, ...a], ...over, [is.from, ...b]]);
      const low = Math.max(a[1], b[1]);
      return (frame: number) => {
        const share = (frame - was.to) / (is.from - was.to),
          gone = share * share * (3 - 2 * share),
          [x, y, z] = a.map((v, c) => v + (b[c] - v) * gone);
        return [x, y + Math.max(0, high - low) * 4 * share * (1 - share), z];
      };
    });
  return (frame: number): Leg => {
    const [[yaw], [pitch], [, trunk]] = [turns(frame), lifts(frame), pelvis(frame)],
      // The knee goes between the way the hips look and that of the foot.
      knee = (trunk + (yaw - trunk) * 0.6) * RAD,
      way = { yaw: Math.round(yaw * 10) / 10, pitch: Math.round(pitch * 10) / 10 + 0, knee: rounded([Math.sin(knee), 0, Math.cos(knee)]) },
      stands = steps.find(({ from, to }) => frame >= from && frame <= to);
    return stands ? { toe: stands.toe, ...way } : { ankle: rounded(flights[steps.findIndex(({ from }) => from > frame) - 1](frame)), ...way };
  };
}

/** A whole move. `keys`: the frames its key poses are read at. */
export interface Lines {
  keys: readonly number[];
  hits?: readonly number[];
  hips: Line;
  pelvis: Line;
  chest: Line;
  /** Which way it looks in space: down and to the left. */
  look: Line;
  /** The hand with the sword from the chest, how its blade lies, and how far out its elbow is: 0 hangs straight under the arm. */
  hand: Line;
  blade: Line;
  elbow: Line;
  /** The other hand, which balances, with its elbow; how it is held against its forearm: the roll, up and to the front; and how far
   *  it is closed. */
  free: Line;
  bent: Line;
  wrist: Line;
  l: Foot;
  r: Foot;
}
/** Where the shoulders are from the chest, near enough for every body, and where an elbow points that is `out` degrees from
 *  hanging straight down. */
const SHOULDER = [0.145, 0.19, 0] as const;
function elbowOf(side: Side, hand: V3, out: number, trunk: T.Quaternion) {
  const sg = side === "left" ? 1 : -1,
    line = new T.Vector3(hand[0] - sg * SHOULDER[0], hand[1] - SHOULDER[1], hand[2]).applyQuaternion(trunk).normalize(),
    down = new T.Vector3(0, -1, 0);
  return rounded(down.projectOnPlane(line).normalize().applyAxisAngle(line, sg * out * RAD));
}
/** A neck turns no further. */
const NECK = 68;
/** Its key poses. */
export function keysOf({ keys, hits = [], l, r, ...lines }: Lines): Key[] {
  const [hips, pelvis, chest, look, hand, lies, elbow, free, bent, wrist] = (["hips", "pelvis", "chest", "look", "hand", "blade", "elbow", "free", "bent", "wrist"] as const).map((name) => along(lines[name])),
    [left, right] = [footOf(l, hips, pelvis), footOf(r, hips, pelvis)];
  return keys.map((frame): Key => {
    const trunk = turned(pelvis(frame)).multiply(turned(chest(frame))),
      { x, y, z } = new T.Euler().setFromQuaternion(trunk.clone().invert().multiply(turned([...look(frame), 0])), "YXZ"),
      [deg, to, roll] = lies(frame),
      { point, edge } = blade(deg, to, roll),
      [about, up, front, curl] = wrist(frame),
      [other, main] = [rounded(free(frame)), rounded(hand(frame))],
      L: Arm = { from: "chest", at: other, elbow: elbowOf("left", other, bent(frame)[0], trunk), wrist: { roll: Math.round(about), bend: [Math.round(up), Math.round(front)] }, curl: Math.round(curl * 100) / 100 },
      R: Arm = { from: "chest", at: main, elbow: elbowOf("right", main, elbow(frame)[0], trunk), ...gripping("right", point, edge) },
      pose: Pose = {
        hips: rounded(hips(frame)), pelvis: rounded(pelvis(frame), 10), chest: rounded(chest(frame), 10),
        head: rounded([x / RAD, Math.max(-NECK, Math.min(NECK, y / RAD)), z / RAD], 10),
        L, R, l: left(frame), r: right(frame),
      };
    return { t: Math.round((frame / FPS) * 1e4) / 1e4, pose, ...(hits.includes(frame) && { hit: true as const }) };
  });
}
