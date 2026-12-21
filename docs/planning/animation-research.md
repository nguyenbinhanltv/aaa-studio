# HIYUKI animation research and diagnostic tests

The user approved phases A–E on 2026-12-21. The [animation skill](../../.agents/skills/aaa-combat-animation/SKILL.md) now includes reusable diagnostics. The reference is the integrated locomotion pack at `ab61dc5`. All follow-up studies preserved the [00–21 workflow](../../.agents/skills/aaa-combat-animation/references/workflow.md), approved takes, camera, gameplay and effects. Model and pack SHA-256 prefixes are 06c131c7 (GLB), 9f173152 (acting), 155405f3 (gait) and 982116f2 (R1). The scripts record full hashes.

## Hair, cloth and body crossings

**Decision.** Use the [surface review](../../.agents/skills/aaa-combat-animation/references/cloth-collision.md) before proposing changes. Review Hỏa Luân F67–70 near the thigh and the jog F82–90 at the ponytail and left cape panel first. The surfaces intersect. Clean front and side views of the jog and the R1 landing shot leave the visual severity uncertain.

### Evidence and scope

- Pafuhana's [Sync Bone announcement](https://x.com/pafuhana1213/status/2009065463192650056) and [implementation notes](https://pafuhana1213.github.io/KawaiiPhysics-Portal/docs/features/sync-bone) describe transferring a driver's displacement to a simulated chain. The [pair constraint post](https://x.com/pafuhana1213/status/1755599549337633205) and [coverage](https://gamemakers.jp/article/2024_02_12_60610/) address distance constraints. Verify the cause before trying either approach. Post text was checked via FxTwitter.
- [Magica Cloth on edge tests](https://magicasoft.jp/en/mc2_collision_setup/) explains how point samples miss cuts. Its [mutual collision notes](https://magicasoft.jp/en/mc2_selfcollision/) motivate separating hair–cloth from cloth–body. [Baraff, Witkin and Kass](https://graphics.pixar.com/library/UntanglingCloth/paper.pdf) discuss pinched cloth and intersecting character parts. [Bridson, Fedkiw and Anderson](https://www.cs.ubc.ca/~rbridson/docs/cloth2002.pdf) address collisions between states. The local tool samples poses discretely. It provides no continuous collision guarantee or simulation.

The [shared loader](../../projects/studio-demo/pipelines/hiyuki-iai/study-input.mjs) merges walk channels, assigns a separate clip UUID as Studio does, fits the collar and applies close grip to R1. The contact study also samples gait facial weights. Evaluate the deformed meshes in a common basis. A shared translation cancels. An early trial reused the walk mixer action because the exported gait clips lacked UUIDs. We discarded it, added an identity assertion and checked poses in reverse clip order.

The [study](../../projects/studio-demo/pipelines/hiyuki-iai/contact-study.mjs) checks Spring meshes 01–08 against both Body primitives and Head, plus hair 01–04 against panels 07–08. These 32 pairs exclude fixed hair as a source, self-collision, panel against panel, blade, scabbard and floor. Body includes fitted clothing. The largest summed weight over the three vertices labels a face. The table includes only source faces dominated by the second or later chain bone. Root faces remain in the raw data. For hair–cloth the entire cloth is the target. The `freshMm` field counts only source faces that did not cross the same target group at rest. An existing cut can also change during motion.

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

- **Locomotion.** Only the two side locks cut the body away from the root. The ponytail still passes through loose fabric. Hair and panels did not cross at rest. At jog F86, triangle 5458 on Spring 01 and triangle 109 on Spring 08 share a 25.48 mm cut. From the [pilot cameras](../../projects/studio-demo/pipelines/hiyuki-iai/gait-view.mjs), about 0.6% of the combined cut length is unobstructed from the front and 4.3% from the side. At F87.5, more total length intersects but the clear side fraction drops to 2.5%.
- **Combat.** For Hỏa Luân in hoa-film, the estimated unblocked cloth–body share was 9.4% at F67, 1.7% at F68 and 15.3% at F70. At F70 the right panel face 561 and right thigh region face 3109 share a 34.91 mm cut. Hair–body length peaked at F41. At 60 Hz the corresponding cloth and hair peaks occurred at F233/F235 for Lôi Giáng and F290/F292 for Ảnh Liệt.
- **Visibility.** The [ray test](../../projects/studio-demo/pipelines/hiyuki-iai/contact-visibility.mjs) samples three equally spaced midpoints per segment, repeats with one and weights by 3D length. It treats all 13 character primitives including fixed hair as opaque and double-sided. It excludes sword, floor, effects and occluders less than 0.01 mm ahead of a sample. R1 camera registration used hips, head and upper arms with a 0.1 mm tolerance. Visibility here is geometric and gives no pixel coverage or player recognition score.
- **Repeatability.** The [review](../../projects/studio-demo/pipelines/hiyuki-iai/contact-review.mjs) revisited 85 integer frames in reverse clip order plus 183 intermediate poses at 240 Hz across six windows. Increasing epsilon tenfold changed group totals by under 0.041 mm at the integer probes. In Lôi Giáng F228–240 the sampled cloth–body peak moved from F233 to F230.25. The [geometry tests](../../.agents/skills/aaa-combat-animation/scripts/test-surface-crossings.mjs) compare 4,800 face pairs with an independent finite-ray calculation.

Use Node 24 at the repository root. For the R1 cameras, supply the capture generated under Reproduction below. Omit the last argument to run the jog cameras alone.

```powershell
$out = "work/hiyuki-contact-$([guid]::NewGuid())"
node .agents/skills/aaa-combat-animation/scripts/test-surface-crossings.mjs
node projects/studio-demo/pipelines/hiyuki-iai/contact-study.mjs $out
node projects/studio-demo/pipelines/hiyuki-iai/contact-review.mjs $out
node projects/studio-demo/pipelines/hiyuki-iai/contact-visibility.mjs $out work/hiyuki-research/capture/review.json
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

- At F264 of the mix the left panel moved 95.3 mm relative to the arm but 4.7 mm with chest orientation. The [generator](../../projects/studio-demo/pipelines/hiyuki-iai/gait-jog.mjs) preserves drape as the arm rotates. At F280 the 68.9 mm world displacement includes travel, whereas the earlier 43.14 mm measurement was in place.
- At F188 in Ảnh Liệt the ponytail moved 1,373.1 mm on stage and 18.4 mm relative to the head. A world threshold alone would misclassify this as a hair jump.
- At F67 in Hỏa Luân the panel moved 449.7 mm on stage, 613.0 mm relative to the arm and 322.4 mm using chest orientation. Vertex 326 on Spring_08_cape_l moved 584.5 mm relative to the arm. At F68 the central ponytail and vertex 2906 on Spring_01_ponytail moved 94.9 and 95.7 mm relative to the head. In Lôi Giáng F221–243 the carrier peak at F231 preceded the relative peak at F235 by 66.7 ms. This offset depends on the measured interval.

### Settling and seams

Require six consecutive 60 Hz intervals below 0.6 m/s carried speed and 0.3 chain lengths/s relative speed for this study. After F68 of Hỏa Luân the ribbon, hair and panel qualified at F85, F87 and F91. The first quiet hair interval ended at F82 and confirmation came 317 ms after F68. After F231 in Lôi Giáng the same order qualified at F245, F249 and F253. Lowering the relative limit to 0.2 left the panel unconfirmed through F267.

All three loops had relative position gaps below 0.001 mm. At the jog seam the front right panel's one-sided velocity vectors differed by 1.227 m/s relative to the arm at 60 Hz and 0.947 m/s at 480 Hz. At 480 Hz the chest-based gap was 0.307 m/s and the world-space surface witness gap was 0.589 m/s. Inspect the seam before inferring a visible pop. Seeking at 30, 60 and 120 Hz matched at shared timestamps. Two runs produced eight byte-identical JSON files.

### Inertia control

The [point-chain experiment](../../projects/studio-demo/pipelines/hiyuki-iai/inertia-control.mjs) drives [settle](../../.agents/skills/aaa-combat-animation/scripts/motion-kit.mjs) with mix anchors at 120 Hz and retention 0.9 per step. Compare 30, 60 and 120 Hz displays at shared 30 Hz times. Inject a 3 m Z origin shift at F280. Stale history produced maximum errors of 1,503 mm for hair, 2,247 mm for the panel and 158 mm for the ribbon. Rebasing both history states or using a travel centre kept error under 0.0001 mm. This synthetic control lacks pose attraction, angle limits and collisions. Keep it outside production.

The [sampler](../../projects/studio-demo/pipelines/hiyuki-iai/secondary-study.mjs) accepts an optional R1 capture review.json after the output path for registration checks.

```powershell
$out = "work/hiyuki-inertia-$([guid]::NewGuid())"
node projects/studio-demo/pipelines/hiyuki-iai/secondary-study.mjs $out
node projects/studio-demo/pipelines/hiyuki-iai/inertia-control.mjs $out
node .agents/skills/aaa-combat-animation/scripts/test-secondary-trace.mjs
```

## Ảnh Liệt sword visibility

**Decision.** Keep the camera, poses and all six authored beats. Inspect F228–231 first if the fifth stroke needs clarification. At F201 the armour partly hides the body. At F204 it obscures the blade itself.

Jason de Heras covers [keeping both actors visible](https://threadreaderapp.com/thread/1341627560505921538.html) in a [melee checklist](https://x.com/jasondeheras/status/1341627560505921538) and [framing to emphasize action](https://threadreaderapp.com/thread/1385104062157254660.html) in a [camera thread](https://x.com/jasondeheras/status/1385104062157254660). From [Jude Morey](https://x.com/jude_morey/status/1581685116786864128) we used [camera matching across environments](https://threadreaderapp.com/thread/1581685116786864128.html). Motion warping remains deferred until an approved attacker and target show a spacing problem.

The [capture](../../projects/studio-demo/pipelines/hiyuki-student10/review-r1.mjs) supplied 126 clean 880 × 704 images from F185–247 with matched matrices. Register cameras at the hips and verify projected joints. Update 40 [armour pieces](../../projects/studio-demo/content/effects/hiyuki-anh-liet/sentinel.mjs) per pose. Cast [rays](https://threejs.org/docs/pages/Raycaster.html) at 128 uniformly spaced screen samples with perspective-correct depth. Evaluate grip to tip, right shoulder to grip, hips to head and shoulder to shoulder separately.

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

Two passes agreed. Removing armour gave zero blocked pixels. Raising samples from 64 to 128 changed blocked length by at most 1.57 px in film and 1.08 px in wide. The [screen-space triangle depth check](../../projects/studio-demo/pipelines/hiyuki-student10/check-sightline.mjs), registered at the head, agreed on all 64,512 samples in the two original views. Both checks use the same armour model. Exclusions include blade width and curvature, character occlusion, effects, contrast and player recognition.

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

Two clean 880 × 704 [Hỏa Luân](../../projects/studio-demo/pipelines/hiyuki-hoa-luan/README.md) views at 60 Hz cover F60–80. Within F66–74, left/right sole heights at F68 were 0.60/139.49 mm and at F72 were 0.60/0.61 mm. For this shot, use a 1 mm near-floor band. The sword tip was 15.49 mm above ground at F68 and closest at F69 at 5.26 mm. The film shot shows the front foot braking and torso lowering. The wide shot makes the rear foot hard to separate from cloth. Keep F68. Geometry alone cannot establish impact force.

### D · Stroke timing, steps 11, 13, 15 and 18

Two seeks through [Ảnh Liệt](../../projects/studio-demo/pipelines/hiyuki-anh-liet/README.md) F185–247 and Hỏa Luân matched exactly at each recorded point in the same view. The six [R1](../production/character/hiyuki.md) beats have gaps of 9, 8, 9, 10 and 9 frames. Use central differences at 60 Hz in separate ±3-frame windows, subtracting the hips in stage axes. Relative peaks were stable when expanding ±2 to ±3, including F214 at the previous boundary.

| Authored beat | 195 | 204 | 212 | 221 | 231 | 240 |
|---|---:|---:|---:|---:|---:|---:|
| Tip speed peak relative to hips | 196 | 203 | 214 | 220 | 232 | 239 |
| Tip speed peak on stage | 196 | 202 | 213 | 219 | 232 | 238 |
| Film tip displacement relative to hips, F−1 to F+1 (px right, up) | 14, 123 | −147, 3 | −26, 96 | −31, −164 | −14, 116 | 173, −58 |

Review normal speed, then shuffle F−4 to F−1 strips before predicting direction. Armour obscured part of the anticipation at F204 and F231. F240's apparent lead-in direction can differ from the displacement through the beat. Keep all six marks. This was a self-review without blind player tests or hit confirmation. Replays at 1×, 0.5× and 0.25× use accurately sought images and cannot establish live rendering performance.

### E · Promote repeatable checks

The [coverage tool](../../.agents/skills/aaa-combat-animation/scripts/coverage.mjs) separates wait from transition time and measures velocity peaks per stroke. [Regression cases](../../.agents/skills/aaa-combat-animation/scripts/test-coverage.mjs) cover missing support sides, wraparound, precision, ties, missing frames and root travel. Keep unverified source suggestions as references, store character-specific measurements here and reuse only diagnostics that distinguish positive and negative cases. Drop candidates that regress sliding, continuity, grip or approved event timing. Preserve hit, damage and cancel contracts.

## Reproduction

Run from the root in PowerShell with Node 24, Chrome, FFmpeg with drawtext, the installed HIYUKI model and Studio Demo assets. Stop on error. The [phase check](../../projects/studio-demo/pipelines/hiyuki-iai/phase-check.mjs) writes phase.json. The R1 capture adds test-only rig probes and writes images plus review.json. The [measurement](../../projects/studio-demo/pipelines/hiyuki-student10/measure-r1.mjs) writes timing.json, hoa.mp4 and anh.mp4. Pass `--metrics-only` to skip encoding. The [sightline test](../../projects/studio-demo/pipelines/hiyuki-student10/sightline-r1.mjs) writes sightline.json. Preserve the same armour geometry and clock. External post media stays outside Git.

```powershell
$out = "work/hiyuki-research-$([guid]::NewGuid())"
node projects/studio-demo/pipelines/hiyuki-iai/gait-study.mjs $out
node projects/studio-demo/pipelines/hiyuki-iai/gait-check.mjs $out
$first = (Get-FileHash "$out/playback.json").Hash
node projects/studio-demo/pipelines/hiyuki-iai/gait-check.mjs $out
if ((Get-FileHash "$out/playback.json").Hash -ne $first) { throw 'Playback mismatch' }
node projects/studio-demo/pipelines/hiyuki-iai/phase-check.mjs $out
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node projects/studio-demo/pipelines/hiyuki-student10/review-r1.mjs "$out/capture"
node projects/studio-demo/pipelines/hiyuki-student10/measure-r1.mjs "$out/capture"
node .agents/skills/aaa-combat-animation/scripts/test-coverage.mjs
node .agents/skills/aaa-combat-animation/scripts/test-sightline.mjs
node projects/studio-demo/pipelines/hiyuki-student10/sightline-r1.mjs "$out/capture"
node projects/studio-demo/pipelines/hiyuki-student10/check-sightline.mjs "$out/capture"
```

## Track 2 · transitions, secondary motion, stroke timing, idle and face

**Sources read and all four pilots run on 2026-12-21, followed the same day by a second round on how strokes end, the fastest frames of a swing and eye timing; the findings of both are in the skill.** The user limited every experiment to HIYUKI on 2026-12-21, so T2-2 and T2-4 below were re-aimed at her. Track 1 above ([Research decisions A–E](#research-decisions-ae)) covers gait phase coverage, landing poses and the rhythm between strokes. Track 2 takes four questions it leaves open. It keeps the same rule for which sources count and promotes a check to the skill only as section E does.

### What was read and how far it can be trusted

Four reading passes, one per question, searched X in English, Japanese and Korean, then read each post through the public FxTwitter data and each thread through Thread Reader. All 56 post links in the evidence notes were checked again afterwards: 55 resolve to the stated author and date; two Richmond Lee ids returned 404 and were withdrawn. The 30 posts cited below are all in the 55. The second round added three passes with the same method, reading threads through the FxTwitter thread data because Thread Reader now asks for a login. After it, all 53 X links in this file and in the skill were confirmed again: each post exists and belongs to the named author. A single 404 from that service proved temporary for one of the two withdrawn ids, so a failed lookup is retried before a post is dropped.

Limits that apply to every row: attached videos and images were not viewed, replies were counted but not read, and blog posts were read as text only (no linked code was run). A claim that depends on a picture stays a hypothesis until the picture is checked. Evidence notes are in `work/x-research/claude/` (not in git); no X media is stored in the repository.

### Corrections to the starting assumptions

- **HIYUKI has no runtime springs.** Her hair, cape and ribbon are baked into the clips ([avatar.ts](../../projects/studio-demo/studio/avatar.ts)). Runtime chains existed on Qingxiao (*packages/animation/secondary.ts*: Verlet, step at most 1/120 s, capsules tested against chain tips only) and on Xueli (three-vrm, one update per frame, no substeps); both characters left the Studio demo on 2026-12-21. The spring pilot therefore runs on those two, and for HIYUKI the question becomes when to bake and when to simulate.
- **Clip switching today is a plain crossfade.** Weight easing in the practice opponent and in Xueli, and a six-frame bone lerp after a cancel in [HIYUKI's combat rig](../../projects/studio-demo/content/characters/hiyuki-combat/rig.ts). Nothing inertializes. The Studio walk and jog transition was not traced.
- **Blink and breathing were driven only on the old VRM workshop's display stand** (*apps/studio/vrm/home.ts*, removed in round A9 of the [character workshop plan](charakuru.md); Xưởng nhân vật has only the automatic blink switch of its Biểu cảm step, [expressions.ts](../../apps/studio/avatar/steps/expressions.ts)): blink every 2–6 s, 20 % double blinks, a 4.2 s breathing sine. Nothing produces eye darts, leads a head turn with the eyes, or arbitrates blink against an expression that already closes the eyes.

### Question 1 · Which blend survives an interrupted clip?

| Source | What the author states | Limit |
|---|---|---|
| Daniel Holden, [26/02/2023](https://x.com/anorangeduck/status/1629912955058888706) and [10/10/2023](https://x.com/anorangeduck/status/1711758390710378838), with his two blog posts | Dead blending extrapolates the outgoing pose from its velocity with decay, then crossfades into the live clip. He presents it as often better than inertialization when clips are not synced or transitions are frequent. | The blog posts were read in summary; they are reported to admit overshoot and damped detail. Re-read before any wording enters the skill. |
| Daniel Holden, [03/06/2022](https://x.com/anorangeduck/status/1532709955819782152) and [10/08/2024](https://x.com/anorangeduck/status/1822280109941801301), with [his article](https://theorangeduck.com/page/inertialization-transition-cost) | The cost of a transition can be measured as the total displacement an inertialized blend adds: the area under the decaying offset of a critically damped spring. Checked directly in the article. | His follow-up says the cost under-penalises some large offsets. It is per joint and says nothing about feet. |

Parked: あかさき, [08/06/2026](https://x.com/akasaki1211/status/2063965192011305144) and [09/06/2026](https://x.com/akasaki1211/status/2064360291820069240), a view of source, offset and result curves; useful as a debug plot, not as a rule. Dropped: a 2019 post crediting the Gears team, with no technical claim. No source compares foot sliding between the three methods, and two failure reports seen in search results (feet under the floor, legs breaking) could not be traced to a post.

**Pilot T2-1.** Offline, on sampled HIYUKI clip data. Take interrupt pairs (attack recovery into jog, jog into a draw cut, a reaction into idle) at several source phases. Run crossfade, inertialization and dead blending with the same blend time. Measure the angular velocity jump at the switch, support-foot slide, foot sink below the floor, the remaining deviation after 0.4 s, and that authored event counts are unchanged. Then test whether Holden's cost ranks the entry frames. **Reject** a method that moves a contact or delays control. **Reject** the cost as an entry-frame rule if its rank correlation with the measured jump is below 0.6. Keep the crossfade if the differences cannot be seen at normal speed.

**Result of T2-1 (21/12/2026).** Run offline on four clips in HIYUKI's GLB (walk, idle, the iai draw performance, cheer): 6 interrupt pairs and 328 cases, with a 0.2 s blend and with the 0.1 s blend her cancel uses today. Each cell for 0.2 s is median / 90th percentile / worst.

| Measure | Crossfade | Inertialization | Dead blending |
|---|---:|---:|---:|
| Joint rate change across the switch (deg/s) | 186 / 672 / 830 | 148 / 348 / 468 | 101 / 192 / 236 |
| Peak kick of the correction (deg/s²) | 20 290 / 72 949 / 1 316 998 | 14 771 / 26 368 / 32 828 | 13 718 / 20 721 / 1 283 652 |
| Toe travel while the destination has that foot planted, both feet (mm) | 224 / 751 / 2623 | 230 / 577 / 1282 | 227 / 587 / 1382 |
| Sink below the floor (mm) | 3.0 / 19.6 / 109 | 1.4 / 11.1 / 123 | 1.9 / 10.7 / 130 |
| Growth of a joint's offset after the switch (deg) | 3.7 / 20.1 / 33.0 | 2.3 / 11.3 / 17.4 | 3.5 / 16.9 / 29.6 |

- **Feet are not decided by the blend method.** Toe travel is within 20 mm between the three methods in 223 of 328 cases, and the medians differ by 3 %. Every method sinks more than 100 mm in its worst case (the iai performance interrupted into a walk). A foot solve after the blend decides this; HIYUKI's combat rig already has one.
- **A per-frame shortest-arc blend can flip.** In 32 crossfade cases and 16 dead-blending cases the right upper arm kicks by more than 200 000 deg/s². In every one of them the two clips hold that joint 160–178° apart, so the shortest arc changes side during the blend. Inertialization fixes the offset once at the switch and had no such case.
- **The Hermite prototype lets the offset grow.** A joint's offset grows by up to 17.4° at 0.2 s and 36.7° at 0.1 s before it decays.
- **The transition cost does not rank entry frames here.** Its rank correlation with what was measured afterwards reaches 0.6 in 7 of 68 comparisons (highest 0.75; the guarded method below is counted too). By the rule set before the run it is rejected as an entry-frame rule on this data.
- At 0.1 s the order is the same and every method kicks harder: the median rate change across the switch is 474, 390 and 365 deg/s.

Limits. No render was reviewed, so "visible at normal speed" is not judged. The clips are the raw ones in the GLB, not the approved gait pack or the combat move set. Feet are measured at the toe joints, not on the sole mesh. Inertialization is the unguarded Hermite prototype the skill describes, and dead blending uses one fixed 0.1 s half-life rather than the author's per-joint fit. The cost uses the rotations of 22 body joints only.

**Follow-up on the combat kit (21/12/2026).** The same comparison on HIYUKI's baked combat motion: the 226 switches a player or an authored sequence can reach (chain windows, dodge windows, openers out of guard, returns to guard, sequence joins), with the six-frame window her rig uses. Her rig freezes the outgoing pose and fades it out, so that is the baseline. Median rate change of the fastest body joint across the switch, in deg/s:

| Switches | Frozen fade (today) | Inertialization | Guarded inertialization | Dead blending |
|---|---:|---:|---:|---:|
| Outgoing move still faster than 200 deg/s (136: chains and dodges) | 325 | 183 | 264 | 149 |
| Outgoing move slower than 60 deg/s (76: guard, move ends) | 30 | 111 | 323 | 26 |
| All 226 | 188 | 142 | 270 | 80 |

- **Each method loses a different side.** A frozen or faded source drops the rate the outgoing move still has. Inertialization carries that rate but shows the incoming move at full rate from its first frame, which costs it when the incoming move starts fast from a still pose. Dead blending carries the outgoing rate and eases the incoming move in, and had the smallest rate change in both groups.
- **A guard against offset growth is the wrong fix.** A guarded quintic (drop a rate that points away from the destination, shorten the window, never push) keeps the offset from growing at all, and its rate change is as large as the frozen fade or larger. Most of the growth measured above is the incoming move departing from a pose that is still catching up, not an overshoot.
- **The flip has a tested fix.** Keeping each joint on the side of the arc it took on the frame before removes every flip in the raw-clip study: 32 crossfade cases and 16 dead-blending cases at 0.2 s, 24 and 17 at 0.1 s, all to 0. Daniel Holden [describes the same failure and the same fix](https://theorangeduck.com/page/dead-blending) for dead blending, which makes this the second case the decision table asks for.
- **The combat kit has no flip today, and one narrow margin.** No reachable switch changes side inside the six frames. Four come within 30° of opposite: the heavy chop (H1) cancelled into the right dodge (ER) at frames 59–62 leaves the left hand 168° to 151° from the pose it blends into.

Limits of the follow-up: rotations of 22 body joints only. The rig's foot and grip solve, its finger rules and the root travel are not included, and no render was reviewed.

**Decision (21/12/2026).** HIYUKI's cancel blend is not changed: a runtime change needs a paired render at normal speed first, and hit timing, cancel windows and hit-stop stay with gameplay. Recorded for her: dead blending is the candidate to render against the frozen fade on chain and dodge cancels, and the H1 into ER left hand is the switch to watch if either clip is re-authored. Into the skill, in [its section on switching clips](../../.agents/skills/aaa-combat-animation/references/continuity.md): choose the method by which side is moving at the switch, check joints close to opposite before any per-frame blend, keep the arc side, do not expect the blend to fix feet, and do not rank entry frames by the transition cost alone.

```powershell
node .agents/skills/aaa-combat-animation/scripts/test-blend.mjs
node projects/studio-demo/pipelines/hiyuki-iai/blend-study.mjs work/x-research/claude/t2-1 0.2
node projects/studio-demo/pipelines/hiyuki-combat/cancel-blend.mjs work/x-research/claude/t2-1
```

[The blend methods and measurements](../../.agents/skills/aaa-combat-animation/scripts/blend.mjs) are pure functions with [their own checks](../../.agents/skills/aaa-combat-animation/scripts/test-blend.mjs). [The raw-clip study](../../projects/studio-demo/pipelines/hiyuki-iai/blend-study.mjs) and [the combat-kit study](../../projects/studio-demo/pipelines/hiyuki-combat/cancel-blend.mjs) each write a table and a JSON file.

### Question 2 · Do hair, skirt and sash stay stable?

| Source | What the author states | Limit |
|---|---|---|
| まじかる☆しげぽん, [13/05/2020](https://x.com/m_sigepon/status/1260541960181280770) | Setting the spring-bone centre stops chains from going wild when the avatar travels through the world. | The default stays world space; neither project solver uses a centre today. |
| すのー, [22/04/2020](https://x.com/snow_mil/status/1252984489476669440) | Colliders push bones, so the mesh between two bones still passes through. | Matches the code: only chain tips are tested. |
| kano_kenaz, [01/06/2024](https://x.com/kano_kenaz/status/1796754383289417848) | Sway grows at lower frame rates, and a stall or freeze makes chains jump. | Hearsay by the author's own account. The skill already names a 30/60/120 Hz test but gives no pass value. |
| Iker J. de los Mozos, [23/09/2025](https://x.com/soyposmoderno/status/1970622806061932905) | Simulation should reinforce the animator's pose and be blended back per region. | Full cloth simulation is out of scope; only the per-bone blend idea is kept. |
| 安田現象, [06/04/2020](https://x.com/gensho_yasuda/status/1247109690871271425) | Keys all secondary motion by hand, because simulation breaks on directed motion and ends up baked and edited anyway. | Counter-example: Live2D, [01/12/2017](https://x.com/Live2D/status/936498710153797633), simulate, bake, then hand-edit. Two opinions, so this is a starting rule to test. |

Parked: シドウミツキ, [01/12/2020](https://x.com/V_sdmk/status/1333708367412424706) (thread body could not be read). Dropped: tips that only exist in VRChat PhysBones, tool advertising, showcases.

**Pilot T2-2.** One fixed body path (fast dash, two-frame stop, fast turn, teleport) through both solvers at 30, 60 and 120 Hz. Report per chain the peak tip excursion on the teleport frame, the settle time to 2 cm, the RMS difference between rates, and penetration counted along chain segments rather than at tips only. **Reject** the centre-space advice if the existing carry and re-seed logic already keeps the teleport excursion within the settle tolerance. For HIYUKI, record which baked chains would have failed these checks if simulated; that decides bake or simulate per chain.

**Result of T2-2 (21/12/2026), re-aimed at HIYUKI.** She has no runtime solver. Track 1 has since covered frame rate, centre space and teleport on a point-chain control, and relative tip motion in her gait and sword-skill clips ([section above](#secondary-motion-and-inertia)); segment penetration is still untested. This pilot takes what that leaves open: her 16 combat clips and the 226 reachable switches between them. The measure is the skill's jump test, the second difference of a tip's position over three 60 Hz frames, on her 13 chain tips (7 hair, 2 ribbon, 4 cape).

- **The jump test needs a control, and with one her bakes pass.** The same tip carried rigidly by the body (chain joints frozen at the clip's first frame) jumps more than the baked tip in all 15 moves: the worst baked cape tip per move is 14 to 181 mm, the same tip carried rigidly 55 to 484 mm. In the guard stance nothing moves and both stay under 2 mm. The largest baked value, 181 mm in the closing spin (S1), sits under 257 mm for the rigid tip. Without the control those numbers read as faults.
- **The switches add almost nothing.** With today's blend (chains fade with the body over six frames) a tip jumps more than 20 mm beyond what the two clips do alone in 8 of 226 switches. All eight are the rising cut (A2) cancelled into a side dodge at frames 27–28: cape tips reach 50–64 mm where the clips alone reach 15–27 mm.
- **A blend of their own makes baked chains worse.** Giving only the chain joints a longer window or a carried rate, while the body keeps its six-frame fade, raises those 8 switches to between 43 and 132, with cape tips up to 250–449 mm. Baked chain rotations fit the body pose they were baked with. Her cape hangs from the upper arms and its keys cancel arm motion, so on another schedule it swings with arms it was not solved for.

Limits: joint tips only, not the cape mesh; positions are relative to the hips' rest position, so root travel is excluded. No render was reviewed.

**Decision (21/12/2026).** Into the skill: [the jump test](../../.agents/skills/aaa-combat-animation/references/acting.md) is read against what the carrier alone does and, across a switch, against the two clips alone; [the section on switching clips](../../.agents/skills/aaa-combat-animation/references/continuity.md) says to switch baked chains with the body. Recorded for HIYUKI: A2 into a side dodge is the only switch that adds a cape jump. Hand-keyed versus simulated-then-edited secondary motion (安田現象 against Live2D) is not decided by this data.

```powershell
node projects/studio-demo/pipelines/hiyuki-combat/chain-switch.mjs work/x-research/claude/t2-2
```

### Question 3 · How is one stroke timed inside?

| Source | What the author states | Limit |
|---|---|---|
| ねこまたや, [18/02/2021](https://x.com/info_nekomataya/status/1362304602415067136) and [the spacing chart](https://x.com/info_nekomataya/status/1362419662026207235) | A hold (タメ) is a dwell between motions; spacing (ツメ) is how the travel is divided. Four patterns: even, both ends, late, early. | 千葉高雪, [20/02/2021](https://x.com/takayuki_chiba/status/1362976581191303168), uses the two words differently. The terms are disputed; the measurable parts are not. |
| Black Beard Design Studio, [13/06/2025](https://x.com/BlackBeardDS/status/1933404874299093497), with the linked article | Game motion often shortens the wind-up for light attacks, dodges and jumps, and pays for it with stronger key poses, a stronger impact pose and a longer follow-through. | No frame counts. The article also warns that enemy attacks become unreadable. |
| Richmond Lee, 04/05/2021, [first frame](https://x.com/Richmond_Lee/status/1389662246477783041) and [the hold](https://x.com/Richmond_Lee/status/1389662252005937154) | In one 2D fighting-game attack the first frame lasts 0.02 s and the wind-up pose is held longest, 0.07 s. | 2D sprite timing, and the rest of the thread could not be read. Use the pattern, not the values. |
| ニカイドウレンジ, [30/04/2020](https://x.com/R_Nikaido/status/1255864975337254914) | After a hit-stop of N frames, skip N later frames so the attack does not end late. | Hit-stop belongs to gameplay. Hand-off note only. |
| Jason de Heras, 22/04/2021, [part 1](https://x.com/jasondeheras/status/1385103490670731272) and [part 2](https://x.com/jasondeheras/status/1385104062157254660) | Hit pause is chosen per stroke and affects attacker and victim. | Design context; no values adopted. |

Parked: Masahiro Emoto, [26/01/2024](https://x.com/masahiroemotion/status/1750763554020659317) (the claim is in an image), and stepped playback on twos or threes, which is a style decision for the user. No source gives frame counts for a 3D sword wind-up.

**Pilot T2-3.** Build a spacing and dwell descriptor from the same rows track 1 already captures (`frame`, `tip`, `root`): tip travel per frame, runs of frames below 10 % of peak speed, where the longest run sits, and one of the four spacing labels. Run it on strokes the user approved and on strokes the user rejected. **If it does not separate them, drop all five sources.** Hit timing, cancel windows and hit-stop values stay read-only; anything found about them goes to gameplay as a note.

**Result of T2-3 (21/12/2026).** No HIYUKI stroke is on record as rejected, so the planned test (separate approved from rejected strokes) could not run. In its place the descriptor had to pass tip paths with known timing, separate the kit's heavy moves from its light ones, and show a difference against a reference performance on the same rig. It did all three. The swing is the run of frames above 10 % of the peak tip speed; frames are at 60 Hz.

| Stroke | Hit frame | Peak frame | Peak tip speed (m/s) | Held before release | To peak | Peak to rest | Spacing |
|---|---:|---:|---:|---:|---:|---:|---|
| A1 · sweep | 16 | 17 | 28.1 | 1 | 7 | 3 | even |
| A2 · rising cut | 13 | 12 | 28.1 | 1 | 5 | 7 | slow both ends |
| A3 · low cut | 25 | 27 | 24.4 | 1 | 11 | 6 | slow both ends |
| H1 · heavy chop | 40 | 38 | 32.4 | 15 | 7 | 5 | slow start |
| C1 · one-hand counter | 15 | 14 | 23.7 | 1 | 5 | 5 | even |
| S1 · closing spin | 24 | 22 | 42.2 | 0 | 21 | 6 | slow start, swing starts on the first frame |
| S2 · diagonal chop | 26 | 28 | 23.5 | 1 | 12 | 3 | slow both ends |
| J1 · leaping chop | 40 | 38 | 33.7 | 10 | 6 | 8 | slow both ends |
| J2 · leaping return | 30 | 28 | 26.7 | 1 | 8 | 9 | slow both ends |
| Iai clip, final cut | – | 175 | 36.1 | 12 | 6 | 17 | slow end |
| Iai clip, three earlier strokes | – | 47, 86, 125 | 13.2–14.7 | 1–3 | 2–24 | 8–20 | slow both ends |

- **Only the two heaviest moves hold before release.** H1 holds 15 frames and J1 10; the other seven strokes hold 0 or 1. The iai clip's final cut holds 12. This is the pattern Richmond Lee times in 2D, and it separates the kit's weight classes as authored.
- **The kit's blades stop two to three times sooner than the reference.** Tips fall below a tenth of their peak speed 3 to 9 frames after the peak (median 6); the iai strokes take 8 to 20 (median 16). A1 and S2 fall below that line in 3 frames from 28 and 24 m/s; round 2 below shows A1 does not stop there. Whether that is the intended snap or a missing follow-through is a direction call; Black Beard Design Studio's note says a short wind-up is paid for with a longer follow-through.
- **Every tip speed peak sits within 2 frames of its hit frame.** Nothing here asks for a change to hit timing.
- The four spacing labels were all produced, but two sets of 9 and 4 strokes cannot say which label reads better.

Limits: tip positions are in the character's own space without runtime travel. The reference is one mocap-based performance with one clear cut; it was not made for cancels. No render was reviewed and no stroke was retimed.

**Decision (21/12/2026).** The five sources stay as questions to ask of a stroke, not as numbers. [The stroke descriptor](../../.agents/skills/aaa-combat-animation/scripts/stroke.mjs) and [its checks](../../.agents/skills/aaa-combat-animation/scripts/test-stroke.mjs) go into the skill's [pose blocking](../../.agents/skills/aaa-combat-animation/references/choreography.md). HIYUKI's kit is not retimed. Recorded for her: A1 and S2 are the strokes to look at first if follow-through is reviewed, and S1 has no still pose before its swing.

```powershell
node .agents/skills/aaa-combat-animation/scripts/test-stroke.mjs
node projects/studio-demo/pipelines/hiyuki-combat/stroke-study.mjs work/x-research/claude/t2-3
```

**Round 2 (21/12/2026) · how a stroke ends.** A second reading pass looked for what animators say about the end of an attack. Kept, all read as text:

| Source | What it says | Limit |
|---|---|---|
| [Richmond Lee](https://x.com/Richmond_Lee/status/1389663024584151043), a heavy punch drawing by drawing | The fastest drawing comes right before the full extension, which is held; three slower settle drawings follow, then a held pose where the arms reverse, then the return. | 2D, no weapon, a heavy attack. The drawings were not viewed. |
| [Richmond Lee](https://x.com/Richmond_Lee/status/1431687391601778689), a 2D intro | A controlled strike goes barely past its impact pose; the body then holds still while hair and cloth carry the follow-through. | Not a cancellable attack. |
| [Yudou](https://x.com/Yudou/status/1492213645530521600), pixel animator | Quick moves pass their end position and come back. | No amount given; disagrees with the row above. |
| [Jason de Heras](https://x.com/jasondeheras/status/1358654467898417152), combat designer | Cancel rules are set against the hit frames, so the part after them can be cut. | His own tests of two shipped games. |
| [Jonathan Cooper](https://x.com/GameAnim/status/983012396166856704) relaying Takahisa Taura | Response is tuned with each animation's cancel timing and start-up (about 10 frames to the hit in one attack). | One attack in one game. |

No source gives a tip speed, an overshoot distance or a settle count for a 3D sword at 60 Hz, and none calls a short stop a fault. Each expects something to continue after it. [stroke-end.mjs](../../projects/studio-demo/pipelines/hiyuki-combat/stroke-end.mjs) asks that of her nine strokes.

- **Correction to round 1: A1 does not stop.** Its tip is under a tenth of the peak for one frame (9 %) and is back at 39 % two frames later, heading the other way. A2 and C1 do the same and carry on forward. Two of the four reference strokes in the iai clip also turn within one frame. The count "3 frames from peak to rest" hangs on the 10 % line: sampling the tip relative to the hips turned A1's 3 into 18. Read a short stop from the speed profile after the peak, not from one count.
- **Every stop is a moving hold.** The tip stays under 10 % for 1 frame in A1, A2 and C1, 3 in S2, J1 and J2, 7 in S1, 11 in A3 and 13 in H1. In none of those frames is it under 2 %: it drifts 28 to 381 mm.
- **Little overshoot.** The tip runs past the place where its stop ends by 96 mm in H1, 59 in A3, 51 in S2, 32 in A2 and under 8 mm in the other five.
- **Hair and cape never stop with the blade.** Three frames after the swing ends the fastest cape tip is still at 13 to 91 % of its own peak in eight strokes, and a group takes 19 to 29 frames to fall under a tenth. The exceptions are S1 (cape at 7 %, hair quiet after 5 frames) and H1's hair (7 frames).
- **Nothing cuts a swing.** The earliest chain or dodge comes 4 to 17 frames after the swing ends, with the tip at 3 to 30 % of its peak, and always after the hit frame. The hit comes 13 to 40 frames into the move (A2 13, C1 15, A1 16).
- Frames after the swing over frames of the swing run from 0.86 (S1) to 2.69 (H1); the punch in the first row works out at about 1.4. A reference point only.

Limits: the same tip data as round 1, no render, and no stroke the user rejected to compare with. The cape and hair shares are against each tip's own peak in that clip.

**Decision (21/12/2026).** `settle` and `arc` join [the stroke descriptor](../../.agents/skills/aaa-combat-animation/scripts/stroke.mjs), and the skill's [pose blocking](../../.agents/skills/aaa-combat-animation/references/choreography.md) now reads the end of a stroke in four parts: the speed profile after the peak, the length of the stop and what follows it, whether hair and cloth still move, and the tip speed at the earliest cut. The kit is not retimed. Recorded for HIYUKI, replacing the round 1 note: A1, A2 and C1 have no held end pose; a hold of a few frames on a copy, with hit frame and gates unchanged, is the version to render beside them.

```powershell
node projects/studio-demo/pipelines/hiyuki-combat/stroke-end.mjs work/x-research/claude/t2-3
```

**Round 2 (21/12/2026) · the fastest frames of a swing.** A third pass asked how a swing stays readable when the tip travels half a metre in a frame. Kept, read as text:

| Source | What it says | Limit |
|---|---|---|
| [Avery Adams](https://x.com/Adams_Animator/status/1783843473465991434), gameplay animator | A weapon trail lets an attack travel further per frame; it does the job of a smear. | The clip was not viewed. |
| [Blockbench](https://x.com/blockbench/status/1616060074031517696), a tool maker's tips | The largest part of an attack may pass in one or two frames if the eases are long; without motion blur, stretch the object along its motion. | Not a studio animator; frame rate not stated. |
| [Dan Root](https://x.com/DanRoot_VGAS/status/1651209384469381122) | A smear must stay between the two frames it stands in for. | Stated for 2D. |
| [Robert Morrison](https://x.com/RobertAnim8er/status/1652780167671033856), cinematic animator | 60 frames a second is often 30 keyed and the rest interpolated, which adds no detail and can change spacing. | Describes studio practice, not a rule. |

No verified post says where the fastest frame belongs against the hit frame, or how the hand's path should relate to the tip's. `arc` in the stroke descriptor measures the path of each swing.

- **Her arcs are clean.** Seven of the nine kit swings never bend the other way; H1 and J1 do once. The direction of travel changes by at most 21 to 34° between frames (62° in J2).
- **Steps are large and spread out.** The tip moves up to 0.40 to 0.74 m in one frame and the blade turns up to 21 to 38°. The largest step is 8 to 17 % of the swing's travel and the largest two together 17 to 32 %, so the travel is not packed into one or two frames.
- **Every long frame has a trail.** Frames where the tip moves more than half the blade length number 0 (S2) to 7 (S1) per stroke, and all lie inside the kit's trail window.
- **The trail joins frames with straight lines.** A straight join cuts 20 to 48 mm inside the arc at these steps, and [the ribbon](../../projects/studio-demo/content/effects/hiyuki-combat/effects.mjs) places its points by straight interpolation between frame samples. This is a note for the effects work; nothing was changed.
- **The blade turns about the hand.** The tip travels 2.7 to 4.6 times as far as the hand in the kit and 1.0 to 1.8 times in the iai clip, where the arm carries the blade. No source gives a rule for this.
- **The reference is keyed at 30 Hz.** The iai clip's keys are 33.3 ms apart, and its steps come in pairs (pattern 1.8 to 9.1, against 1.0 to 1.6 in the kit). Sampled at 60 Hz every second frame is an in-between, so its peak frames are known to within a frame and round 1's comparison with it carries that slack.

Limits: the 20 to 48 mm is the sagitta estimated from three consecutive samples, not a measured trail. Readability against the camera was not tested here; track 1's sightline tools cover it. No smear or stretched blade exists to test Dan Root's rule on.

**Decision (21/12/2026).** The skill's [pose blocking](../../.agents/skills/aaa-combat-animation/references/choreography.md) reads the swing itself with `arc`: bends, largest step, long frames against the trail window, the straight-join error to hand to effects, and the key rate of any reference. Recorded for HIYUKI: the ribbon's straight joins are a candidate for the effects work, and the iai clip is a 30 Hz reference.

### Question 4 · Does the idle face read as alive?

| Source | What the author states | Limit |
|---|---|---|
| TOAnimate, [18/04/2022](https://x.com/TOAnimate_/status/1515909810834837507) | An eye dart takes about one frame; vary timing and distance; the lids follow the cornea. | Feature-film framing; values need checking at game camera distance. |
| PT_CROW, [15/01/2022](https://x.com/PT_CROW/status/1482333361037524992) | In a head turn the eyes move first and one blink falls mid-turn. | Order only, no lag value. |
| gend_VR, [28/02/2019](https://x.com/gend_VR/status/1101090589527793664) | A blink that overlaps an expression is cancelled after 0.1 s and stays off while the expression holds. | One tool's behaviour, but it is deterministic and cheap to check. |
| hinzka, [21/02/2021](https://x.com/hinzka/status/1363277481130610691) | The iris can pierce the lid in a blink; the fix must cover every eye-closing clip. | Extends a check the skill already names. |
| 平松禎史, [28/07/2024](https://x.com/Hiramatz/status/1817468189451960410) | Blinking is performance and should vary; not blinking can show tension. | Only the interval-variation part can be measured. |
| telbo2_design, [16/05/2025](https://x.com/telbo2_design/status/1923376186505249032), and enu_001, [06/12/2023](https://x.com/enu_001/status/1732240308279386336) | Automatic eye motion of ±10° looks unsettled; about ±3° and a lower rate calm it. | VRChat-specific and low confidence. A starting bound to test. |

No source gives blink frame counts, a double-blink rate, a breathing period or a way to hide an idle loop seam for a 3D character. Repeated searches returned the same 2D, VRChat and AI-video posts.

**Pilot T2-4.** Sample the lid morphs while the automatic blink runs over an eye-narrowing expression and a wink. **Fail** if the lid sum exceeds 1.0 or the lids reopen while the expression holds them shut. Then check eye-before-head order in the existing turns and the spread of blink intervals. This runs on the display-stand driver, the only place a blink is produced today. Lowest priority of the four.

**Result of T2-4 (21/12/2026), re-aimed at HIYUKI.** The display-stand driver belongs to another character, so it was not run. HIYUKI's blinks, expressions and eye turns are baked into her 20 packed performance and gait clips (60 Hz), and those were measured.

- **Lid closing has to be measured on the mesh.** The planned test added eye-shape weights. It flags 6 clips (sums of 1.07 to 1.28). Measured as the gap between paired upper-lid and lower-lid vertices, with the full blink as "closed", only 3 clips push the lids past each other: An tâm by 7 % for 10 frames, Bí mật and Hẹn gặp lại by 3 % during the wink. The three clips at 1.28 never pass 1.00, because a relaxed eye at full weight closes 7 % of the gap and a surprised eye opens it by 32 %. The smiling blink closes the eye fully by raising the lower lid, which an upper-lid measure reads as 74 %.
- **Blinks.** 30 blinks, one per 3.2 s of clip. Closing takes 50–683 ms (median 100), the hold 50–300 ms (median 83), reopening 83–683 ms (median 133). Reopening is slower than closing in 16 of 30. Gaps inside a clip run 1.2–4.7 s with none under 1 s, so there is no double blink anywhere. The three loops repeat one fixed schedule every 3.2 to 12.3 s.
- **Eyes glide more than they dart.** 37 eye movements in 13 clips: median 6°, median 117 ms, median peak 52 deg/s. Four finish within 50 ms, the length TOAnimate gives for a dart. The eye turns up to 25° from rest (Liếc nhìn), and nine clips pass the ±10° that the VRChat posts call unsettled, so that bound does not describe authored acting.
- **Eyes lead the head in 3 of 8 turns.** In 3 they start after it, in 2 nothing moves within a third of a second, and a blink falls inside 2 turns. PT_CROW's order is a choice this set makes less than half the time.

Limits: one character and baked data, so nothing is said about a runtime blink driver. The iris-through-lid fault (hinzka) needs the eye mesh against the lid and was not measured. The 3–7 % lid overlap is under a millimetre on a 10 mm blink and was not looked at in a render. Eye movement is taken on the left eye bone.

**Decision (21/12/2026).** Into the skill's [facial acting section](../../.agents/skills/aaa-combat-animation/references/continuity.md): measure lid closing on the mesh, time each blink in three parts, list eye movements by size and length, and record the eye and blink order of each head turn. The sources stay questions to ask of a performance. No HIYUKI clip is changed. Recorded for her: An tâm, Bí mật and Hẹn gặp lại are the three clips to look at for lid overlap, and her eye movements are candidates for a shorter, dart-like version if the acting is revised.

```powershell
node projects/studio-demo/pipelines/hiyuki-iai/face-study.mjs work/x-research/claude/t2-4
```

**Round 2 (21/12/2026) · eye movements and the shape of a blink.** A second pass looked for frame counts. X has few: the only numbers are in two blogs reached from [a Sega motion animator's post](https://x.com/tsubaki995/status/1933000085228621825), [Ryo Wakasugi's note on eye darts](https://ryowaks.com/quicktips-eye-darts/) and [an attendee's notes of a master class by the Pixar animator Michal Makarewicz](https://inopoa.com/animation-master-class-01/). The second is second-hand, and neither states its frame rate; 24 per second is assumed below.

| Source | What it says | Limit |
|---|---|---|
| The two blogs | A tiny dart takes 1 frame (42 ms), a slightly larger one 2 to 3 (83–125 ms), a large eye move 5 to 6 (208–250 ms). Darts move directly and the lids move with them. The closed pose of a blink lasts 1 or 2 frames and the lid eases into the open pose. 7 to 15 blinks a minute. | Feature film, realistic eyes, no sizes in degrees. |
| [紬](https://x.com/tsubaki995/status/1934554884197797889), Sega motion team | Copy the gaze keys onto the lid and scale them: the lid moves on the same frames as the eye. | No number. |
| [Mike Safianoff](https://x.com/mslackinoff/status/1340002629586460673), feature animator | The whole socket moves with a dart. | Shown in a video that was not viewed. |
| [ゼロ](https://x.com/zer0_base/status/1976215567922233469), hobbyist | Open, closed, half, open: no in-between on the way down, one on the way up. Vary the holds. | 2D portrait, own method. |
| [Etherington Brothers](https://x.com/EtheringtonBros/status/2041827962190737590) on another artist's clip | The eyes change direction while the lids are closed. | Commentary on a clip that was not viewed. |

Nothing verified covers overshoot, an offset between the two eyes, how many frames the eyes lead the head, or large anime irises. The face study was extended with a test for each row.

- **Correction to round 1: blink timing.** Round 1 timed closing from the first frame the lid moved, which counted expressions easing in before the blink (up to 683 ms). Timed between a tenth and nine tenths of the lid's travel, and with 5 smiles that close the eyes set apart, the 25 plain blinks close in a median 55 ms (37–161), stay shut 83 ms (50–217) and reopen in 77 ms (55–162). Reopening is the longer side in 18 of 25. The smiles close in 78 ms, hold 167 ms and reopen in 115 ms.
- **The reopening is close to a straight ramp.** The first half of the travel takes 0.42 of the time and the last fifth 0.33 (a ramp gives 0.50 and 0.20), so there is a mild ease into the open pose. The hold varies (spread 0.57 of its mean) and so do the gaps (0.35). The two lids never differ.
- **Length follows size, and only the small movements are slow.** Rank correlation 0.81 over 37 movements. The smallest third (1.0–4.3°) takes a median 100 ms, the middle third (4.5–9.6°) 117 ms and the largest (9.9–33.3°) 167 ms. Against the blogs the middle and large ones fit and the small ones take more than twice the one film frame. This replaces round 1's "eyes glide".
- **Movements are direct.** Peak speed over mean speed has a median of 1.13 (1 for a ramp, 1.5 for a smoothstep) and 4 of 37 run more than a tenth past their end, by about a degree.
- **The lids do not follow the eyes.** Her clips drive no lid shape from the gaze. Of 6 up or down movements of 2° or more outside a blink, the lid gap changes in 3, each time because an expression changes on the same frames. This is a gap in the rig's controls before it is a fault in the acting.
- **Blinks sit on eye movements more than chance.** 11 of 30 touch one, against 6.2 if they fell anywhere in their clip. Two of the 8 movements of 10° or more are made under closed lids.
- 18.5 blinks per minute of clip, above the 7 to 15 of the notes; these are short acting beats, so the rate says little about an idle.

Limits: 37 movements on one eye bone, two of them counted twice because the walk appears in two clips. A movement is a run above 30 deg/s, so slow starts and ends are cut. Whether a lid that follows the gaze reads better on a painted iris was not rendered.

**Decision (21/12/2026).** The skill's [facial acting section](../../.agents/skills/aaa-combat-animation/references/continuity.md) now times a blink on the lid's own travel with closed-eye expressions set apart, reads the length of an eye movement against its size, asks whether the lids follow, and compares blinks on gaze shifts with chance. No clip is changed. Recorded for HIYUKI: no lid control follows her gaze, and her small eye movements take about 100 ms.

### Order and ownership

All four pilots ran offline on HIYUKI only, changed no playable asset, used no paid service and needed no build. On 2026-12-21 the user asked for the research and the skill upgrade to continue without stopping, so each skill change was committed on its own with its evidence above. Track 2 changed `continuity.md`, `runtime.md`, `acting.md`, `choreography.md` and `tool-recipes.md` and added `blend.mjs` and `stroke.mjs` with their checks. It did not edit the files track 1 owns (`mechanics.md`, `direction.md`, `gait.md`, `selection.md`, `visual-loop.md`, `secondary-motion.md`, `SKILL.md`).

Open after track 2, all needing a render or a direction call: dead blending against the frozen fade on chain and dodge cancels; a held end pose on A1, A2 and C1; a trail that follows the arc between frames; the lid overlap in three acting clips; shorter small eye movements and lids that follow the gaze; segment penetration of cape and hair.
