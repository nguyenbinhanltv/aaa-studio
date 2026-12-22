// Studio v2 G7: the Studio's hold on the fight, out of src/main.ts unchanged (plan D3 had gathered it there).
// Everything apps/studio/ sets through StudioHost (fight/studio-host.ts) lives in the one object `studioCtl`, and the
// fight's frame reads it only through the three hooks made beside it: studioBefore(raw), studioHold(dt) and
// studioHide(). The "studio-N" tags name the feature each field or hook serves.
import * as T from "three";
import type { Action, FightState } from "../../../runtime/combat/fightstate";
import type { PracticeFighter } from "../../../../../packages/project-api/practice";
import { TACET } from "../../../content/practice/tacet.data";

const V = T.Vector3;

export function studioControl(ctx: {
  /** The fight's shared state. */
  S: FightState;
  /** The fighter on stage until the Studio puts another on: the project's stand-in. */
  standIn: PracticeFighter<Action, FightState>;
  /** The active fighter's ground position. */
  pos: T.Vector3;
  /** The boss's group. */
  enemy: T.Object3D;
  /** The live third-person rig: where the fight's camera stands, what it looks at, its lens. */
  eye: T.Vector3;
  focus: T.Vector3;
  gameView: { fov: number };
  /** The rig's lens spring (Studio v2 L7): a cut of the studio camera sets it at once. */
  lens: { reset(fov: number): void };
}) {
  const { S, pos, enemy, eye, focus, gameView, lens } = ctx;
  const studioCtl = {
    /** The fighter on stage (packages/project-api/practice.ts): the stand-in, or the one the Phòng tập put on. */
    fighter: ctx.standIn,
    /** studio-2: the studio shell drives the camera, once a frame after the game's. It returns true on a cut. */
    view: null as ((dt: number, eye: T.Vector3, look: T.Vector3, view: { fov: number }) => boolean | void) | null,
    /** studio-2: the boss is hidden. */
    solo: false,
    /** studio-9: once a frame, before the game moves: may shorten the frame's time. */
    each: null as ((raw: number) => number) | null,
    /** studio-4: hold the fighter where a clip started (no root motion), at `anchor`. */
    still: false,
    anchor: new V(),
    /** studio-5: the construct stands in as a target that never falls. */
    dummy: false,
    /** studio-6: boss mode. The fighter stands back at `spot`; the attack clock waits. `home`: where the boss stood before it was a target. */
    boss: false,
    spot: new V(),
    home: new V(),
    /** The last frame's wall time, for the studio camera while the game's clock is held. */
    dt: 0,
    /** studio-9: a run ahead that is neither drawn nor heard. */
    unseen: false,
    /** Studio v2 A5: hit-stop. Off, a hit never freezes the fight (fight/runtime.ts tick()). */
    stop: true,
    /** Studio v2 A5 (A4 reuses it): the camera shake's gain, 0 to 1, on the recoils and the trauma (projects/studio-demo/studio/arena/camera-rig.ts). */
    shake: 1,
  };
  /** studio-9: before the game moves; returns the time to move by. */
  const studioBefore = (raw: number) => (studioCtl.each ? studioCtl.each(raw) : raw);
  /** studio-4, -5, -6, -2: after the fight's own camera and moves: hold the fighter, keep the target up, boss mode, then the studio camera. */
  function studioHold(dt: number) {
    const c = studioCtl;
    if (c.still) pos.set(c.anchor.x, pos.y, c.anchor.z);
    if (c.dummy && S.life < TACET.life / 2) S.life = TACET.life;
    if (c.boss) {
      if (S.attackTime < TACET.strike.windup) S.attackTime = 0;
      S.life = Math.max(S.life, TACET.life / 2);
      S.invincible = Math.max(S.invincible, 0.5);
      pos.set(c.spot.x, pos.y, c.spot.z);
    }
    // Studio v2 L7: on a cut the lens goes straight to the studio's. The spring after this runs on the game's clock,
    // so a page opened on a held frame (a link with `t`) would keep the fight's 52 degrees for good.
    if (c.view && c.view(dt || c.dt, eye, focus, gameView)) lens.reset(gameView.fov);
  }
  /** studio-2: the boss hidden, after the fight decides whether it shows. */
  const studioHide = () => {
    if (studioCtl.solo) enemy.visible = false;
  };
  return { studioCtl, studioBefore, studioHold, studioHide };
}
