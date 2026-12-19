// Studio v2 G7: the state of the fight's third-person camera, out of src/main.ts unchanged. Ten springs the rig rides
// on, the shake (two screen-space recoils, a lens recoil and `trauma`), the angles the player turns and the clock the
// shake's jitter runs on. view() (src/main.ts until G8) reads and writes them once a frame; the fight, the boss
// sequences and the Studio's host reach them through this one object, so none of them holds a copy.
import { Spring, Recoil } from "../motion";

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
