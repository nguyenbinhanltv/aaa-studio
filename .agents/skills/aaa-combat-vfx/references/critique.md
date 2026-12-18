# Critique by isolating a cause

Start with the player's decision. Play at normal speed without explaining the intended outcome. Record what a viewer actually identified, or mark viewer response unknown. Scrub to the first failure and compare matched frames with identical camera, pose, seed, exposure and output transform. Use the [verification protocol](verification.md) for capture and trace details.

## Worked example

**Original proposal — Folded Reed.** A paper artisan catches a strike between two folded strips. The player must recognize a successful guard, then tell whether a separate counter connected. The opponent's weapon tip must stay visible. A full circular burst would imply area damage. Choose two unequal creases forming an open V with an empty center. Use quiet indigo faces, a pale edge and one copper chip for a confirmed counter.

These offsets are starting hypotheses in effect time. G is a confirmed guard and H is an independent confirmed counter hit. The host supplies both. Preserve authored motion, hit stop policy and event order.

| Trigger | Form and eye path | Owner, exit and cheaper version |
| --- | --- | --- |
| Guard enters | Fold along the forearm toward the contact side. Keep a gap over the weapon. | Guard socket, follow guard phase, remove on exit. One flat strip suffices. |
| G to G + 55 ms | Close the two edges toward the contact point. Hold the empty center. | Frozen contact transform, expire on clock. Keep a single bent line at low cost. |
| G + 55 to 150 ms | Peel the outer face toward the defender's hand. Leave the counter lane clear. | Local strip, stop on cancel or counter release. Omit this peel first. |
| Counter travel | Point a narrow crease along actual weapon travel. | Sample weapon sockets, stop emission at recovery, clear history on teleport. Use one tapered mesh. |
| H to H + 90 ms | Break the tip into a short transverse notch and a copper chip at the target. | World contact, once per authorized hit ID. Keep the notch when reducing. |

On empty guard, fade the fold without closure. On counter miss, end travel without the notch. On blocked counter, show a compressed crease at the block and suppress the chip. Cancel removes pending emissions and releases owned state. A confirmed mark may finish its bounded lifetime. If H overlaps guard decay, retire the peel first. Never fabricate H from elapsed time.

**Test.** Compare guard only, guard then miss, blocked counter and confirmed hit with copper disabled. Ask which exchange caused damage and where. If the guard reads as a hit, suppress radial motion and keep its crease attached to the defender. If H disappears behind G, shorten G decay before increasing H brightness. Repeat from the reverse camera and in the reduced version. No outcome is assumed.

## Paint the timing into a mask

[Artists discussing alpha erosion](https://realtimevfx.com/t/how-do-you-do-this-battlerite-ruh-kaan-fresnel-edge/3074) describe painting gradients and pockets to control breakup. [Cyberslash breakdown](https://realtimevfx.com/t/cyberslash-a-cyberpunk-project/24818) gives an example of UV distortion between curves. Use these as artist experiences, then test the following original recipe.

1. Lay U along the crease and V across its width. Paint R as the silhouette with one dominant fold and a smaller broken tip. Preserve the central gap. Paint G as survival time, dark on the loose edge, light along the structural spine. Paint B as the edge accent, interrupted where the fold turns away. Keep transparent padding around islands. Use a data texture with NoColorSpace.
2. Sweep the threshold through 0.25, 0.5 and 0.75 on a stationary mesh. Early holes should join into a deliberate tear while the spine remains readable. When the entire form thins uniformly, reshape the G gradients. Inspect mip levels at gameplay distance before adding noise.
3. For a WebGL2 fragment shader with derivatives available, sample the mask once. Keep the silhouette stationary. Animate the survival threshold. The explicit endpoints prevent residual pixels at expiry.

~~~glsl
vec3 mask = texture(uFoldMask, vUv).rgb;
float age = clamp(uAge01, 0.0, 1.0);
float widthG = max(fwidth(mask.g), 0.001);
float keep = smoothstep(age - widthG, age + widthG, mask.g);
if (age <= 0.0) keep = 1.0;
if (age >= 1.0) keep = 0.0;
float coverage = mask.r * keep;
vec3 tint = mix(uFaceLinear, uEdgeLinear, mask.b);
~~~

Use coverage as alpha for straight blending. For premultiplied blending multiply tint by coverage exactly once. Match the host shader output and blend state. Follow [Three.js color management](https://threejs.org/manual/pages/color-management.html) and [OutputPass](https://threejs.org/docs/pages/OutputPass.html) for linear working values and final display conversion. This is a fragment excerpt, requiring declarations and host integration.

## Find the earliest failure

| Symptom | Discriminating comparison | Corrective experiment and check |
| --- | --- | --- |
| Hit feels late | Compare confirmed event, first core frame and first full frame. Disable bloom and zoom. | If the core is late, inspect event delivery and skipped intervals. If only the full take feels late, move the value peak toward contact. Recheck misses. |
| Body vanishes | Compare unlit silhouette, grayscale composite and bloom-off frame. | Cut a gap through the main mass if solid geometry obscures the pose. If only bloom fills it, lower accent energy. Check the smallest camera scale. |
| Trail looks pasted on | Freeze UV scroll, apply a checker and orbit the frozen pose. | Stretched checks suggest resampling by cumulative distance and matching inner and outer stations. Sliding with even checks suggests stale transforms. Check a tight reversal. |
| Sparkle crawls during decay | Freeze age, then freeze camera. Compare mask-only and noisy versions. | If view dependent, inspect mip filtering and derivative width. If time dependent, slow or remove fine noise. Verify a coherent last shape. |
| Hue washes out | Compare a known linear swatch through the same pipeline, then disable additive overlaps. | Fix input tags or duplicate output transforms if the swatch fails. Otherwise reduce stacked energy. Compare with fixed exposure. |
| Hit seems wider than damage | Compare the brightest sustained rim against the approved footprint from two angles. | Move sustained contrast onto the true boundary. Break stray decoration into brief fragments. Repeat at the edge of reach. |
| Ultimate leaves a tint | Interrupt at entry, peak and exit while another effect is active. | Release only this effect's contribution. Check host state and the remaining effect against a matched control. |

Report evidence, earliest failed cue, suspected cause, one edit, matched result and remaining uncertainty. Keep the edit only when it improves the target without losing protected cues. If a comparison is unavailable, label it proposed. Never infer visual approval from a passing trace.
