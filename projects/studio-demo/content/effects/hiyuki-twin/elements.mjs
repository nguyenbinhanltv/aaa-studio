// The same sword trails, hit targets and camera keys as the standalone takes.
// Their coordinates are relative to the actor's stage, including for chapter seeks.
import * as T from 'three'
import { create as storm } from '../hiyuki-lightning/lightning.mjs'
import { create as surf } from '../hiyuki-water/water.mjs'
import { practiceTargets as dummy } from '../hiyuki-lightning/stage.mjs'
import { practiceTargets as suits } from '../hiyuki-water/stage.mjs'
import { moves as lightningPath } from '../hiyuki-lightning/camera.mjs'
import { moves as waterPath } from '../hiyuki-water/camera.mjs'
import { sample } from '../hiyuki-lightning/score.mjs'

function create(trace, make, targets) {
  // Build the pools only when this skill is first selected.
  const root = new T.Group()
  let vfx, update
  return {
    root,
    seek(f, enabled) {
      if (!vfx) {
        vfx = make(trace)
        root.add(vfx.root)
        update = targets(root)
      }
      update(f, false)
      vfx.seek(f, { cancelAt: enabled ? Infinity : 0 })
    },
  }
}
export const water = trace => create(trace, surf, suits)
export const lightning = trace => create(trace, storm, dummy)

// Convert the take's vertical field of view to Studio's 32 degree framing.
const rad = Math.PI / 180
export function pathFor(make, root) {
  if (make !== lightning && make !== water) return
  const point = new T.Vector3()
  return f => {
    let distance, angle, pitch, fov
    if (make === water) {
      const [x,y,z,yaw,elevation,r] = sample(waterPath, f)
      point.set(x,y,z)
      distance = r
      angle = yaw
      pitch = elevation
      fov = 34
    } else {
      const [x,y,z,focus,aim] = sample(lightningPath, f)
      const rising = T.MathUtils.smoothstep(f,125,137)*(1-T.MathUtils.smoothstep(f,155,166))
      point.set(0,aim+.115*rising,focus)
      distance = Math.hypot(x, y-point.y, z-focus)
      angle = Math.atan2(x,z-focus)
      pitch = Math.asin((y-point.y)/distance)
      fov = 35.6
    }
    root.localToWorld(point)
    return { point, angle, tilt: pitch-.06, distance32: distance*Math.tan(rad*fov/2)/Math.tan(rad*16) }
  }
}
