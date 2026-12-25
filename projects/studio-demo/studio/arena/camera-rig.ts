// Studio v2 G7: the state of the fight's third-person camera, out of src/main.ts unchanged. Ten springs the rig rides
// on, the shake (two screen-space recoils, a lens recoil and `trauma`), the angles the player turns and the clock the
// shake's jitter runs on. view() (fightView() below, G8) reads and writes them once a frame; the fight and the Studio's
// host reach them through this one object, so none of them holds a copy.
import * as T from "three";
import { Spring, Recoil } from "../../../../packages/animation/motion";
import { drawnSize } from "../../../../packages/core/view-size";
import { FLOOR, type FightState } from "../../runtime/combat/fightstate";

/** The live third-person view: where the camera is, what it looks at, its lens. */
export type View = { eye: T.Vector3; look: T.Vector3; fov: number };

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
 * and springs into the camera (lock-on framing, pull-back for area moves), adds the shake and sets the lens.
 * `chrome(dt)` is the HUD's part of the frame (fight/../hud/hud.ts), called at the point it had inside view().
 */
export function fightView(rig: ReturnType<typeof cameraRig>, c: {
  camera: T.PerspectiveCamera;
  S: FightState;
  Mv: { follow: number; speed: number };
  pos: T.Vector3;
  target: T.Vector3;
  forward: T.Vector3;
  right: T.Vector3;
  focus: T.Vector3;
  eye: T.Vector3;
  gameView: View;
  distance(): number;
  studioHold(dt: number): void;
  /** Studio v2 A5: the shake's gain, 0 to 1: the two screen-space recoils, the trauma jitter and the lens recoil. */
  shake?(): number;
  chrome(dt: number): void;
}) {
  const { camera, S, Mv, pos, target, forward, right, focus, eye, gameView, distance, studioHold, chrome } = c;
  const gain = c.shake ?? (() => 1);
  const { azimuth, elevation, boom, zoom, followX, followZ, shoulder, frame, pull, kickX, kickY, fovKick } = rig;
  let arm = 4.25;
  // Portrait frames (9:16 capture) open the lens so the pair still fits across.
  const tall = () => camera.aspect < 1;
  // dt is real time (the rig's springs).
  return function view(dt: number) {
    // The shape of the picture this frame is drawn in: the renderer tells the camera only as it draws, a frame too late for the lens.
    const { width, height } = drawnSize();
    camera.aspect = width / height;
    Mv.follow -= dt;
    rig.clock += dt;
    if (S.locked || Mv.follow > 0) {
      // In portrait the camera sits more behind her, a little higher: the
      // construct stands above her in the frame instead of beside her.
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
    // spacing so she holds the left third and the target the right third.
    const bias = lockW * 0.34 * smooth(d, 1.2, 3.5),
      spread = lockW * clamp(d - 2.6, 0, 6) * 0.42;
    // Pull back for area attacks so the whole wave reads. (The old fighter's ultimate and flight height pulled it too; the
    // stand-in fighter has neither, 2026-12-21.)
    const pb = pull.to((S.echoTime > 0 ? 1.3 : 0) + S.aoe * 1.8, 4.5, dt);
    arm = boom.to(4.25 + Mv.speed * 0.095 + (S.locked ? 0.65 : 0) + spread + pb, 13, dt);
    focus
      .set(
        followX.to(pos.x + (target.x - pos.x) * bias, 37, dt),
        1.32 + pb * 0.08,
        followZ.to(pos.z + (target.z - pos.z) * bias, 37, dt),
      )
      .addScaledVector(right, shoulder.to(S.locked ? 0.55 : 1.01, 14, dt));
    eye.copy(focus).addScaledVector(forward, -arm * cos(el));
    eye.y += arm * sin(el) + pb * 0.45;
    eye.y = Math.max(eye.y, FLOOR);
    gameView.fov = 52 + pb * 2.5;
    studioHold(dt); // studio-4, -5, -6, -2
    chrome(dt);
    camera.position.copy(eye);
    camera.lookAt(focus);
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
    camera.fov = zoom.to(gameView.fov + lens, 36, dt);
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
