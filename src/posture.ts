import * as T from "three";
import { Spring } from "./motion";
import { live } from "./rinblend"; // rin C2
// rin C2: the lean into a turn tops out at 8 degrees and trails it by ~80 ms
// (a critically damped spring at 25/s); before C2, 0.2 rad at 14/s.
const LEAN = live ? 0.1396 : 0.2,
  LAG = live ? 25 : 14;
const V = T.Vector3,
  Q = T.Quaternion,
  { clamp, smoothstep } = T.MathUtils;
type Bone = (key: string) => T.Object3D;
const turn = (a: number, b: number) =>
  Math.atan2(Math.sin(b - a), Math.cos(b - a));

export type Posture = {
  /** Ground speed, m/s. */
  speed: number;
  /** Yaw rate of the character, rad/s (positive turns to her left). */
  turnRate: number;
  /** 0 = standing or performing a move, 1 = running freely. */
  ground: number;
  /** 0..1 forward kick as a dash leaves the ground. */
  dash: number;
  /** World point the head should favour, and how much (0 = leave the clip alone). */
  look: T.Vector3;
  lookWeight: number;
  /** rin C2: 1 while she moves freely (any gait); the head leads her turns. */
  free?: number;
};

// Procedural motion layered over the clip pose every frame, after the mixer and
// before foot IK and the spring chains:
//   1. banking: the whole figure leans from her feet into a turn, the torso a
//      little further, the pelvis leads the turn and the head stays level;
//   2. drive: she pitches forward while gaining speed and sits back when braking;
//   3. look-at: upper spine, neck and head share a clamped, damped turn toward
//      the locked target, relaxing when it is behind her or the lock is off.
// Rotations are applied about world axes, so the bones' rest roll does not matter.
export function posture(bone: Bone, hero: T.Object3D, model: T.Object3D) {
  const hips = bone("Hips"),
    spine = bone("Spine1"),
    chest = bone("Spine2"),
    neck = bone("Neck"),
    head = bone("Head");
  const bank = new Spring(),
    lead = new Spring(),
    drive = new Spring(),
    lookYaw = new Spring(),
    lookPitch = new Spring(),
    lookW = new Spring(),
    headLead = new Spring(); // rin C2
  const q = new Q(),
    pq = new Q(),
    up = new V(0, 1, 0),
    forward = new V(),
    left = new V(),
    axis = new V(),
    at = new V(),
    to = new V();
  const share: [T.Object3D, number][] = [
    [chest, 0.22],
    [neck, 0.3],
    [head, 0.48],
  ];
  let lastSpeed = 0;
  function twist(b: T.Object3D, about: T.Vector3, angle: number) {
    if (Math.abs(angle) < 1e-5) return;
    b.parent!.getWorldQuaternion(pq);
    q.setFromAxisAngle(about, angle).multiply(pq).premultiply(pq.invert());
    b.quaternion.premultiply(q);
  }
  return (dt: number, o: Posture) => {
    const yaw = hero.rotation.y;
    forward.set(Math.sin(yaw), 0, Math.cos(yaw));
    left.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const lean = bank.to(
        clamp(o.turnRate * 0.021, -LEAN, LEAN) * o.ground,
        LAG,
        dt,
      ),
      hipLead = lead.to(
        clamp(o.turnRate * 0.013, -0.13, 0.13) * o.ground,
        11,
        dt,
      );
    const accel = dt > 0 ? (o.speed - lastSpeed) / dt : 0;
    if (dt > 0) lastSpeed = o.speed;
    const tip = drive.to(
      clamp(accel * 0.011, -0.1, 0.15) * o.ground + o.dash * 0.17,
      11,
      dt,
    );
    // From the ground up: feet stay under her while the figure leans.
    model.rotation.set(tip * 0.5, 0, lean * 0.55);
    twist(hips, up, hipLead);
    twist(spine, forward, lean * 0.42);
    twist(spine, left, tip * 0.5);
    twist(chest, up, -hipLead * 0.6);
    const w = lookW.to(o.lookWeight, 6, dt);
    let wantYaw = 0,
      wantPitch = 0;
    if (w > 0.002) {
      head.getWorldPosition(at);
      to.subVectors(o.look, at);
      const off = turn(yaw, Math.atan2(to.x, to.z)),
        // Past her shoulder she lets it go instead of craning round.
        reach = 1 - smoothstep(Math.abs(off), 1.9, 2.7);
      wantYaw = clamp(off, -1.1, 1.1) * reach;
      wantPitch =
        clamp(Math.atan2(to.y, Math.hypot(to.x, to.z)), -0.35, 0.42) * reach;
    }
    const lookY = lookYaw.to(wantYaw, 9, dt) * w,
      lookP = lookPitch.to(wantPitch, 9, dt) * w;
    axis.copy(left).applyAxisAngle(up, lookY);
    for (const [b, k] of share) {
      twist(b, up, lookY * k);
      twist(b, axis, -lookP * k);
    }
    // Level the head against the bank, so her eyes stay on the horizon.
    twist(head, forward, -lean * 0.6);
    // rin C2: the head leads the turn, up to 15 degrees.
    if (live)
      twist(
        head,
        up,
        headLead.to(clamp(o.turnRate * 0.09, -0.26, 0.26) * (o.free ?? 0), 18, dt),
      );
  };
}
