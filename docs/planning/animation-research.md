# HIYUKI animation research and diagnostic tests

The user approved phases A–E on 2026-12-21. The [animation skill](../../.agents/skills/aaa-combat-animation/SKILL.md) now includes reusable diagnostics. The reference is the integrated locomotion pack at `ab61dc5`. All follow-up studies preserved the [00–21 workflow](../../.agents/skills/aaa-combat-animation/references/workflow.md), approved takes, camera, gameplay and effects. Model and pack SHA-256 prefixes are 06c131c7 (GLB), 9f173152 (acting), 155405f3 (gait) and 982116f2 (R1). The scripts record full hashes.

## Hair, cloth and body crossings

**Decision.** Use the [surface review](../../.agents/skills/aaa-combat-animation/references/cloth-collision.md) before proposing changes. Review Hỏa Luân F67–70 near the thigh and the jog F82–90 at the ponytail and left cape panel first. The surfaces intersect. Clean front and side views of the jog and the R1 landing shot leave the visual severity uncertain.

### Evidence and scope

- Pafuhana's [Sync Bone announcement](https://x.com/pafuhana1213/status/2009065463192650056) and [implementation notes](https://pafuhana1213.github.io/KawaiiPhysics-Portal/docs/features/sync-bone) describe transferring a driver's displacement to a simulated chain. The [pair constraint post](https://x.com/pafuhana1213/status/1755599549337633205) and [coverage](https://gamemakers.jp/article/2024_02_12_60610/) address distance constraints. Verify the cause before trying either approach. Post text was checked via FxTwitter.
- [Magica Cloth on edge tests](https://magicasoft.jp/en/mc2_collision_setup/) explains how point samples miss cuts. Its [mutual collision notes](https://magicasoft.jp/en/mc2_selfcollision/) motivate separating hair–cloth from cloth–body. [Baraff, Witkin and Kass](https://graphics.pixar.com/library/UntanglingCloth/paper.pdf) discuss pinched cloth and intersecting character parts. [Bridson, Fedkiw and Anderson](https://www.cs.ubc.ca/~rbridson/docs/cloth2002.pdf) address collisions between states. The local tool samples poses discretely. It provides no continuous collision guarantee or simulation.

The [shared loader](../../pipelines/hiyuki-iai/study-input.mjs) merges walk channels, assigns a separate clip UUID as Studio does, fits the collar and applies close grip to R1. The contact study also samples gait facial weights. Evaluate the deformed meshes in a common basis. A shared translation cancels. An early trial reused the walk mixer action because the exported gait clips lacked UUIDs. We discarded it, added an identity assertion and checked poses in reverse clip order.

The [study](../../pipelines/hiyuki-iai/contact-study.mjs) checks Spring meshes 01–08 against both Body primitives and Head, plus hair 01–04 against panels 07–08. These 32 pairs exclude fixed hair as a source, self-collision, panel against panel, blade, scabbard and floor. Body includes fitted clothing. The largest summed weight over the three vertices labels a face. The table includes only source faces dominated by the second or later chain bone. Root faces remain in the raw data. For hair–cloth the entire cloth is the target. The `freshMm` field counts only source faces that did not cross the same target group at rest. An existing cut can also change during motion.

| Clip | Samples at 60 Hz | Hair–body | Cloth–body | Hair–cloth | Ribbon–body |
|---|---:|---:|---:|---:|---:|
| Walk | 673 | 670 | 0 | 192 | 0 |
| Jog | 169 | 169 | 0 | 169 | 0 |
| Walk → jog → walk | 393 | 390 | 0 | 226 | 0 |
| Lôi Giáng | 417 | 417 | 372 | 258 | 39 |
| Ảnh Liệt | 452 | 452 | 409 | 334 | 0 |
| Hỏa Luân | 252 | 252 | 246 | 205 | 0 |

Each cell counts poses with at least one strict cut. The 2,356 samples include clip endpoints. The bind pose was checked separately. The [helper](../../.agents/skills/aaa-combat-animation/scripts/surface-crossings.mjs) refits a bounding volume hierarchy, slices each triangle by the other's plane and intersects the two segments. It skips coplanar surfaces, touching edges, degenerate faces and cuts within 0.0001 mm. A fully enclosed surface can have no boundary crossing. Summed lengths include stacked layers for each triangle pair. They cannot establish penetration depth, area, the number of visible defects or relative severity across topologies.

### Cross-checks

- **Locomotion.** Only the two side locks cut the body away from the root. The ponytail still passes through loose fabric. Hair and panels did not cross at rest. At jog F86, triangle 5458 on Spring 01 and triangle 109 on Spring 08 share a 25.48 mm cut. From the [pilot cameras](../../pipelines/hiyuki-iai/gait-view.mjs), about 0.6% of the combined cut length is unobstructed from the front and 4.3% from the side. At F87.5, more total length intersects but the clear side fraction drops to 2.5%.
- **Combat.** For Hỏa Luân in hoa-film, the estimated unblocked cloth–body share was 9.4% at F67, 1.7% at F68 and 15.3% at F70. At F70 the right panel face 561 and right thigh region face 3109 share a 34.91 mm cut. Hair–body length peaked at F41. At 60 Hz the corresponding cloth and hair peaks occurred at F233/F235 for Lôi Giáng and F290/F292 for Ảnh Liệt.
- **Visibility.** The [ray test](../../pipelines/hiyuki-iai/contact-visibility.mjs) samples three equally spaced midpoints per segment, repeats with one and weights by 3D length. It treats all 13 character primitives including fixed hair as opaque and double-sided. It excludes sword, floor, effects and occluders less than 0.01 mm ahead of a sample. R1 camera registration used hips, head and upper arms with a 0.1 mm tolerance. Visibility here is geometric and gives no pixel coverage or player recognition score.
- **Repeatability.** The [review](../../pipelines/hiyuki-iai/contact-review.mjs) revisited 85 integer frames in reverse clip order plus 183 intermediate poses at 240 Hz across six windows. Increasing epsilon tenfold changed group totals by under 0.041 mm at the integer probes. In Lôi Giáng F228–240 the sampled cloth–body peak moved from F233 to F230.25. The [geometry tests](../../.agents/skills/aaa-combat-animation/scripts/test-surface-crossings.mjs) compare 4,800 face pairs with an independent finite-ray calculation.

Use Node 24 at the repository root. For the R1 cameras, supply the capture generated under Reproduction below. Omit the last argument to run the jog cameras alone.

```powershell
$out = "work/hiyuki-contact-$([guid]::NewGuid())"
node .agents/skills/aaa-combat-animation/scripts/test-surface-crossings.mjs
node pipelines/hiyuki-iai/contact-study.mjs $out
node pipelines/hiyuki-iai/contact-review.mjs $out
node pipelines/hiyuki-iai/contact-visibility.mjs $out work/hiyuki-research/capture/review.json
```

## Secondary motion and inertia

**Decision.** The [procedure](../../.agents/skills/aaa-combat-animation/references/secondary-motion.md) and [trace analyzer](../../.agents/skills/aaa-combat-animation/scripts/secondary-trace.mjs) support steps 06, 17, 18 and 20. Keep the 68 baked rotation channels in each of the six clips. Seven hair chains and two ribbons attach to the head, four cape chains to the upper arms. No extra solver runs in Studio.

[Juni Kodama](https://x.com/JuniKodama/status/1565025482315563008) discusses hair groups and anchors in a [VRoid thread](https://threadreaderapp.com/scrolly/1565025482315563008). We checked the actual hierarchy and weights. [m_sigepon](https://x.com/m_sigepon/status/1260541960181280770) discusses a moving reference centre. The [VRM specification](https://github.com/vrm-c/vrm-specification/blob/master/specification/VRMC_springBone-1.0/README.md) describes tip history in that frame. This GLB declares only EXT_texture_webp. Mesh names alone do not establish a running spring solver. [Pafuhana](https://x.com/pafuhana1213/status/1300454762542817280) combines Control Rig with [KawaiiPhysics](https://github.com/pafuhana1213/KawaiiPhysics) for skirt penetration. We separated length, angle and collision checks. Post text was checked through FxTwitter. Source videos provided no tuning constants. [Glenn Fiedler](https://gafferongames.com/post/fix_your_timestep/) informed the fixed-step control.

### Separate carried motion

Transport the previous shape by the current anchor position and change in parent orientation. Subtract the predicted tip from the actual one before computing magnitude. Repeat with chest orientation while keeping the same moving origin. Each chain has a fixed witness vertex near its tip with at least 0.5 terminal bone weight.

| Clip | Central ponytail | Left front panel | Left ribbon |
|---|---:|---:|---:|
| Walk | 9.4 · F128 | 32.1 · F502 | 8.2 · F3 |
| Jog | 12.5 · F96 | 82.9 · F68 | 10.5 · F3 |
| Walk → jog → walk | 12.5 · F124 | 95.3 · F264 | 10.5 · F199 |
| Lôi Giáng | 85.2 · F90 | 523.2 · F230 | 9.0 · F90 |
| Ảnh Liệt | 78.2 · F135 | 543.6 · F287 | 8.7 · F181 |
| Hỏa Luân | 94.9 · F68 | 613.0 · F67 | 11.6 · F68 |

Cells give peak relative tip displacement in mm over 1/60 s and the ending frame. The chains measure about 779, 1,156 and 112 mm respectively.

- At F264 of the mix the left panel moved 95.3 mm relative to the arm but 4.7 mm with chest orientation. The [generator](../../pipelines/hiyuki-iai/gait-jog.mjs) preserves drape as the arm rotates. At F280 the 68.9 mm world displacement includes travel, whereas the earlier 43.14 mm measurement was in place.
- At F188 in Ảnh Liệt the ponytail moved 1,373.1 mm on stage and 18.4 mm relative to the head. A world threshold alone would misclassify this as a hair jump.
- At F67 in Hỏa Luân the panel moved 449.7 mm on stage, 613.0 mm relative to the arm and 322.4 mm using chest orientation. Vertex 326 on Spring_08_cape_l moved 584.5 mm relative to the arm. At F68 the central ponytail and vertex 2906 on Spring_01_ponytail moved 94.9 and 95.7 mm relative to the head. In Lôi Giáng F221–243 the carrier peak at F231 preceded the relative peak at F235 by 66.7 ms. This offset depends on the measured interval.

### Settling and seams

Require six consecutive 60 Hz intervals below 0.6 m/s carried speed and 0.3 chain lengths/s relative speed for this study. After F68 of Hỏa Luân the ribbon, hair and panel qualified at F85, F87 and F91. The first quiet hair interval ended at F82 and confirmation came 317 ms after F68. After F231 in Lôi Giáng the same order qualified at F245, F249 and F253. Lowering the relative limit to 0.2 left the panel unconfirmed through F267.

All three loops had relative position gaps below 0.001 mm. At the jog seam the front right panel's one-sided velocity vectors differed by 1.227 m/s relative to the arm at 60 Hz and 0.947 m/s at 480 Hz. At 480 Hz the chest-based gap was 0.307 m/s and the world-space surface witness gap was 0.589 m/s. Inspect the seam before inferring a visible pop. Seeking at 30, 60 and 120 Hz matched at shared timestamps. Two runs produced eight byte-identical JSON files.

### Inertia control

The [point-chain experiment](../../pipelines/hiyuki-iai/inertia-control.mjs) drives [settle](../../.agents/skills/aaa-combat-animation/scripts/motion-kit.mjs) with mix anchors at 120 Hz and retention 0.9 per step. Compare 30, 60 and 120 Hz displays at shared 30 Hz times. Inject a 3 m Z origin shift at F280. Stale history produced maximum errors of 1,503 mm for hair, 2,247 mm for the panel and 158 mm for the ribbon. Rebasing both history states or using a travel centre kept error under 0.0001 mm. This synthetic control lacks pose attraction, angle limits and collisions. Keep it outside production.

The [sampler](../../pipelines/hiyuki-iai/secondary-study.mjs) accepts an optional R1 capture review.json after the output path for registration checks.

```powershell
$out = "work/hiyuki-inertia-$([guid]::NewGuid())"
node pipelines/hiyuki-iai/secondary-study.mjs $out
node pipelines/hiyuki-iai/inertia-control.mjs $out
node .agents/skills/aaa-combat-animation/scripts/test-secondary-trace.mjs
```

## Ảnh Liệt sword visibility

**Decision.** Keep the camera, poses and all six authored beats. Inspect F228–231 first if the fifth stroke needs clarification. At F201 the armour partly hides the body. At F204 it obscures the blade itself.

Jason de Heras covers [keeping both actors visible](https://threadreaderapp.com/thread/1341627560505921538.html) in a [melee checklist](https://x.com/jasondeheras/status/1341627560505921538) and [framing to emphasize action](https://threadreaderapp.com/thread/1385104062157254660.html) in a [camera thread](https://x.com/jasondeheras/status/1385104062157254660). From [Jude Morey](https://x.com/jude_morey/status/1581685116786864128) we used [camera matching across environments](https://threadreaderapp.com/thread/1581685116786864128.html). Motion warping remains deferred until an approved attacker and target show a spacing problem.

The [capture](../../pipelines/hiyuki-student10/review-r1.mjs) supplied 126 clean 880 × 704 images from F185–247 with matched matrices. Register cameras at the hips and verify projected joints. Update 40 [armour pieces](../../projects/studio-demo/content/effects/hiyuki-anh-liet/sentinel.mjs) per pose. Cast [rays](https://threejs.org/docs/pages/Raycaster.html) at 128 uniformly spaced screen samples with perspective-correct depth. Evaluate grip to tip, right shoulder to grip, hips to head and shoulder to shoulder separately.

| Stroke | Film before | Film on beat | Wide before | Wide on beat |
|---|---:|---:|---:|---:|
| F195 | 7.3% | 60.2% | 7.0% | 60.9% |
| F204 | 0% | 89.1% | 0% | 78.9% |
| F212 | 12.2% | 32.0% | 11.7% | 32.8% |
| F221 | 7.1% | 24.2% | 7.6% | 24.2% |
| F231 | 49.8% | 100% | 38.2% | 97.7% |
| F240 | 0% | 49.2% | 0% | 50.0% |

Before each stroke, divide the sum of blocked blade lengths by the sum of in-frame lengths across F−4 to F−1. Both views contained the entire blade. At F210 the film view showed only 19.2 px of length despite no armour occlusion because the blade was 9.1° from the view ray. At F229 armour blocked 99.2% of the right shoulder-to-grip line. All 128 blade samples were blocked at F231 and none at F232.

The virtual film camera orbited the armour about Y at −20°, −10°, 0°, +10° and +20°, holding lens, time and pose fixed. At −20° the mean clear length before F212 rose from 26.6 to 52.7 px, but blocked length before F204 increased from zero to 11.5 px per frame. This was a geometric prediction without a new render.

Two passes agreed. Removing armour gave zero blocked pixels. Raising samples from 64 to 128 changed blocked length by at most 1.57 px in film and 1.08 px in wide. The [screen-space triangle depth check](../../pipelines/hiyuki-student10/check-sightline.mjs), registered at the head, agreed on all 64,512 samples in the two original views. Both checks use the same armour model. Exclusions include blade width and curvature, character occlusion, effects, contrast and player recognition.

## Research decisions A–E

### A · Retain evidence that changes a test

We checked the English and Japanese posts against their public thread records. Author and post IDs were verified via FxTwitter. We used Lee's diagrams and sampled 12 images each from the opening de Heras and Turnbull videos. Compressed videos contributed no timing constants. The [Nabe post](https://x.com/nabe_ai_dev_pt/status/2134499594671366246) and [Gait Motion code](https://github.com/na-bey/gait-motion/tree/2612fc64a7327f8a0c5cfdbe87585b9b916298c5) are documented in the [gait study](gait-motion.md).

| Source | Decision for HIYUKI |
|---|---|
| [Dan Lowe, 2019-02-06](https://x.com/danlowlows/status/1093209026563895301) · [thread](https://threadreaderapp.com/thread/1093209026563895301.html) | Choose data by movement requirements and retain lead-in and recovery. Map command coverage before adding takes. One authored mix cannot establish the cost of [motion matching](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-matching-in-unreal-engine) or learning. |
| [Richmond Lee, 2020-02-07](https://x.com/Richmond_Lee/status/1225886892320641024) · [thread](https://threadreaderapp.com/thread/1225886892320641024.html) | Check pushing foot, twist and lean separately. Test the punching example's transfer to a sword landing with two cameras. |
| [Jason de Heras, 2021-02-18](https://x.com/jasondeheras/status/1362294053841215494) · [thread](https://threadreaderapp.com/thread/1362294053841215494.html) | Check intervals and stroke recognition at normal speed before proposing timing edits. |
| [Adam Turnbull, 2019-04-10](https://x.com/animturnbull/status/1116028893125677057) · [thread](https://threadreaderapp.com/thread/1116028893125677057.html) | Look for predictable anticipation in repeated cadence. An opponent's readable rhythm alone cannot establish the difficulty of playing HIYUKI. |

### B · Transition coverage, steps 09 and 18–20

The regenerated and shipped clips matched in Float32 keys, length, expressions and travel. Two 240 Hz passes produced the same playback.json SHA-256 beginning e938462935dc. Source frame zero sets phase zero on a 28-frame stride. At the 50% upper-body cue the right foot supports. All 42 samples during each lower-body switch show left sole height ≤ 0.5 mm and right sole height above that threshold.

| Direction | Upper cue (s) | Lower window (s) | Median / max wait over 8 phases (ms) | Wait if one 240 Hz sample late (ms) |
|---|---:|---:|---:|---:|
| Walk → jog | 1.400 | 1.764–1.938 | 408 / 817 | 929 |
| Jog → walk | 4.317 | 4.596–4.769 | 306 / 613 | 696 |

These simulated waits assume unchanged source cadence and reaction only at 50%. One of eight equally spaced requests matched immediately per direction. The legs begin changing 364 and 279 ms after the upper body. The study did not establish a safe cut at that phase. A future interactive branch should first compare right support while checking the sword grip. No such branch was built.

The mix repeated the 0.139 mm drift, 0.164 mm penetration and left/right P95 sole speeds 0.360/0.290 m/s with no overreach. The largest in-place cape-tip step at 60 Hz was 43.14 mm at 4.67 s.

### C · Landing, steps 11–14 and 18

Two clean 880 × 704 [Hỏa Luân](../../pipelines/hiyuki-hoa-luan/README.md) views at 60 Hz cover F60–80. Within F66–74, left/right sole heights at F68 were 0.60/139.49 mm and at F72 were 0.60/0.61 mm. For this shot, use a 1 mm near-floor band. The sword tip was 15.49 mm above ground at F68 and closest at F69 at 5.26 mm. The film shot shows the front foot braking and torso lowering. The wide shot makes the rear foot hard to separate from cloth. Keep F68. Geometry alone cannot establish impact force.

### D · Stroke timing, steps 11, 13, 15 and 18

Two seeks through [Ảnh Liệt](../../pipelines/hiyuki-anh-liet/README.md) F185–247 and Hỏa Luân matched exactly at each recorded point in the same view. The six [R1](../production/character/hiyuki.md) beats have gaps of 9, 8, 9, 10 and 9 frames. Use central differences at 60 Hz in separate ±3-frame windows, subtracting the hips in stage axes. Relative peaks were stable when expanding ±2 to ±3, including F214 at the previous boundary.

| Authored beat | 195 | 204 | 212 | 221 | 231 | 240 |
|---|---:|---:|---:|---:|---:|---:|
| Tip speed peak relative to hips | 196 | 203 | 214 | 220 | 232 | 239 |
| Tip speed peak on stage | 196 | 202 | 213 | 219 | 232 | 238 |
| Film tip displacement relative to hips, F−1 to F+1 (px right, up) | 14, 123 | −147, 3 | −26, 96 | −31, −164 | −14, 116 | 173, −58 |

Review normal speed, then shuffle F−4 to F−1 strips before predicting direction. Armour obscured part of the anticipation at F204 and F231. F240's apparent lead-in direction can differ from the displacement through the beat. Keep all six marks. This was a self-review without blind player tests or hit confirmation. Replays at 1×, 0.5× and 0.25× use accurately sought images and cannot establish live rendering performance.

### E · Promote repeatable checks

The [coverage tool](../../.agents/skills/aaa-combat-animation/scripts/coverage.mjs) separates wait from transition time and measures velocity peaks per stroke. [Regression cases](../../.agents/skills/aaa-combat-animation/scripts/test-coverage.mjs) cover missing support sides, wraparound, precision, ties, missing frames and root travel. Keep unverified source suggestions as references, store character-specific measurements here and reuse only diagnostics that distinguish positive and negative cases. Drop candidates that regress sliding, continuity, grip or approved event timing. Preserve hit, damage and cancel contracts.

## Reproduction

Run from the root in PowerShell with Node 24, Chrome, FFmpeg with drawtext, the installed HIYUKI model and Studio Demo assets. Stop on error. The [phase check](../../pipelines/hiyuki-iai/phase-check.mjs) writes phase.json. The R1 capture adds test-only rig probes and writes images plus review.json. The [measurement](../../pipelines/hiyuki-student10/measure-r1.mjs) writes timing.json, hoa.mp4 and anh.mp4. Pass `--metrics-only` to skip encoding. The [sightline test](../../pipelines/hiyuki-student10/sightline-r1.mjs) writes sightline.json. Preserve the same armour geometry and clock. External post media stays outside Git.

```powershell
$out = "work/hiyuki-research-$([guid]::NewGuid())"
node pipelines/hiyuki-iai/gait-study.mjs $out
node pipelines/hiyuki-iai/gait-check.mjs $out
$first = (Get-FileHash "$out/playback.json").Hash
node pipelines/hiyuki-iai/gait-check.mjs $out
if ((Get-FileHash "$out/playback.json").Hash -ne $first) { throw 'Playback mismatch' }
node pipelines/hiyuki-iai/phase-check.mjs $out
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node pipelines/hiyuki-student10/review-r1.mjs "$out/capture"
node pipelines/hiyuki-student10/measure-r1.mjs "$out/capture"
node .agents/skills/aaa-combat-animation/scripts/test-coverage.mjs
node .agents/skills/aaa-combat-animation/scripts/test-sightline.mjs
node pipelines/hiyuki-student10/sightline-r1.mjs "$out/capture"
node pipelines/hiyuki-student10/check-sightline.mjs "$out/capture"
```
