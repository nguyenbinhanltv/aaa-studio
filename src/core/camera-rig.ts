// Studio v2 G7: the state of the fight's third-person camera, out of src/main.ts unchanged. Ten springs the rig rides
// on, the shake (two screen-space recoils, a lens recoil and `trauma`), the angles the player turns and the clock the
// shake's jitter runs on. view() (fightView() below, G8) reads and writes them once a frame; the fight, the boss
// sequences and the Studio's host reach them through this one object, so none of them holds a copy.
import * as T from "three";
import { Spring, Recoil } from "../motion";
import type { View, cutsceneDirector } from "../cutscene";
import { FLOOR, type FightState } from "../fightstate";
import { contactPhase } from "../rin04/motion";
import type { team } from "../team";

const { sin, cos, PI } = Math;
const clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep;
const turn = (a: number, b: number) => Math.atan2(sin(b - a), cos(b - a));

export function cameraRig() {
  const rig = {
    azimuth: new Spring(0.435),
    elevation: new Spring(0.102),
    boom: new Spring(4.25),
    zoom: new Spring(52),
    followX: new Spring(),
    followZ: new Spring(3.4),
    shoulder: new Spring(1.01),
    frame: new Spring(0),
    pull: new Spring(0),
    punch: new Spring(0),
    // Camera trauma: kickX/kickY are a directional spring (screen space), trauma adds jitter.
    kickX: new Recoil(820, 21),
    kickY: new Recoil(820, 21),
    fovKick: new Recoil(300, 17),
    trauma: 0,
    yaw: 0.435,
    pitch: 0.102,
    /** Seconds of real (frame) time since start: camera shake runs on it. */
    clock: 0,
    /** Add camera trauma. (sx, sy) is the screen-space push direction; weight 0..1. */
    jolt(weight: number, sx = 0, sy = -1) {
      rig.trauma = Math.min(1, rig.trauma + weight * 0.75);
      const l = Math.hypot(sx, sy) || 1;
      rig.kickX.kick((sx / l) * weight * 5);
      rig.kickY.kick((sy / l) * weight * 5);
      rig.fovKick.kick(weight * 160);
    },
    /** As a fight starts: every spring and recoil still, no shake, the opening angles. `clock` runs on: only the
     *  Studio's settle() sets it back, so a replay shakes at the same phase each run. */
    rest() {
      rig.azimuth.reset(0.435);
      rig.elevation.reset(0.102);
      rig.boom.reset(4.25);
      rig.zoom.reset(52);
      rig.followX.reset(0);
      rig.followZ.reset(3.4);
      rig.shoulder.reset(1.01);
      rig.frame.reset(0);
      rig.pull.reset(0);
      rig.punch.reset(0);
      rig.kickX.reset();
      rig.kickY.reset();
      rig.fovKick.reset();
      rig.trauma = 0;
      rig.yaw = 0.435;
      rig.pitch = 0.102;
    },
  };
  return rig;
}

/**
 * Studio v2 G8: view(), out of src/main.ts with its statements in their order: once a frame it turns the rig's angles
 * and springs into the camera (lock-on framing, pull-back for area moves, the lens punch), hands over to a cutscene
 * while one plays, adds the shake and sets the lens. `chrome(dt)` is the HUD's part of the frame (the letterbox and
 * the cinematic HUD, fight/../hud/hud.ts), called at the point it had inside view().
 */
