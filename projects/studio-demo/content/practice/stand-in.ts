// The stand-in fighter: a PLACEHOLDER until a new fighter is built (user decision 2026-12-21, when Qingxiao and her two
// swords left the Studio demo). The fight layer (the Phòng tập, the HUD, the construct, the camera rig, ?qa) stays, and
// this stands where the fighter stood: a plain grey mannequin, about 1.7 m, in the hero group. WASD walks it (1.6 m/s),
// Shift runs (4.5 m/s); it eases its speed and turns to face where it goes. The construct can hit it (a short flinch).
// It has no attacks, skills, clips or gauges: every press is refused, the entrance and clip previews do nothing.
// It keeps the members the fight, the Studio's host and the test hook read from the fighter (`party` in fight/frame.ts).
import * as T from "three";
import { notice } from "../../../../packages/core/dom";
import type { Action, Key, Result } from "../../../../packages/runtime/fightstate";

const WALK = 1.6;
const RUN = 4.5;
/** Seconds of the flinch a hit gives. */
const FLINCH = 0.32;
const turnAngle = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const blank = (): Record<Key, number> => ({ Shift: 0, E: 0, Q: 0, F: 0, R: 0 });
const REFUSED = "Chưa có đấu thủ: đấu thủ tạm không có chiêu";

/** What the stand-in is doing, in the fields the fight and its readers look at. It has no gauges: they stay 0. */
export interface StandInState {
  /** "Idle", "Walk", "Run" or "Hurt": what the Studio shows as the clip playing. */
  clip: string;
  /** The move playing (none: it has no moves). */
  move: string;
  /** Height above the ground (it never leaves it). */
  alt: number;
  energy: number;
  heart: number;
  cadence: number;
  trans: boolean;
  qi: number;
  flight: boolean;
}

/** An action with a clock of its own: the stand-in never has one. */
export interface StandInAction {
  clip: string;
  t: number;
  duration: number;
}

export function standIn(hero: T.Group) {
  const pos = hero.position;
  const grey = new T.MeshStandardMaterial({ color: 0x8a8d93, roughness: 0.78, metalness: 0 });
  // Everything that leans in a flinch, the hand anchors with it.
  const body = new T.Group();
  body.name = "stand_in";
  const trunk = new T.Mesh(new T.CapsuleGeometry(0.17, 1.0, 6, 16), grey);
  trunk.position.y = 0.67;
  const skull = new T.Mesh(new T.SphereGeometry(0.13, 20, 14), grey);
  skull.position.y = 1.56;
  for (const m of [trunk, skull]) m.castShadow = m.receiveShadow = true;
  // The anchors the fight reads: the head (the close-up light, the Studio's portrait), and the right hand's hilt and tip
  // (the weapon trail, the impact kit). It faces +z, so its right hand is at -x.
  const head = new T.Object3D();
  head.position.y = 1.56;
  const hilt = new T.Object3D();
  hilt.position.set(-0.25, 0.86, 0.04);
  const tip = new T.Object3D();
  tip.position.set(-0.25, 0.86, 0.34);
  body.add(trunk, skull, head, hilt, tip);
  hero.add(body);

  const cd = blank();
  const initial = (): StandInState => ({ clip: "Idle", move: "", alt: 0, energy: 0, heart: 0, cadence: 0, trans: false, qi: 0, flight: false });
  const s = initial();
  const travel = new T.Vector3(0, 0, -1);
  let speed = 0,
    flinch = 0;

  function reset() {
    Object.assign(s, initial());
    Object.assign(cd, blank());
    settle();
  }
  /** On the ground, standing still, no flinch left. */
  function settle() {
    speed = flinch = 0;
    s.clip = "Idle";
    body.rotation.set(0, 0, 0);
  }
  function hurt(_heavy = false) {
    flinch = FLINCH;
    s.clip = "Hurt";
  }
  /** Every press but the run key (Shift) says so once per press: there is no move to make. */
  function input(k: Action | "Space"): Result {
    if (k !== "Shift") notice(REFUSED);
    return "no";
  }
  function tick(dt: number, _real: number, move: T.Vector3, _busy: boolean, sprint = false) {
    flinch = Math.max(0, flinch - dt);
    const moving = move.lengthSq() > 0.001 && !flinch;
    if (moving) travel.copy(move).setY(0).normalize();
    speed += ((moving ? (sprint ? RUN : WALK) : 0) - speed) * (1 - Math.exp(-8 * dt));
    if (speed < 0.01 && !moving) speed = 0;
    pos.addScaledVector(travel, speed * dt);
    if (speed > 0.05) hero.rotation.y += turnAngle(hero.rotation.y, Math.atan2(travel.x, travel.z)) * (1 - Math.exp(-12 * dt));
    s.clip = flinch ? "Hurt" : speed < 0.05 ? "Idle" : speed > (WALK + RUN) / 2 ? "Run" : "Walk";
  }
  /** The flinch: a lean back that comes and goes. */
  function visual(_dt: number) {
    body.rotation.x = flinch ? -0.22 * Math.sin(Math.PI * (1 - flinch / FLINCH)) : 0;
  }
  const no = () => false;
  const nothing = () => {};

  return {
    s,
    cd,
    /** The anchors on the mannequin. */
    rig: { head, hilt, tip },
    reset,
    settle,
    hurt,
    input,
    tick,
    visual,
    /** No entrance, no full gauges, no clips to preview. */
    entrance: no,
    ready: no,
    previewClip: (_clip: string) => false,
    /** No flight, no victory, no parry or reward: each does nothing. */
    launch: nothing,
    takeoff: nothing,
    parry: nothing,
    victory: nothing,
    land: nothing,
    reward: nothing,
    snap: nothing,
    lens: (_reduced?: boolean) => {},
    /** The mannequin is always shown: nothing to warm. */
    warm: (_on: boolean) => {},
    /** Hidden while Tạ Hồi Yến fights in the hero group instead (fight/frame.ts reset()). */
    show(on: boolean) {
      body.visible = on;
    },
    auditPose: () => ({}),
    /** No clips. */
    meta: {} as Record<string, never>,
    action: null as StandInAction | null,
    smearing: false,
    dash: 0,
    get speed() {
      return speed;
    },
    ultimate: false,
    timeFreeze: false,
    acting: false,
    multiplier: 1,
    ascendant: false,
  };
}

export type StandIn = ReturnType<typeof standIn>;
