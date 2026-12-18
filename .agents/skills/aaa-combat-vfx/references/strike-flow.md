# Drawing a fast strike through a combo

Use when a swing feels weightless, looks like a glowing tube, reads backwards or hides the next attack. First separate three questions. Where does the blade travel? Which way does the material flow? What remains visible after the threat has ended?

## What the sources establish

- [Kuro Games on WuWa Echoes](https://www.unrealengine.com/developer-interviews/exploring-the-post-apocalyptic-charm-of-asg-open-worlds-in-wuthering-waves) describes spiral absorption, shared material control and Niagara. [Kuro's version 2.0 notes](https://wutheringwaves.kurogames.com/en/main/news/detail/1912) describe Carlotta's crystal motif through breaking and reforming. The latter is thematic copy. Neither source specifies how sword trails are rendered. Transfer the idea that a characteristic transformation can bind several layers together.
- [HoYoverse on Xiao](https://genshin.hoyoverse.com/en/news/detail/8642) separates straight propulsion from a sliding turn and describes manually refining streamers. Consider the weapon, costume and effect as separate moving contours. Ask which one should finish the gesture. A trail that follows every recovery rotation may invent an attack.
- [Koji Tanaka on Bayonetta 2](https://www.platinumgames.com/official-blog/article/6690) describes reducing interference in repeated fights with a short brilliant gesture and subdued residue. This suggests testing a combo before polishing a single still.
- [Oli McDonald, Maya Attack Swipes, pp. 9–14, 23, 28](https://realtimevfx.com/uploads/short-url/8qm4E0B2diapzBckenqBYBUYZDq.pdf#page=9) pairs curves along the weapon sweep, paints edge alpha and moves a mask over a tiling field. [Guillermo Rossell's trail and impact breakdown](https://80.lv/articles/trail-impact-vfx-production) describes separate core and veil trails, animated flow and elongated sparks becoming dots. These are two production approaches. Choose based on motion variability.

Everything below is an original application. The timings and shader are test inputs. No game frame timings or proprietary implementations are inferred.

## Decide what carries the drawing

**Predictable arc.** Author a crescent on two corresponding curves. Mark the beginning, fastest section and exit on both before lofting. Equal vertex counts alone allow a diagonal twist. Check transverse lines across the strip against blade orientation. Give the outer contour one long uninterrupted edge. Cut a deep notch from the inner edge where the arm crosses. Let the wider translucent veil break before the edge. In flat white, the shape should point toward the leading end even with all noise off.

**Changing aim or variable reach.** Sample base and tip together after the pose and world transforms update. Store both in the same persistent space. Connect corresponding pairs. Reject zero travel, split on teleport or a new swing, and check for folded quads during reversals. When a fast turn produces chords, resample the actual pose between keys if available. Subdividing the same straight chord cannot recover a curved path. If only sparse samples exist, shorten the strip or use an approved authored arc.

**Diagnostic.** Draw just the two rails and three crossbars. A stable rail with sliding marks points to UVs. A rail cutting through the wrist points to sampling or anchors. A correct rail disappearing edge-on calls for a small complementary tip accent if the cue is essential. Thickening the full arc risks suggesting extra reach.

## Separate distance, age and reveal

For a dynamic ribbon, store cumulative travel s at birth. A practical increment is half the sum of base and tip travel distances between samples. This survives a rotation about a stationary midpoint. Assign the same s to both vertices of a pair. Keep the origin fixed for that swing when old pairs expire. Store birth time separately. Use the approved animation clock for pose-linked travel and an explicitly chosen clock for free residue.

- Use s / wavelength for repeating pigment. Normalizing by the live ribbon length causes painted features to stretch when old samples expire.
- Use local sample age for decay. Under variable speed, equal distances can have very different ages.
- For a prebuilt arc, reveal up to an authored position along the rail. If half the motion covers a quarter of the length, a linear time wipe will lead the blade. Use pose landmarks or projected travel along the authored curve.
- For a deliberate constant-length wake use head distance minus s. Add a time expiry so it still vanishes when the weapon stops.

### WebGL2 fragment excerpt

For a dynamic strip, vAcross runs from inner 0 to outer 1. The repeatable grayscale field is a data texture with horizontal repeat wrapping. vTravel and uWavelength share units. uFlowCycles is integrated signed motion in texture repeats. Use a positive lifetime and wavelength. Connect alpha to the host's blend convention once.

~~~glsl
float age = clamp((uNow - vBirth) / uLifetime, 0.0, 1.0);
float u = vTravel / uWavelength - uFlowCycles;
float grain = texture(uPigment, vec2(u, vAcross)).r;
float outer = 1.0 - smoothstep(0.94, 1.0, vAcross);
float inner = 0.12 + 0.32 * (1.0 - grain) + 0.34 * age;
float veil = smoothstep(inner, inner + 0.09, vAcross)
           * (1.0 - smoothstep(0.05, 0.58, age));
float edge = smoothstep(0.78, 0.86, vAcross)
           * (1.0 - smoothstep(0.16, 0.80, age));
float alpha = outer * max(edge, 0.36 * veil);
~~~

The inner contour tears while the outer line stays calm. Keep the edge opaque enough to read against a light sky before adding glow. Test a single diagonal stripe first. In this convention increasing flow moves a stripe toward increasing s. Integrate variable flow rate over elapsed time or use an authored phase curve. Multiplying current speed by absolute time causes jumps. If the pigment overtakes the sword visually, lower the flow rate while keeping the travel samples fixed.

## Worked study — Porcelain tide

An original duelist draws a curved porcelain stroke, then thrusts through the space it leaves. A hooked break in the glaze recurs in the wake and the confirmed impact. A white ring would imply a radial attack. Keep the break asymmetric and the thrust lane empty.

| Event | First read | Secondary behavior | Failure to reject |
| --- | --- | --- | --- |
| First swing gains speed | One ivory outer edge grows with the blade | A blue-gray wash trails inside it | Wash leads the blade |
| First swing ends | Stop creating pairs | Inner wash collapses, leaving a narrow hook away from the face | Recovery turn draws a new arc |
| Thrust begins | A short straight point owns the brightest value | Old hook gives way before the point crosses it | Two bright tips compete |
| Confirmed thrust hit | One transverse chip opens at contact | A few thin shards slow and become dots | Shards fire on a miss |

Try a 120 ms sample lifetime. The example veil ends at about 70 ms and the edge at 96 ms. If the thrust begins 60 ms after the last pair, the old edge can still compete. Test an extra multiplier on the old strip that fades from 1 to 0 between swing end and thrust onset when both markers are known. With an unpredictable branch, suppress overlapping decoration at the transition event. Preserve an active danger boundary if the first attack still threatens. A block gets a compressed mark, a miss only the wake. Cancel stops emission and clears queued accents. No branch changes the action timing.

At 60 ms the example's edge envelope is still 0.453, while the veil envelope is 0.061 before its 0.36 multiplier. These are calculated mask weights, not screen brightness. If the old edge competes at this point, shortening the veil alone leaves the main cause intact.

## Compare before accepting

1. Hold animation, exposure, viewpoint and seed fixed. Compare core only against core plus wash. If perceived direction flips, freeze pigment flow before editing geometry.
2. Compare a uniform fade against the separate envelopes above at the fastest legal follow-up. Ask which attack is active and where the tip is. If the first stroke disappears too soon in isolation, gate its extra fade on the follow-up.
3. Replay against light sky and dark terrain, then with bloom off and the reduced tier. Keep the silhouette and timing. Remove drifting chips before narrowing the main cue.
4. Compare a miss, block and hit at normal speed. Record unknowns if no viewer or capture exists. Save the smallest successful change with the condition under which it failed. A still or a mathematical check cannot establish perceived weight.
