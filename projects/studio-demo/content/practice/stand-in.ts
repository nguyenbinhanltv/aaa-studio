// The stand-in fighter: a PLACEHOLDER until a new fighter is built (user decision 2026-12-21, when Qingxiao and her two
// swords left the Studio demo). The fight layer (the Phòng tập, the HUD, the construct, the camera rig, ?qa) stays, and
// this stands where the fighter stood: a plain grey mannequin, about 1.7 m, in the hero group. WASD walks it, Shift runs;
// it eases its speed and turns to face where it goes. The construct can hit it (a short flinch). It has no attacks,
// skills, clips or gauges: every press but the run key is refused.
// Studio upgrade U4.6: it is a PracticeFighter (packages/project-api/practice.ts) like every fighter, so the fight, the
// HUD, the Studio's host and __qa read it through that contract alone. Its numbers and words are stand-in.data.ts.
import * as T from "three";
import { notice } from "../../runtime/hud/dom";
import type { Action, FightState } from "../../runtime/combat/fightstate";
import type { FighterInput, PracticeFighter, PressResult } from "../../../../packages/project-api/practice";
import { STAND_IN } from "./stand-in.data";

const WALK = STAND_IN.speeds!.walk;
const RUN = STAND_IN.speeds!.run;
const FLINCH = STAND_IN.flinch;
const turnAngle = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** The stand-in: the contract's fighter, and the frame's own two calls on the mannequin (show it, its anchors). */
export interface StandIn extends PracticeFighter<Action, FightState> {
  /** Hidden while another fighter stands in the hero group instead (fight/frame.ts reset()). */
  show(on: boolean): void;
}

export function standIn(hero: T.Group): StandIn {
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

  const travel = new T.Vector3(0, 0, -1);
  /** "Idle", "Walk", "Run" or "Hurt": what the Studio shows as the clip playing. */
  let clip = "Idle",
    speed = 0,
    flinch = 0;

  /** On the ground, standing still, no flinch left. */
  function reset() {
    speed = flinch = 0;
    clip = "Idle";
    body.rotation.set(0, 0, 0);
  }
  function hurt() {
    flinch = FLINCH;
    clip = "Hurt";
  }
  /** Every press but the run key (Shift) says so once per press: there is no move to make. */
  function press(k: Action): PressResult {
    if (k !== "Shift") notice(STAND_IN.refused);
    return "no";
  }
  function tick(dt: number, { move, sprint }: FighterInput) {
    flinch = Math.max(0, flinch - dt);
    const moving = move.lengthSq() > 0.001 && !flinch;
    if (moving) travel.copy(move).setY(0).normalize();
    speed += ((moving ? (sprint ? RUN : WALK) : 0) - speed) * (1 - Math.exp(-8 * dt));
    if (speed < 0.01 && !moving) speed = 0;
    pos.addScaledVector(travel, speed * dt);
    if (speed > 0.05) hero.rotation.y += turnAngle(hero.rotation.y, Math.atan2(travel.x, travel.z)) * (1 - Math.exp(-12 * dt));
    clip = flinch ? "Hurt" : speed < 0.05 ? "Idle" : speed > (WALK + RUN) / 2 ? "Run" : "Walk";
    // The flinch: a lean back that comes and goes.
    body.rotation.x = flinch ? -0.22 * Math.sin(Math.PI * (1 - flinch / FLINCH)) : 0;
  }

  return {
    id: STAND_IN.id,
    name: STAND_IN.name,
    data: STAND_IN,
    reset,
    hurt,
    press,
    tick,
    /** It borrows no character: nothing to give back. */
    release() {},
    tip,
    base: hilt,
    head,
    get speed() {
      return speed;
    },
    /** No move, no cut line in the HUD. */
    label: "",
    damage: 0,
    total: 0,
    /** No clips, so no clock: its state's name. */
    now: () => ({ name: clip }),
    show(on: boolean) {
      body.visible = on;
    },
  };
}
