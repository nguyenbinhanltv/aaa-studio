# Matching footage and transferring motion into 3D

Choose the [requested outcome and model](reconstruction.md) first. A fixed camera study can use screen coordinates. A free-camera effect needs a stable 3D construction. A skill-only request can record either method without modifying a renderer.

## Recover the action

1. Establish the active picture rectangle, pixel aspect ratio, frame index convention and presentation timestamps. Mark edits, replays, slow motion, hidden frames and excluded sections. Count decoded, measured and manually inspected frames separately. For browser inspection, [MDN's video callback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback) exposes mediaTime and presentedFrames. Log counter jumps. Decode sequentially when coverage of every source frame matters.
2. On each shot, track the hand, weapon tip, receiver and a stationary landmark separately. Subtracting the hand's image motion helps isolate the sweep. It cannot undo perspective or camera rotation. Split tracks at cuts and teleports. Label occluded tips unknown. Use the final visible tangent as a short prediction, with a confidence flag.
3. Mark first emission, maximum visible reach, apparent contact, brightest frame, last dangerous-looking contour and disappearance. Keep the host's confirmed hit and active interval separate. A cinematic cut or a bright frame alone supplies neither. Match the onset and release before matching a peak.
4. Fit the longest continuous edge before its interior. Measure thickness across the tangent normal at roughly one quarter, half and three quarters of arc length. Record bright core and soft perimeter separately. A clipped end gives a lower bound. A fork gets separate paths. Keep branch identities consistent across frames using endpoints and direction, since sorting by brightness can swap branches.
5. Reject background candidates with a neighboring quiet frame, a stationary landmark and a second cast if available. A persistent blue ring behind a gold attack may belong to scenery. If it moves independently of the attack, flag ambiguity. Hue alone is weak evidence. Report legitimate motion lost under any HUD mask.

For a procedural-only request, retain editable paths, timing curves, size, orientation and palette roles. Keep footage and derived image layers outside the renderer. Avoid dense per-pixel data disguised as geometry. Verify the standalone effect with the recording absent, and inspect asset requests and shader inputs. Generated noise, depth buffers and host textures depend on the requested scope. A procedural-only effect does not inherently require zero textures.

## Generated targets

When the target was painted over a clean take and joined into a clip per [generated reference](generated-reference.md), the camera, the picture rectangle and the character's scale are on record. Skip camera fitting and use `<take>/camera.json` in the calibration below. The rest still applies: the clip is one view, generated motion can drift between keyframes and a bright frame is not a contact. Track against the poses of the clean take, convert frames with `reference.map` from the [effect spec](effect-spec.md) and label every distance along the view ray as inferred.

## Choose the constraint that supplies depth

| Cue | Construction | Decisive check |
| --- | --- | --- |
| Weapon stroke | Sample approved base and tip sockets after pose evaluation. Emit pairs in world space and age old pairs independently. | Turn the actor during recovery. An old stroke should stay on its historical path unless deliberately attached. |
| Ground warning | Intersect camera rays with confirmed terrain. Use a known plane only on a planar patch. | Orbit and change elevation. Check visible footprint against the host boundary on slopes. |
| Barrier or body response | Store a hit in a reliable local attachment frame. Detach emitted chips at release. | Move the target after contact. Separate the attached mark from free debris. |
| Free projectile or beam | Use the host origin, path and endpoint. Calibrate thickness from the shot only at a known depth. | Move the camera sideways. Check depth ordering at walls and targets. |
| Lens accent | Retain only an explicitly intended screen-space flourish. | Disable it and verify that world position and action remain legible. |

A single image point determines a ray. Many points along that ray project identically. Never infer weapon range or damage radius from screen width alone. If the original camera is unknown, label the chosen field of view and scale as assumptions. Fit several landmarks at different depths before claiming a camera match.

### Minimal planar calibration

Use the active image rectangle in the same units as x and y. Pass pixel centers, adding 0.5 only for integer pixel indices. Update the camera projection after any lens or aspect change and refresh world matrices. Supply a normalized world-plane normal. The tolerance below is an example for numerical stability.

~~~js
function pointOnPlane(T, camera, rect, x, y, plane) {
  const {left, top, width, height} = rect
  if (!(width > 0 && height > 0)) return null
  const u = (x - left) / width
  const v = (y - top) / height
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return null
  const caster = new T.Raycaster()
  caster.setFromCamera(new T.Vector2(2*u - 1, 1 - 2*v), camera)
  if (Math.abs(caster.ray.direction.dot(plane.normal)) < 1e-5) return null
  const p = caster.ray.intersectPlane(plane, new T.Vector3())
  if (!p) return null
  const z = p.clone().project(camera).z
  return z >= -1 && z <= 1 ? p : null
}
~~~

This example assumes the standard WebGL clip range. Use [Raycaster](https://threejs.org/docs/pages/Raycaster.html), [Ray](https://threejs.org/docs/pages/Ray.html) and [Vector3.project](https://threejs.org/docs/pages/Vector3.html) to check the round trip. If a local parent owns a point, use [worldToLocal](https://threejs.org/docs/pages/Object3D.html) on a copy. A round trip through the same camera tests coordinate bookkeeping. It cannot validate the chosen depth. Reserve an independent view or known world distance for that check.

## Diagnose an apparent match

- **Correct center, wrong silhouette.** A filled disc and a ring can share a center. Compare endpoint distances, swept direction, contour width and the empty area inside the ring. Use overlap only for regions with trustworthy boundaries.
- **Correct pose, wrong instant.** Compare signed timing errors for emission, contact and disappearance. At a constant 60 Hz, a peak three frames late is 50 ms late. Never slide the entire take to hide one delayed layer.
- **Good front view, failed side view.** Freeze the simulation and orbit. If the arc floats or stretches, revisit the depth constraint before updating the shader. If only the luminous rim vanishes, check orientation and [color separation](color-bloom.md).
- **Good still, flickering playback.** Check branch swaps, abrupt width changes and camera cuts. Reduce jitter along a continuous track. Reset at discontinuities and avoid averaging across hit onset. A live implementation cannot depend on future observations.
- **Incomplete comparison.** Report attempted, excluded, missing and matched frames. Compare versions on common valid frames and separately report dropouts. Record resolution, median and p90 distances. Normalizing by a known weapon length can help compare scales. Never convert a center-distance reduction into a percentage of visual fidelity.

### Worked decision

Suppose a slash and two simultaneous sparks lie symmetrically around the target. Removing both sparks can leave the centroid unchanged. Keep the dominant arc, track each spark's birth and side, then compare the observed opening angle at release. If a camera orbit reveals the sparks glued to the screen, move their origins to the contact frame and preserve their world velocities. Recheck a miss using the same swing. Retain the travel stroke and suppress contact-only sparks.

For a handoff, provide the reference time range, cue, evidence, uncertain depth, chosen anchor and space, clock, failure case and next independent check. Follow [verification](verification.md) for measured runs. Leave unperformed checks explicitly pending.
