# Researching posts on X to upgrade the animation skill

**Experiments A–E run on 2026-12-21 · asset baseline `ab61dc5` · test character HIYUKI.** The user approved carrying out all five parts to upgrade the [animation skill](../../.agents/skills/aaa-combat-animation/SKILL.md). Checking tools and guidance have been added. Keep the [00–21 workflow](../../.agents/skills/aaa-combat-animation/references/workflow.md), the acting, the Studio and the gameplay as they are.

## Intersections between HIYUKI's hair, cape strips and body

**Decision.** A [procedure for checking intersections](../../.agents/skills/aaa-combat-animation/references/cloth-collision.md) was added to the skill. The six clips, the model, the Studio, the strike timing and the effects stay as they are. Re-check first Hỏa Luân F67–70 at the thigh area and the jog F82–90 at the hair tail on the side of the left cape strip. Geometric intersections were found. The clean images from two jog angles and from the R1 angle at landing are not enough to judge whether this is a fault that must be fixed in the shot right away.

### Choosing the method

- In [the post on Sync Bone](https://x.com/pafuhana1213/status/2009065463192650056), Pafuhana presents a way to handle legs passing through a skirt. [The author's documentation](https://pafuhana1213.github.io/KawaiiPhysics-Portal/docs/features/sync-bone) describes passing the offset of a driving bone on to a secondary chain. [An earlier post on per-pair constraints](https://x.com/pafuhana1213/status/1755599549337633205) and [a write-up](https://gamemakers.jp/article/2024_02_12_60610/) help tell chain stretching apart from intersection. The text was checked through FxTwitter. Treat these only as options to try once the cause is known.
- [Magica Cloth](https://magicasoft.jp/en/mc2_collision_setup/) states the limits of checking only representative points on the mesh. [Its documentation on collision between two layers](https://magicasoft.jp/en/mc2_selfcollision/) helps separate hair–cape from cape–body. [Baraff, Witkin and Kass](https://graphics.pixar.com/library/UntanglingCloth/paper.pdf) analyze intersections in body regions that are pinched together. [Bridson, Fedkiw and Anderson](https://www.cs.ubc.ca/~rbridson/docs/cloth2002.pdf) consider collisions over the time interval between two states. The local check below samples discretely and does not implement the authors' solvers.

### Scope and how to read it

Uses the same four source files and hashes as the inertia study below. [The input loader](../../pipelines/hiyuki-iai/study-input.mjs) splices in the walk motion, gives each clip its own UUID as the Studio does, and applies fitCollar and fitGrip in the right cases. For the collision check it also takes the expression weights from the gait pack. Everything is computed after deformation in one shared coordinate frame. The forward travel shared by the two objects is removed when measuring intersections. The first trial run was rejected because the mixer's cache reused the walk clip when the UUIDs were empty. The tool now confirms each clip's identity and plays back in reverse order.

[A sweep of 32 pairs](../../pipelines/hiyuki-iai/contact-study.mjs) covers the eight meshes Spring 01–08 against the two meshes Body and Head, plus the four hair meshes 01–04 against the two cape strips 07–08. Body includes the one-piece outfit. Fixed hair as a collision source, hair self-intersection, the two cape strips against each other, the sword, the scabbard and the floor are not considered. Each triangle is assigned to the bone with the largest summed weight over its three vertices. The part near the root is kept separate in the data. The table only counts source faces driven by the second bone onward. Hair–cape uses the hair as source and the whole cape strip as target. The `freshMm` field only sums source faces that do not cut the target group at all in the rest pose. A face that already intersects in the rest pose can still cause a new problem.

| Clip | Samples at 60 Hz | Hair–body | Cape–body | Hair–cape | Ribbon–body |
|---|---:|---:|---:|---:|---:|
| Walk | 673 | 670 | 0 | 192 | 0 |
| Jog | 169 | 169 | 0 | 169 | 0 |
| Walk → run → walk | 393 | 390 | 0 | 226 | 0 |
| Lôi Giáng | 417 | 417 | 372 | 258 | 39 |
| Ảnh Liệt | 452 | 452 | 409 | 334 | 0 |
| Hỏa Luân | 252 | 252 | 246 | 205 | 0 |

Each cell counts the samples with at least one transverse crossing, the end-of-loop sample included. In total 2,356 poses plus one separate rest pose. [The tool](../../.agents/skills/aaa-combat-animation/scripts/surface-crossings.mjs) filters with a bounding volume hierarchy, cuts each of the two triangles with the other's plane, then takes the overlap of the two segments. Coplanar contact, edge touching, degenerate faces and cases that do not exceed the 0.0001 mm tolerance are dropped. A layer lying entirely inside another object may not cut its boundary. The total length per triangle pair also adds up overlapping layers. Do not use this quantity to infer depth, area or the number of visible faults, or to compare severity between kinds of mesh.

### Controls and viewing angles

- **Walk and jog.** The hair–body intersections in the three locomotion clips are at the two sidelocks. The hair tail can still cut a cape strip even when it does not cut the body. The rest pose has no hair–cape intersection. At F86 of the jog, triangle 5458 on Spring 01 and triangle 109 on Spring 08 cut each other along a segment 25.48 mm long. From the front and side cameras of [the locomotion test view](../../pipelines/hiyuki-iai/gait-view.mjs), rays reach about 0.6% and 4.3% of the total hair–cape intersection length. At F87.5 the total length is larger, but the share from the side angle falls to 2.5%.
- **Landing and turning.** For Hỏa Luân, the share of the cape–body intersection line that is not occluded from the hoa-film angle is 9.4% at F67, 1.7% at F68 and 15.3% at F70. At F70 there is a 34.91 mm segment between face 561 of the right cape strip and face 3109 in the right thigh area. In the same clip, the total hair–body intersection is largest at F41. For Lôi Giáng and Ảnh Liệt, look first at the cape–body and hair–body mark pairs F233/F235 and F290/F292 respectively, on the 60 Hz time grid.
- **Occlusion.** [The ray test](../../pipelines/hiyuki-iai/contact-visibility.mjs) splits each segment evenly into three parts and tests the midpoint of each part, cross-checked against a single sample. Shares are computed by 3D length. The 13 character meshes, fixed hair included, are treated as opaque two-sided occluders; the sword, the floor, effects and any occlusion closer than 0.01 mm are ignored. The R1 camera matrix was checked against the hips, the head and both upper arms to within 0.1 mm. The result is not a pixel share and does not confirm that the fault can be noticed.
- **Re-check.** [The replay](../../pipelines/hiyuki-iai/contact-review.mjs) plays 85 whole-frame marks in reversed clip order and adds 183 between-frame marks at 240 Hz in six segments. With the tolerance raised tenfold, the per-group totals at the whole-frame marks differ by less than 0.041 mm. The Lôi Giáng cape–body peak within F228–240 moves from F233 to F230.25 with denser sampling. The check only covers the moments that were tested. [The geometry test](../../.agents/skills/aaa-combat-animation/scripts/test-surface-crossings.mjs) checks 4,800 triangle pairs against casting rays along the edges.

### Rerunning the measurement

Use Node 24 from the project root. The last argument of the occlusion command can be left out if only the two jog angles are needed. The R1 camera file was created in work by the earlier study and is not stored in Git.

```powershell
$out = "work/hiyuki-contact-$([guid]::NewGuid())"
node .agents/skills/aaa-combat-animation/scripts/test-surface-crossings.mjs
node pipelines/hiyuki-iai/contact-study.mjs $out
node pipelines/hiyuki-iai/contact-review.mjs $out
node pipelines/hiyuki-iai/contact-visibility.mjs $out work/hiyuki-research/capture/review.json
```

## Secondary motion and inertia on HIYUKI

**Decision.** [Measurement guidance](../../.agents/skills/aaa-combat-animation/references/secondary-motion.md) and [an analysis tool](../../.agents/skills/aaa-combat-animation/scripts/secondary-trace.mjs) were added to the skill for steps 06, 17, 18 and 20. The baked motion is kept on all six clips. Each clip has 68 rotation channels for 13 chains. Seven hair clumps and two ribbons are attached to the head. Four cape strips are attached to the two upper arms. The study uses the model whose SHA-256 starts with 06c131c7, acting pack 9f173152, gait pack 155405f3 and R1 pack 982116f2. No simulation is added to the Studio.

### Sources and scope

- [Juni Kodama](https://x.com/JuniKodama/status/1565025482315563008) groups hair by position and stresses checking anchor points in [a thread about VRoid](https://threadreaderapp.com/scrolly/1565025482315563008). This was compared with HIYUKI's actual bone hierarchy and weights. Do not assume long hair and ribbons need the same lag.
- [m_sigepon](https://x.com/m_sigepon/status/1260541960181280770) describes changing the centre of secondary motion while the avatar travels. [The VRM specification](https://github.com/vrm-c/vrm-specification/blob/master/specification/VRMC_springBone-1.0/README.md) explains the position history of chain tips and the centre coordinate space. The GLB in use only declares EXT_texture_webp. Do not infer from mesh names that VRM Spring Bone is running.
- [Pafuhana](https://x.com/pafuhana1213/status/1300454762542817280) combines Control Rig and KawaiiPhysics to limit legs passing through the skirt. [The project documentation](https://github.com/pafuhana1213/KawaiiPhysics) separates length preservation, angle limits and collision. This round measures length and tracks one mesh point; cloth penetration is not checked yet. The posts were checked through FxTwitter's public data. Videos on X are not used as a source of parameters.
- [Glenn Fiedler's fixed time step](https://gafferongames.com/post/fix_your_timestep/) guides the playback method. The measurements and experiments below are the project's own local application of it.

### Separating out the motion of the attachment bone

At each frame, keep the shape from the previous frame and carry it along with the anchor point and the rotation of the current attachment bone. Compare the actual position with that predicted position. The lengths of the vectors cannot be added directly, because the directions can oppose each other. Measure again with the same anchor point but with the arm or head direction replaced by the chest direction. Each chain has one fixed mesh vertex near its end with a weight of at least 0.5 on the last bone. This is a local control sample.

| Clip | Middle hair tail | Front left cape strip | Left ribbon |
|---|---:|---:|---:|
| Walk | 9.4 · F128 | 32.1 · F502 | 8.2 · F3 |
| Jog | 12.5 · F96 | 82.9 · F68 | 10.5 · F3 |
| Walk → run → walk | 12.5 · F124 | 95.3 · F264 | 10.5 · F199 |
| Lôi Giáng | 85.2 · F90 | 523.2 · F230 | 9.0 · F90 |
| Ảnh Liệt | 78.2 · F135 | 543.6 · F287 | 8.7 · F181 |
| Hỏa Luân | 94.9 · F68 | 613.0 · F67 | 11.6 · F68 |

Each cell gives the largest relative displacement of the chain tip (mm in 1/60 s) and the frame that ends the measured interval. Read each chain against its own length. The three example chains are about 779, 1,156 and 112 mm long respectively.

- **Speeding up and slowing down.** At F264 of the blended clip, the left cape strip moves 95.3 mm relative to the arm but only 4.7 mm relative to the chest direction. [The jog builder](../../pipelines/hiyuki-iai/gait-jog.mjs) keeps the hang direction when the arm angle changes. At F280 it moves 68.9 mm with the forward travel added, against 43.14 mm in the earlier in-place measurement. The two results belong to two frames of reference.
- **Dashing and spinning.** At F188 of Ảnh Liệt, the middle hair tail moves 1,373.1 mm in world space, but only 18.4 mm relative to the head. Do not use a world-space displacement threshold to conclude automatically that hair jerks.
- **Landing.** At F67 of Hỏa Luân, the left cape strip moves 449.7 mm in world space, 613.0 mm relative to the arm and 322.4 mm relative to the chest direction. Vertex 326 on Spring_08_cape_l moves 584.5 mm relative to the arm. This is the stretch to inspect by eye before fixing anything. At F68 the middle hair tail moves 94.9 mm relative to the head, and vertex 2906 on Spring_01_ponytail moves 95.7 mm. In Lôi Giáng, within the window F221–243, the peak of the displacement carried by the head is at F231 and the relative peak at F235, 66.7 ms apart. Do not treat this offset as a physical constant.

### Settling time and loop boundaries

The trial requires six consecutive intervals at 60 Hz in which the speed carried by the attachment bone is ≤ 0.6 m/s and the relative speed is ≤ 0.3 chain lengths per second. After F68 of Hỏa Luân, the left ribbon is confirmed at F85, the middle hair at F87 and the left cape strip at F91. For the hair, F82 is the first interval that meets the condition and F87 is when six intervals are complete, 317 ms after the mark. After F231 of Lôi Giáng, the same order is reached at F245, F249 and F253. When the factor is tightened from 0.3 to 0.2, the Lôi Giáng cape strip has not had enough time to settle by F267. These thresholds are for this experiment only.

The three looping clips have a relative position error at the boundary under 0.001 mm. For the front right cape strip in the jog, the one-sided velocity vector difference at the boundary is 1.227 m/s relative to the arm at 60 Hz and 0.947 m/s at 480 Hz. At 480 Hz, the difference relative to the chest direction is 0.307 m/s, and at the mesh vertex in world space it is 0.589 m/s. This is a signal to inspect the seam, not a confirmed visual fault. Sampling at 30, 60 and 120 Hz by seeking on the same clock gives identical positions at the shared times. Two independent runs gave eight byte-identical JSON files.

### Inertia control

Run [an independent point chain](../../pipelines/hiyuki-iai/inertia-control.mjs) with the anchor trajectory measured from the blended clip as its input. Use [settle](../../.agents/skills/aaa-combat-animation/scripts/motion-kit.mjs) at 120 Hz with a retention factor of 0.9 per step, and compare at the shared 30 Hz marks when playing at 30, 60 and 120 Hz. Create a 3 m origin jump along Z at F280. If the old history is kept, the largest error after subtracting the origin shift is 1,503 mm for the hair, 2,247 mm for the cape strip and 158 mm for the ribbon. If both the current and the previous states are shifted, or a centre that follows the forward travel is used, the error is under 0.0001 mm. This is a deliberate fault in the test model. The point chain has no force back to the rest shape, no angle limits and no collision. Do not use it as a direct replacement for approved motion.

Run from the project root with Node 24. [The input loader](../../pipelines/hiyuki-iai/secondary-study.mjs) uses the Studio packs directly and a new folder. A path to R1's **review.json** can also be passed after `$out` to check that the registration matches the images.

```powershell
$out = "work/hiyuki-inertia-$([guid]::NewGuid())"
node pipelines/hiyuki-iai/secondary-study.mjs $out
node pipelines/hiyuki-iai/inertia-control.mjs $out
node .agents/skills/aaa-combat-animation/scripts/test-secondary-trace.mjs
```

## Occlusion in Ảnh Liệt

**Decision after measuring.** Keep the camera, the poses and all six approved marks. Look at F228–231 first if the fifth strike needs to read more clearly. The result tells apart the armour covering part of the body at F201 from the armour covering the sword from F204. The visual review in the previous round did not separate these two cases.

**Additional sources.** [Jason de Heras](https://x.com/jasondeheras/status/1341627560505921538) mentions keeping both characters in view and keeping them from covering each other in [a list on melee combat](https://threadreaderapp.com/thread/1341627560505921538.html). [A post on the camera](https://x.com/jasondeheras/status/1385104062157254660) analyzes [changing the framing to accent the action](https://threadreaderapp.com/thread/1385104062157254660.html). From [Jude Morey](https://x.com/jude_morey/status/1581685116786864128), only [matching the camera between two environments](https://threadreaderapp.com/thread/1581685116786864128.html) is used. Aligning positions with Motion Warping stays on hold. Authors and post ids were confirmed through FxTwitter, and the text was read through Thread Reader. The measurement below was built by the project.

**Experiment.** Reuses the 126 clean images of F185–247 from two angles at 880 × 704, and the matrices recorded in the same frames. The camera position is recovered from the hips, then the projection of the joints is checked. The 40 blocks of [the armour](../../projects/studio-demo/content/effects/hiyuki-anh-liet/sentinel.mjs) are updated per frame. [Sight rays](https://threejs.org/docs/pages/Raycaster.html) go to 128 evenly spaced samples on screen, with the distance corrected for perspective. Four straight segments are measured separately: grip to sword tip, right shoulder to grip, hips to head, and the line between the two shoulders.

| Strike | Before the mark, move camera | At the mark, move camera | Before the mark, wide angle | At the mark, wide angle |
|---|---:|---:|---:|---:|
| F195 | 7.3% | 60.2% | 7.0% | 60.9% |
| F204 | 0% | 89.1% | 0% | 78.9% |
| F212 | 12.2% | 32.0% | 11.7% | 32.8% |
| F221 | 7.1% | 24.2% | 7.6% | 24.2% |
| F231 | 49.8% | 100% | 38.2% | 97.7% |
| F240 | 0% | 49.2% | 0% | 50.0% |

The share of the sword path covered by the armour before the mark is the total covered length divided by the total on-screen length from F−4 to F−1. No part of the sword path leaves the image in either measured angle. At F210 the sword is only 19.2 px long in the move camera even though the armour does not cover it; the angle between the sword axis and the sight ray is 9.1°. At F229 the armour covers 99.2% of the right-shoulder-to-grip segment in the move camera. At F231 it covers all 128 sword samples; at F232 no sample is covered.

**Changing one factor.** The move camera's path was rotated about the Y axis through the centre of the armour by −20°, −10°, 0°, +10° and +20°, keeping the lens, the timing and the poses. In the four frames before F212, the average sword length outside the armour rises from 26.6 to 52.7 px at −20°. In exchange, before F204 the part of the sword covered by the armour rises from 0 to 11.5 px per frame. This is a geometric prediction for the trial angle; the scene has not been rebuilt at that angle.

**Cross-checks.** Two runs give the same measurements. With the armour removed, the number of covered pixels returns to 0. Going from 64 to 128 samples, the covered sword length differs by at most 1.57 px in the move camera and 1.08 px in the wide angle. An independent calculation that interpolates triangle depth on screen matches 64,512/64,512 samples in the two original cameras. Both methods use the same armour model. Not yet considered: the curvature and width of the sword, self-occlusion by the body, hair, cape, effects, contrast, and whether the player can notice it.

From the folder with the results of [the R1 capture](../../pipelines/hiyuki-student10/review-r1.mjs), run the commands below with the `$out` variable as in the re-check section. [The measuring script](../../pipelines/hiyuki-student10/sightline-r1.mjs) creates **sightline.json**. [The cross-check](../../pipelines/hiyuki-student10/check-sightline.mjs) uses the head as its reference instead of the hips. When re-checking, store the armour's geometry version and timing with the results.

```powershell
node .agents/skills/aaa-combat-animation/scripts/test-sightline.mjs
node pipelines/hiyuki-student10/sightline-r1.mjs "$out/capture"
node pipelines/hiyuki-student10/check-sightline.mjs "$out/capture"
```

## Results and decisions

**A · Evidence.** The four threads below were read. Lee's diagrams were viewed, and 12 images were sampled from each of the opening videos by de Heras and Turnbull. The images show foot placement, torso rotation, rhythm spacing and telegraphing in each author's example. Frame counts from compressed video are not used. From Lowe, only the part on choosing data by need is used. [Epic's documentation](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-matching-in-unreal-engine) describes the pose-selection query. HIYUKI currently has one blended clip, so there is no basis yet for comparing search or training performance. The two ways of accenting the rhythm in 3a and 3b serve different goals. Check on the actual combo before changing timing.

**B · Transition coverage.** The freshly built pack was compared with the Studio pack: all Float32 keys, lengths, expressions and forward travel match. Two playback measurements at 240 Hz give the same SHA-256 for **playback.json**, starting with `e938462935dc`. Each direction has one mark where the upper body starts to change. Phase is measured from phase 0 at source frame 0, with a cycle of 28 source frames. When the upper body starts to change at phase 50%, the right foot is supporting. In all 42 samples of the lower-body transition window in each direction, the left sole is at most 0.5 mm from the floor and the right sole is above that threshold.

| Direction | Upper body starts (s) | Lower body transition (s) | Median / largest wait over 8 phases (ms) | Wait if 1 sample late at 240 Hz (ms) |
|---|---:|---:|---:|---:|
| Walk → run | 1.400 | 1.764–1.938 | 408 / 817 | 929 |
| Run → walk | 4.317 | 4.596–4.769 | 306 / 613 | 696 |

The wait figures are a **simulation** that keeps the source rhythm and can only react at phase 50%. Only 1/8 of the requests in each direction join immediately. Add 364 and 279 ms respectively from the moment the upper body reacts to the moment the legs start to change. It is not yet shown that the clip can be cut into at that phase. There is no lower-body transition branch on the right foot yet to compare A/B. If transitions on command are needed, first try one added segment on the right foot and check the sword hand before expanding. This segment has not been built.

Re-measuring the blended clip gives a largest anchor drift of 0.139 mm, floor penetration of 0.164 mm, and a P95 speed of the lowest sole point, left/right, of 0.360/0.290 m/s. No sample overreaches the leg. The cape strip tip moves at most 43.14 mm per 60 Hz frame at 4.67 s. This is a displacement, not yet evidence of a collision.

**C · Hỏa Luân.** The R1 build has a hash starting with `982116f28e11`. Clean captures from two angles at 880 × 704, from F60 to F80 at 60 Hz. Within F66–74, at F68 the left sole is at 0.60 mm and the right at 139.49 mm relative to Y = 0. At F72 the two soles are at 0.60 and 0.61 mm. A 1 mm margin is used for near-floor observations in this clip. The sword tip is at 15.49 mm at F68 and closest to the floor at F69, at 5.26 mm. The move camera shows the front foot braking and the body lowering; in the wide angle the back foot is hard to tell apart from the coat flap. Geometry does not confirm force or physical collision. The authored mark F68 is kept.

**D · Ảnh Liệt.** F185–247 was stepped through twice from two angles. Comparing every measured point of both moves gives a difference of 0 when stepping through again at the same angle. The six marks below match the R1 data. Symmetric differences are taken at 60 Hz over a ±3 frame window, subtracting the hip position in the same arena axes. The relative peaks hold when widening from ±2 to ±3, including F214, which sat right at the old edge.

| Authored mark | 195 | 204 | 212 | 221 | 231 | 240 |
|---|---:|---:|---:|---:|---:|---:|
| Sword tip speed peak relative to the hips | 196 | 203 | 214 | 220 | 232 | 239 |
| Sword tip speed peak relative to the arena | 196 | 202 | 213 | 219 | 232 | 238 |
| On-screen shift relative to the hips (px right, up) from F−1 to F+1 in the move camera | 14, 123 | −147, 3 | −26, 96 | −31, −164 | −14, 116 | 173, −58 |

A self-review of a shuffled image strip, each segment from F−4 to F−1: at F204 and F231 the opponent's armour covers part of the anticipation pose. At F240, the direction one reads before the mark easily differs from the direction of movement through the mark. The measurement shows a repeating rhythm in which upward sword paths alternate with the other strikes. The six marks are kept. There is no blind review by players and no hit data yet. The review video was assembled from exactly seeked frames, played at 1×, 0.5× and 0.25×. Live rendering speed has not been measured with this video.

**E · What went into the skill.** [The measurement tool](../../.agents/skills/aaa-combat-animation/scripts/coverage.mjs) separates the wait from the transition time and measures the velocity peak in each strike's own window. [The tests](../../.agents/skills/aaa-combat-animation/scripts/test-coverage.mjs) include cases with a missing support side, requests across the boundary, floating-point errors, equal peaks, missing frames and root motion. The guidance is reused on other branches and moves. HIYUKI's measurements are stored only here.

### Re-check

PowerShell from the project root, Node 24, Chrome and FFmpeg with drawtext. The model and the installed Studio Demo content are required. Use a new folder under `work/`. Stop if a command reports an error.

```powershell
$out = "work/hiyuki-research-$([guid]::NewGuid())"
node pipelines/hiyuki-iai/gait-study.mjs $out
node pipelines/hiyuki-iai/gait-check.mjs $out
$first = (Get-FileHash "$out/playback.json").Hash
node pipelines/hiyuki-iai/gait-check.mjs $out
if ((Get-FileHash "$out/playback.json").Hash -ne $first) { throw 'The two measurement runs differ' }
node pipelines/hiyuki-iai/phase-check.mjs $out
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node pipelines/hiyuki-student10/review-r1.mjs "$out/capture"
node pipelines/hiyuki-student10/measure-r1.mjs "$out/capture"
node .agents/skills/aaa-combat-animation/scripts/test-coverage.mjs
```

[The phase measurement](../../pipelines/hiyuki-iai/phase-check.mjs) writes **phase.json**. [The capture script](../../pipelines/hiyuki-student10/review-r1.mjs) attaches rig read points only to the response of the test browser, and writes images and **review.json**. [The measuring script](../../pipelines/hiyuki-student10/measure-r1.mjs) writes **timing.json**, `hoa.mp4` and `anh.mp4`. Add `--metrics-only` if only the measurements need recomputing. X material is not stored in the source repository.

## Questions to decide

1. **When can walk ↔ run switch?** Both directions of `walk_jog` switch while the left foot is supporting. Find out exactly which phases already have data, and the delay if the transition has to wait for a suitable phase.
2. **Can the viewer see where the force comes from?** For a landing with a sword, tell apart the moment the foot braces, the moment the sword touches and the moment the other foot comes down, even with effects turned off.
3. **Can each strike of a fast combo be read?** Separate the timing of the body and sword from the sound and light cues. Only propose a fix if a problem shows at normal speed.

## Choosing sources

Search in English and Japanese on X and in thread archives. Start from the phrases `locomotion transition coverage`, `foot contact phase`, `combat posing weight transfer`, `combo cadence anticipation`, `歩行 走行 切り替え 接地` and `剣 アニメーション 予備動作`. Prefer posts by the people who did the work and describe the technique, or pose-by-pose breakdowns that can be checked. Search further by author name, code links, corrections the authors posted themselves and counterexamples. Count one thread as one source. Stop when there is a test that can tell the hypotheses apart, or when the missing evidence is clearly recorded.

Only pick a post when all four conditions hold: the author and the original post can be identified, it makes a claim that can be checked, it addresses a specific gap in the project, and it can be tested locally on existing assets. Drop duplicate reposts, showcase clips without explanation, tool advertising and tips that already have the same test in the skill. Likes and recency do not decide priority.

Post ids, authors and UTC dates were checked against FxTwitter's public data. Because direct access to X is limited, the text of the threads was read through Thread Reader. The links below go to both the original post and the reader version. Claims that depend on images beyond the sampled part remain hypotheses.

| Priority and post | What the author describes or analyzes | What is proposed for the project |
|---|---|---|
| 1 · [Dan Lowe, 2019-02-06](https://x.com/danlowlows/status/1093209026563895301) · [reader version](https://threadreaderapp.com/thread/1093209026563895301.html) | Capture motion that matches the actual path, and leave extra motion at both ends when using short clips. | Build a coverage table by foot, phase and direction of speed change before deciding which clips to add. Keep manual clip selection as the baseline. |
| 2 · [Richmond Lee, 2020-02-07](https://x.com/Richmond_Lee/status/1225886892320641024) · [reader version](https://threadreaderapp.com/thread/1225886892320641024.html) | Compares the pushing leg, lean direction, twist and head position to analyze the feeling of force in two striking poses. | Add a way to score separately the weight-bearing leg, the direction of force transfer and the sword path from several angles. The original post analyzes a punch; check it again when applying it to a sword. |
| 3a · [Jason de Heras, 2021-02-18](https://x.com/jasondeheras/status/1362294053841215494) · [reader version](https://threadreaderapp.com/thread/1362294053841215494.html) | Analyzes the time gaps between attacks, the anticipation poses and the accent on the finishing beat. | Measure how distinct the strikes are while keeping the authored marks. Test the hypothesis of whether a final accent is needed for this combo. |
| 3b · [Adam Turnbull, 2019-04-10](https://x.com/animturnbull/status/1116028893125677057) · [reader version](https://threadreaderapp.com/thread/1116028893125677057.html) | In the author's example, a steady rhythm pattern and telegraphing poses help the player learn the combo. | Use as a comparison with 3a. Test how readable the repeated rhythm and the next direction are. Do not infer HIYUKI's difficulty from an enemy's attacks. |

**Control source.** [Nabe](https://x.com/nabe_ai_dev_pt/status/2134499594671366246) and [the Gait Motion code](https://github.com/na-bey/gait-motion/tree/2612fc64a7327f8a0c5cfdbe87585b9b916298c5) have already been [analyzed and measured on HIYUKI](gait-motion.md). Reuse the results; do not count them as a new finding.

**On hold.** [Jude Morey](https://x.com/jude_morey/status/1581685116786864128) describes [aligning two characters before contact](https://threadreaderapp.com/thread/1581685116786864128.html). The [trajectory correction mechanics](../../.agents/skills/aaa-combat-animation/references/mechanics.md) already exist. Reopen this when there is an approved attack and hit-reaction pair with a spacing error. No investment in motion matching, training, full-body cloth simulation or VFX fixes in this round.

## Method and decision criteria

### A · Build an evidence record

For each post, record the link, author, date, the part viewed, the main idea, the conditions where it applies, one counterexample, the matching guidance in the skill and what is missing. Keep the author's claims, project measurements and new proposals apart. Check the technical documentation or source code again if there is a claim about an algorithm. Do not infer a solver from a video. Store the measurement tables and test images in `work/`, with links to the original sources. Only move a post to the next step when it has a clear rejection criterion.

### B · Test locomotion first, steps 09 and 18–20

- Reproduce the [approved baseline](gait-motion.md) with the exact model and acting pack. Use the [existing check](../../pipelines/hiyuki-iai/gait-check.mjs). Run two passes under the same conditions to know the variation. Sample geometry at 240 Hz and check playback at 30, 60 and 120 Hz.
- Place simulated requests at 8 evenly spaced phases of one cycle for each direction, walk → run and run → walk. Record the foot actually supporting, flight or double support. For each request, consider joining on the left foot and on the right foot separately. Mark the cell as missing when there is no valid join. Do not double the data by mirroring, because the sword and costume are asymmetric.
- Compare waiting for the approved join point with picking a join point from the available phases. Measure the waiting time separately from the blend time. Record the number of requests that have a join, the median and largest delay, P95 sliding velocity during support, anchor drift, floor penetration, overreach and jumps at the boundary. If there is only one join, report missing coverage; do not build a fake comparison.
- The baseline of the blended clip at 240 Hz is a maximum anchor drift of 0.139 mm and a maximum floor penetration of 0.164 mm. These are two different measurements. Compare again in the same contact window, keep the flight phases and check the cape strip at 4.67 s. Do not apply these numbers as general thresholds to other rigs.
- **Output**: a phase table, a delay chart and the weakest segment for review at 1× and 0.5×. If waiting for the join point is enough, keep the current solution. If the right foot is missing, present a proposal for a separate added segment. Only edit [gait](../../.agents/skills/aaa-combat-animation/references/gait.md) or [selection](../../.agents/skills/aaa-combat-animation/references/selection.md) when the phase table finds a case that per-clip checks miss.

### C · Check weight-bearing poses, steps 11–14 and 18

Pick [Hỏa Luân](../../pipelines/hiyuki-hoa-luan/README.md). View F66–74 at 60 Hz from a wide angle and from the move's camera, with effects and sound turned off. At F68 the left foot braces and the sword touches close to the floor. At F72 the right foot comes down. Score separately whether the support foot, body direction and sword direction can be recognized, before turning on the joint and trajectory overlays for verification. Do not take a 2D projection as a measurement of physical force.

**Output**: an image strip of the same frames, and a table of correct, wrong or unclear judgments by angle and occluded area. If only one camera causes confusion, record a viewing-angle problem. If both angles are hard to read, propose adjusting one pose on a copy. Add to the [direction guide](../../.agents/skills/aaa-combat-animation/references/direction.md) if the test can tell the two causes apart.

### D · Check the rhythm of the sword combo, steps 11, 13, 15 and 18

For [Ảnh Liệt](../../pipelines/hiyuki-anh-liet/README.md), mark the six marks F195, 204, 212, 221, 231 and 240. The gaps are 9, 8, 9, 10 and 9 frames. These are authored marks that need to be compared with the sword trajectory. [R1 in the Studio](../production/character/hiyuki.md#three-r1-moves) does not assign damage yet.

Watch one pass at full speed to count the strikes, then watch clips in shuffled order, stopping before each mark to predict the direction. Watch in slow motion after recording the judgments. Compare with the body's change of direction and the path of the sword tip. Record the first readable cue, strikes that get confused with each other and the confidence. State clearly if it is only a self-assessment. If the combo reads evenly, keep the rhythm. If strikes get confused, try changing the contrast between poses on an approved copy before considering a timing change.

**Output**: a rhythm table, a pose strip and a decision to keep or adjust. Do not change event marks, damage handling, cancel conditions or effects. Only add to the [review loop](../../.agents/skills/aaa-combat-animation/references/visual-loop.md) the per-strike measurement that the existing single-attack direction test does not cover.

### E · Upgrade decisions after each trial

| Result | Decision |
|---|---|
| Only opinions from X, or a technique that is already covered | Keep as reference and stop at the source record. |
| A specific fault is found, but it only applies to HIYUKI | Store it in the character profile, with the version and conditions. |
| The test is repeatable, tells good from bad samples and is useful on a second case | Propose a fix to the right specialist document. If it can be automated, add a test case that deliberately causes the fault and a control case. |
| The fix causes sliding, jitter, wrong marks or changes approved work | Revert the candidate and record why it was rejected. |

When changing tools, run the related tests in `.agents/skills/aaa-combat-animation/scripts/`: `test-gait.mjs`, `check-motion.mjs` and `test-sampling.mjs`. After each round, present the evidence table, before/after reviews, the weakest frame, what was not checked and the specific proposed change. Approve each clip or production change separately under the current workflow. Updating the skill and bringing motion into the Studio are two separate decisions.

## Track 2 · transitions, secondary motion, stroke timing, idle and face

**Sources read and all four pilots run on 2026-12-21, followed the same day by a second round on how strokes end, the fastest frames of a swing and eye timing; the findings of both are in the skill.** The user limited every experiment to HIYUKI on 2026-12-21, so T2-2 and T2-4 below were re-aimed at her. Track 1 above (sections A–E) covers gait phase coverage, landing poses and the rhythm between strokes. Track 2 takes four questions it leaves open. It uses the same selection rule and the same decision table (section E).

### What was read and how far it can be trusted

Four reading passes, one per question, searched X in English, Japanese and Korean, then read each post through the public FxTwitter data and each thread through Thread Reader. All 56 post links in the evidence notes were checked again afterwards: 55 resolve to the stated author and date; two Richmond Lee ids returned 404 and were withdrawn. The 30 posts cited below are all in the 55. The second round added three passes with the same method, reading threads through the FxTwitter thread data because Thread Reader now asks for a login. After it, all 53 X links in this file and in the skill were confirmed again: each post exists and belongs to the named author. A single 404 from that service proved temporary for one of the two withdrawn ids, so a failed lookup is retried before a post is dropped.

Limits that apply to every row: attached videos and images were not viewed, replies were counted but not read, and blog posts were read as text only (no linked code was run). A claim that depends on a picture stays a hypothesis until the picture is checked. Evidence notes are in `work/x-research/claude/` (not in git); no X media is stored in the repository.

### Corrections to the starting assumptions

- **HIYUKI has no runtime springs.** Her hair, cape and ribbon are baked into the clips ([avatar.ts](../../apps/studio/avatar.ts)). Runtime chains exist on Qingxiao ([secondary.ts](../../packages/animation/secondary.ts): Verlet, step at most 1/120 s, capsules tested against chain tips only) and on Xueli (three-vrm, one update per frame, no substeps). The spring pilot therefore runs on those two, and for HIYUKI the question becomes when to bake and when to simulate.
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
node pipelines/hiyuki-iai/blend-study.mjs work/x-research/claude/t2-1 0.2
node pipelines/hiyuki-combat/cancel-blend.mjs work/x-research/claude/t2-1
```

[The blend methods and measurements](../../.agents/skills/aaa-combat-animation/scripts/blend.mjs) are pure functions with [their own checks](../../.agents/skills/aaa-combat-animation/scripts/test-blend.mjs). [The raw-clip study](../../pipelines/hiyuki-iai/blend-study.mjs) and [the combat-kit study](../../pipelines/hiyuki-combat/cancel-blend.mjs) each write a table and a JSON file.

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

**Result of T2-2 (21/12/2026), re-aimed at HIYUKI.** She has no runtime solver. Track 1 has since covered frame rate, centre space and teleport on a point-chain control, and relative tip motion in her gait and sword-skill clips ([section above](#secondary-motion-and-inertia-on-hiyuki)); segment penetration is still untested. This pilot takes what that leaves open: her 16 combat clips and the 226 reachable switches between them. The measure is the skill's jump test, the second difference of a tip's position over three 60 Hz frames, on her 13 chain tips (7 hair, 2 ribbon, 4 cape).

- **The jump test needs a control, and with one her bakes pass.** The same tip carried rigidly by the body (chain joints frozen at the clip's first frame) jumps more than the baked tip in all 15 moves: the worst baked cape tip per move is 14 to 181 mm, the same tip carried rigidly 55 to 484 mm. In the guard stance nothing moves and both stay under 2 mm. The largest baked value, 181 mm in the closing spin (S1), sits under 257 mm for the rigid tip. Without the control those numbers read as faults.
- **The switches add almost nothing.** With today's blend (chains fade with the body over six frames) a tip jumps more than 20 mm beyond what the two clips do alone in 8 of 226 switches. All eight are the rising cut (A2) cancelled into a side dodge at frames 27–28: cape tips reach 50–64 mm where the clips alone reach 15–27 mm.
- **A blend of their own makes baked chains worse.** Giving only the chain joints a longer window or a carried rate, while the body keeps its six-frame fade, raises those 8 switches to between 43 and 132, with cape tips up to 250–449 mm. Baked chain rotations fit the body pose they were baked with. Her cape hangs from the upper arms and its keys cancel arm motion, so on another schedule it swings with arms it was not solved for.

Limits: joint tips only, not the cape mesh; positions are relative to the hips' rest position, so root travel is excluded. No render was reviewed.

**Decision (21/12/2026).** Into the skill: [the jump test](../../.agents/skills/aaa-combat-animation/references/acting.md) is read against what the carrier alone does and, across a switch, against the two clips alone; [the section on switching clips](../../.agents/skills/aaa-combat-animation/references/continuity.md) says to switch baked chains with the body. Recorded for HIYUKI: A2 into a side dodge is the only switch that adds a cape jump. Hand-keyed versus simulated-then-edited secondary motion (安田現象 against Live2D) is not decided by this data.

```powershell
node pipelines/hiyuki-combat/chain-switch.mjs work/x-research/claude/t2-2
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
node pipelines/hiyuki-combat/stroke-study.mjs work/x-research/claude/t2-3
```

**Round 2 (21/12/2026) · how a stroke ends.** A second reading pass looked for what animators say about the end of an attack. Kept, all read as text:

| Source | What it says | Limit |
|---|---|---|
| [Richmond Lee](https://x.com/Richmond_Lee/status/1389663024584151043), a heavy punch drawing by drawing | The fastest drawing comes right before the full extension, which is held; three slower settle drawings follow, then a held pose where the arms reverse, then the return. | 2D, no weapon, a heavy attack. The drawings were not viewed. |
| [Richmond Lee](https://x.com/Richmond_Lee/status/1431687391601778689), a 2D intro | A controlled strike goes barely past its impact pose; the body then holds still while hair and cloth carry the follow-through. | Not a cancellable attack. |
| [Yudou](https://x.com/Yudou/status/1492213645530521600), pixel animator | Quick moves pass their end position and come back. | No amount given; disagrees with the row above. |
| [Jason de Heras](https://x.com/jasondeheras/status/1358654467898417152), combat designer | Cancel rules are set against the hit frames, so the part after them can be cut. | His own tests of two shipped games. |
| [Jonathan Cooper](https://x.com/GameAnim/status/983012396166856704) relaying Takahisa Taura | Response is tuned with each animation's cancel timing and start-up (about 10 frames to the hit in one attack). | One attack in one game. |

No source gives a tip speed, an overshoot distance or a settle count for a 3D sword at 60 Hz, and none calls a short stop a fault. Each expects something to continue after it. [stroke-end.mjs](../../pipelines/hiyuki-combat/stroke-end.mjs) asks that of her nine strokes.

- **Correction to round 1: A1 does not stop.** Its tip is under a tenth of the peak for one frame (9 %) and is back at 39 % two frames later, heading the other way. A2 and C1 do the same and carry on forward. Two of the four reference strokes in the iai clip also turn within one frame. The count "3 frames from peak to rest" hangs on the 10 % line: sampling the tip relative to the hips turned A1's 3 into 18. Read a short stop from the speed profile after the peak, not from one count.
- **Every stop is a moving hold.** The tip stays under 10 % for 1 frame in A1, A2 and C1, 3 in S2, J1 and J2, 7 in S1, 11 in A3 and 13 in H1. In none of those frames is it under 2 %: it drifts 28 to 381 mm.
- **Little overshoot.** The tip runs past the place where its stop ends by 96 mm in H1, 59 in A3, 51 in S2, 32 in A2 and under 8 mm in the other five.
- **Hair and cape never stop with the blade.** Three frames after the swing ends the fastest cape tip is still at 13 to 91 % of its own peak in eight strokes, and a group takes 19 to 29 frames to fall under a tenth. The exceptions are S1 (cape at 7 %, hair quiet after 5 frames) and H1's hair (7 frames).
- **Nothing cuts a swing.** The earliest chain or dodge comes 4 to 17 frames after the swing ends, with the tip at 3 to 30 % of its peak, and always after the hit frame. The hit comes 13 to 40 frames into the move (A2 13, C1 15, A1 16).
- Frames after the swing over frames of the swing run from 0.86 (S1) to 2.69 (H1); the punch in the first row works out at about 1.4. A reference point only.

Limits: the same tip data as round 1, no render, and no stroke the user rejected to compare with. The cape and hair shares are against each tip's own peak in that clip.

**Decision (21/12/2026).** `settle` and `arc` join [the stroke descriptor](../../.agents/skills/aaa-combat-animation/scripts/stroke.mjs), and the skill's [pose blocking](../../.agents/skills/aaa-combat-animation/references/choreography.md) now reads the end of a stroke in four parts: the speed profile after the peak, the length of the stop and what follows it, whether hair and cloth still move, and the tip speed at the earliest cut. The kit is not retimed. Recorded for HIYUKI, replacing the round 1 note: A1, A2 and C1 have no held end pose; a hold of a few frames on a copy, with hit frame and gates unchanged, is the version to render beside them.

```powershell
node pipelines/hiyuki-combat/stroke-end.mjs work/x-research/claude/t2-3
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
node pipelines/hiyuki-iai/face-study.mjs work/x-research/claude/t2-4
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