export function fightView(rig: ReturnType<typeof cameraRig>, c: {
  camera: T.PerspectiveCamera;
  enemy: T.Object3D;
  S: FightState;
  Mv: { follow: number; speed: number };
  pos: T.Vector3;
  target: T.Vector3;
  forward: T.Vector3;
  right: T.Vector3;
  chestAt: T.Vector3;
  focus: T.Vector3;
  eye: T.Vector3;
  gameView: View;
  party: ReturnType<typeof team>;
  boss: { readonly won: boolean };
  director: ReturnType<typeof cutsceneDirector>;
  distance(): number;
  studioHold(dt: number): void;
  /** Studio v2 A5: the shake's gain, 0 to 1: the two screen-space recoils, the trauma jitter and the lens recoil. */
  shake?(): number;
  chrome(dt: number): void;
}) {
  const { camera, enemy, S, Mv, pos, target, forward, right, chestAt, focus, eye, gameView, party, boss, director, distance, studioHold, chrome } = c;
  const gain = c.shake ?? (() => 1);
  const { azimuth, elevation, boom, zoom, followX, followZ, shoulder, frame, pull, punch, kickX, kickY, fovKick } = rig;
  const squad = party.s,
    cut = director.out;
  let arm = 4.25;
  // Portrait frames (9:16 capture) open the lens so the pair still fits across.
  const tall = () => camera.aspect < 1;
  // dt is real time (the rig's springs); heroDt drives hero-clock cutscenes.
  return function view(dt: number, p: number, heroDt: number) {
    Mv.follow -= dt;
    rig.clock += dt;
    // Under the victory card the camera drifts slowly round her.
    if (boss.won) rig.yaw += dt * 0.09;
    if (S.locked || Mv.follow > 0) {
      // In portrait the camera sits more behind her, a little higher: the
      // construct stands above Rin in the frame instead of beside her.
      const angle =
        Math.atan2(pos.x - target.x, pos.z - target.z) +
        (tall() ? 0.16 : 0.34) +
        (tall() ? 0.3 : 0.53) * (1 - smooth(distance(), 1.2, 4.8));
      rig.yaw += turn(rig.yaw, angle);
      if (S.locked) rig.pitch = tall() ? 0.33 : 0.25;
    }
    const az = azimuth.to(rig.yaw, S.locked ? 15 : Mv.follow > 0 ? 9 : 39, dt),
      el = elevation.to(rig.pitch, S.locked ? 12 : 39, dt);
    forward.set(-sin(az), 0, -cos(az));
    right.set(cos(az), 0, -sin(az));
    const d = distance(),
      lockW = frame.to(S.locked ? 1 : 0, 7, dt);
    // Lock-on framing: slide the focus toward the construct and widen the arm with
    // spacing so Rin holds the left third and the target the right third.
    const bias = lockW * 0.34 * smooth(d, 1.2, 3.5),
      spread = lockW * clamp(d - 2.6, 0, 6) * 0.42;
    // Pull back for area attacks so the whole wave reads.
    const pb = pull.to(
      (S.echoTime > 0 ? 1.3 : 0) +
        (S.state === "Skill_Forte" ? 1.6 : party.ultimate?1.5:squad.alt*.39) +
        S.aoe * 1.8,
      4.5,
      dt,
    );
    // Forward FOV punch while the Resonance Skill / counter lunge closes distance.
    const contact=contactPhase(S.state)
    const dash = (S.state==="Skill_Resonance" || S.state==="Dodge_Counter")
      ? smooth(p,contact*.23,contact*.7)*(1-smooth(p,contact,contact+.18)) : 0;
    const fp = punch.to(dash, 30, dt);
    arm = boom.to(
      (4.25 + Mv.speed * 0.095 + (S.locked ? 0.65 : 0) + spread) +
        pb -
        fp * 0.45,
      13,
      dt,
    );
    focus
      .set(
        followX.to(pos.x + (target.x - pos.x) * bias, 37, dt),
        (squad.active === 0 ? chestAt.y + .06 : 1.32) + pb * 0.08 + squad.alt*.61,
        followZ.to(pos.z + (target.z - pos.z) * bias, 37, dt),
      )
      .addScaledVector(right, shoulder.to(S.locked ? 0.55 : 1.01, 14, dt));
    eye.copy(focus).addScaledVector(forward, -arm * cos(el));
    eye.y += arm * sin(el) + pb * 0.45;
    eye.y = Math.max(eye.y, FLOOR);
    gameView.fov = 52 + fp * 9 + pb * 2.5 + 4 * party.dash; // cam-dash: lens kick on Xiao's dashes (VFX item 25)
    studioHold(dt); // studio-4, -5, -6, -2
    if (cut.active) director.update(heroDt, dt, gameView);
    chrome(dt);
    if (cut.active) {
      camera.position.copy(cut.eye);
      camera.quaternion.copy(cut.quat);
      rig.trauma = Math.max(rig.trauma, cut.shake);
      if (cut.solo) enemy.visible = false;
    } else {
      camera.position.copy(eye);
      camera.lookAt(focus);
    }
    // Trauma shake in camera space: a directional spring kick (pushes along the hit)
    // plus trauma-squared jitter and roll. Driven by real time, so it plays through hitstop.
    const now = rig.clock,
      k = gain(),
      tr = rig.trauma * rig.trauma * k,
      kx = kickX.x * k,
      lens = fovKick.x * k;
    camera.translateX(
      kx + tr * 0.15 * (sin(now * 47.3) + 0.6 * sin(now * 83.1 + 1.7)),
    );
    camera.translateY(
      kickY.x * k +
        tr * 0.11 * (sin(now * 53.7 + 0.4) + 0.6 * sin(now * 91.3 + 2.9)),
    );
    camera.rotateZ(tr * 0.045 * sin(now * 39.1 + 0.8) - kx * 0.45);
    if (camera.position.y < FLOOR) camera.position.y = FLOOR;
    if (cut.active && cut.weight > 0.001) {
      // Cuts change lens instantly; the gameplay zoom spring picks up from there.
      zoom.reset(cut.fov);
      camera.fov = cut.fov + lens;
    } else
      camera.fov = zoom.to(
        gameView.fov + lens,
        36,
        dt,
      );
    // The lenses are authored for a wide frame. A portrait one keeps the
    // horizontal field a 4:5 frame would have and gains the rest in height.
    if (tall())
      camera.fov =
        (360 / PI) *
        Math.atan(
          Math.tan((camera.fov * PI) / 360) *
            Math.min(1.5, 0.84 / camera.aspect),
        );
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
}
