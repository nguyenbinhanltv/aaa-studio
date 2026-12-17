# Directing contact, recoil and chained hits

Use for weak impact, ambiguous parries, fragments that float away from the hit, or a chain reaction that buries the initial target. Begin where [the traveling stroke](strike-flow.md) ends. Write the outcome, receiving surface, first focal point and next actionable threat. If confirmation is absent, keep only cues justified by motion.

## Evidence and limits

- [Kuro's combat overview](https://wutheringwaves.kurogames.com/en/main/news/detail/393) distinguishes an evasion that opens a counter opportunity from a successful parry interrupting an attack. [WuWa 2.0 notes](https://wutheringwaves.kurogames.com/en/main/news/detail/1912) separately describe accumulated injury visuals with their own reset conditions. Distinguish opportunity, resolved contact and lasting status. A VFX request alone grants no authority to create status or change interrupts.
- [Genshin 3.2](https://genshin.hoyoverse.com/en/news/detail/25356) describes reactions or Dendro Core damage on marked opponents triggering a skill response across linked opponents. [Genshin 3.8](https://genshin.hoyoverse.com/m/en/news/detail/112174) reports reducing performance load for core appearance and bursting. These are behavior and optimization notes. They disclose neither the rendering method nor a particle budget.
- [Christian Wohlwend's analysis of God of War](https://blog.playstation.com/2022/10/04/game-developers-explain-what-makes-god-of-war-2018s-combat-tick/) connects held reaction poses to resistance. [A fighting animation breakdown](https://80.lv/articles/animating-guilty-gear-inspired-fighting-game-combo-in-maya) describes retiming composited accents around hit stops. Treat that offline method as a timing study. In a game the host owns the clocks.
- [Guillermo Rossell](https://80.lv/articles/trail-impact-vfx-production) starts from the receiving surface and contrasts moving energy with material debris. [Riot's registration analysis](https://playvalorant.com/en-us/news/dev/the-state-of-hit-registration/) shows how a historical world-space mark can appear over a different body region after movement. Check what a mark claims before choosing its anchor.

The following is an original design and test procedure. All numbers are proposed inputs.

## Draw the collision in three poses

1. **Compression.** Temporarily remove the incoming glow in a comparison take. At the confirmed point draw a short, flattened dark wedge and a smaller pale seam across it. Aim the seam along the surface. Leave one end open toward the weapon path. At thumbnail size the eye should land on the intersection. If the wedge looks like a damage decal, end it with the compression pose.
2. **Release.** Split the seam into unequal tapered pieces. Send one long shape along the projected scrape and two shorter ones outward. Scale length faster than width. Leave an empty sector around the next telegraph. For a point strike avoid a continuous circular rim that suggests area damage.
3. **Residue.** Change the motion law. Shorten the streaks into flecks, allow one heavier fragment to fall, and erase the bright center. If removing all residue improves the next read, keep it removed. On a magical barrier, chips can retract along the surface instead. Preserve the same incoming swing when comparing materials.

Paint each pose as a black silhouette first. Then give the seam the highest local contrast, the fragments a middle value and the residue the background value range. Test over bright and dark scenery. Check the combination with bloom disabled. A dark backing needs an alpha-composited shape or equivalent background attenuation. Adding black in an additive pass cannot darken the scene.

| Host outcome | Distinct drawing | Suppress |
| --- | --- | --- |
| Evade or miss | The wake passes through empty space. An authorized evade cue belongs to the evader. | Contact seam, target shards and damage signal |
| Guard | Flatten against the barrier and slide sideways | Penetrating streak through the body |
| Parry | Two opposed strokes meet and separate toward the interrupted weapon | Counter damage before its own event |
| Direct hit | Short asymmetric seam and outward release at the receiver | Automatic ring or floor cracks on an airborne hit |
| Linked damage | Small repeat of the seam on each confirmed receiver | Repeating the full initial burst at every endpoint |

If guard and damage coexist, show the barrier response at its own surface and a subordinate confirmed damage mark on the receiver. Do not infer mutually exclusive outcomes from effect names.

## Orient a Three.js effect at contact

Use [Three.js Vector3](https://threejs.org/docs/pages/Vector3.html) and [Matrix4.makeBasis](https://threejs.org/docs/pages/Matrix4.html#makeBasis) with a world-space point P, a unit outward receiver normal N and relative weapon velocity V pointing in the direction of travel. Match their timestamps. Transform local normals with a normal matrix under nonuniform scale. For a rigid local plane with +Z facing out, use the following basis. The fallback axis supplies orientation only.

~~~js
function impactBasis(THREE, normal, velocity) {
  if (normal.lengthSq() < 1e-12) return null
  const n = normal.clone().normalize()
  const t = velocity.clone().addScaledVector(n, -velocity.dot(n))
  const hasScrape = t.lengthSq() > 1e-6 * velocity.lengthSq()
  if (!hasScrape) {
    const axis = Math.abs(n.y) < 0.9
      ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)
    t.copy(axis).addScaledVector(n, -axis.dot(n))
  }
  t.normalize()
  const b = new THREE.Vector3().crossVectors(n, t)
  return { rotation: new THREE.Matrix4().makeBasis(t, b, n), hasScrape }
}
~~~

Compute once per contact. Treat the returned matrix as a world rotation. Convert to parent space if needed. With a head-on strike, use a compact split with no implied sideways travel. With no valid normal, use a small neutral mark and omit directional surface debris. Never manufacture a normal from camera forward for a persistent decal.

- A chip in scenery stays at P. Emitted fragments inherit initial direction and detach. A shield crease follows the shield's local frame.
- A mark identifying a moving receiver needs an authoritative attachment. An inverse root transform alone cannot follow skin deformation. If confirmation is late and no historical attachment is available, prefer a general receiver cue over a precise body-part claim. Skip an invalid receiver. Never move the effect to the next selected target.
- In a grazing camera view the plane can disappear. Compare a short crossing sliver facing the camera against the surface-only version. Keep its origin at P and reject it if visible through foreground cover.

## Timing exercise — Kiln bell

An original ceramic hammer seals a glowing fissure on a shield. A successful break can trigger a linked response. Compare the same attack with no freeze and with an existing host hold.

| Layer | Clock and test envelope | Failure to check |
| --- | --- | --- |
| Compression seam | On confirmed contact, appear fully drawn. Hold through the host pose hold, then fade over 45 ms of action time. | Fades away before the pose releases |
| Pigment inside seam | Optional single 30 ms settling motion on presentation time, clamped at its end | Repeated flashing while the pose is frozen |
| Released chips | Begin at the actual release marker. Shorten to flecks over 110 ms of action time. With no hold, start at contact. | Detached burst precedes the collision |
| Linked response | Mark every confirmed target at its own event. Dim decorative wash before losing target marks. | Sequential drawing invents staggered damage |

Respect game pause on both clocks. Never add a hit stop, change damage time or delay another target's confirmation for composition. If the host provides no release marker or hold state, use the no-hold path. On interruption discard pending decoration, retain only confirmed cues for their bounded lifetime and release pooled references. On a frame skip, process crossed events once and sample the current age. Avoid replaying expired bursts in a stack.

**Worked comparison.** At 60 ms after contact with a host hold of 50 ms, the seam has aged 10 ms in action time. A linear 45 ms fade retains about 78 percent. With no hold it has expired. If both takes show identical seam opacity here, inspect the selected clock before increasing brightness. This calculation describes opacity before blending.

## Review a crowded exchange

Give the primary contact one dominant wedge. Repeat only the small seam on directly confirmed linked endpoints. If links are simultaneous, draw them simultaneously. A decorative connecting stroke must never suggest a projectile delivering delayed damage. Deduplicate by the host's event identity and receiver, keeping distinct ticks on the same target. Aggregate overlapping cosmetic dust per cluster only. Preserve unrelated enemy warnings.

Compare the same input at 30, 60 and 120 Hz plus one skipped frame. Test a head-on hit, oblique scrape, guard, interrupted parry, moving receiver, simultaneous targets and distinct repeat hits. Review at speed before scrubbing. Ask which target was hit first, which action was interrupted and which threat is still active. If simultaneous, accept no unique first target. Remove all optional wash and chips and repeat. Record the first wrong answer, the layer that changed it and any untested condition. A timing calculation cannot verify perceived force.
