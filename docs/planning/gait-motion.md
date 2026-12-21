# Upgrading the animation skill from Gait Motion

**Implemented in the Studio on 2026-12-21 · code surveyed at 5cecd25.** The user approved the stages and chose HIYUKI. [aaa-combat-animation](../../.agents/skills/aaa-combat-animation/SKILL.md) now has [gait guidance, measurements and tests](../../.agents/skills/aaa-combat-animation/references/gait.md). The user approved integrating three clips. See the [Studio guide](../studio/guide.md) to play each clip in the **Di chuyển** (Movement) group. Step transitions follow a pre-built segment and are not yet tied to character control in combat.

## Results on HIYUKI

Measured the saved clips after reloading them with Three.js at 60, 120 and 240 Hz. The table below uses 240 Hz. Drift is the largest horizontal distance from the start of the interval where vertex 322 or 2097 is held. Gap is the largest value of the lower of the two soles. In the run, both feet in the air at once is intended.

| Version | Duration | Lock intervals | Max anchor drift | Max gap | Max floor penetration |
|---|---:|---:|---:|---:|---:|
| Approved Walk C | 11.20 s | 24 | 0.101 mm | 2.290 mm | 0.290 mm |
| Trial walk | 11.20 s | 24 | 0.101 mm | 0.099 mm | 0.145 mm |
| Light run | 2.80 s | 8 | 0.139 mm | 32.467 mm | 0.164 mm |
| Walk → run → walk | 6.53 s | 16 | 0.139 mm | 32.467 mm | 0.164 mm |

- **Walk.** Added 114 local keys to the hip position where the error was 0.15 mm or more. The 42/2,688 samples with both soles above 0.5 mm dropped to 0. A denser fix reached a 0.049 mm gap but needed 1,776 extra keys. Chose the lighter version. An automatic comparison confirmed that the other tracks, the forward travel and the expressions are unchanged. The difference is hard to see in the full-body view.
- **Light run.** A [dedicated builder](../../pipelines/hiyuki-iai/gait-jog.mjs) uses HIYUKI's bone lengths, high-heeled soles and gait. One 0.70 s cycle covers 1.58 m. Four cycles have eight flight intervals, with a peak knee bend of 99.88°. The sword stays at the hip. Adjusted the elbows and wrists to reduce intersection with the body, and reduced the ribbon swing. Compared the front, side and rear three-quarter views. There is no full collision simulation of the hair, cloth and sword yet.
- **Step transitions.** In both directions, the transition starts in the upper body, and the pelvis and legs change while the left foot is supporting. Time is remapped by the integral of step rate, and the anchor position is compensated by the continuous forward travel. The first version drifted 165.04 mm and at times overreached the leg by 14.23 mm. The chosen version reaches 0.139 mm, and the solver no longer reports overreach. Reduced the largest move of the ribbon tip from 51.70 to 43.14 mm per 1/60 s. Look closely at 4.67 s, when it returns to walking. Both directions use the same leading foot. Transitions at random times on player input and transitions on the right foot are not tested yet.
- **Limits of the lock measurement.** The anchor point can leave the floor while another part of the shoe still touches it. Also measured the velocity of the same lowest vertex across two consecutive samples with Y ≤ 0.5 mm. P95 left/right is 0.360/0.290 m/s in the blended clip and 0.028/0.025 m/s in the run alone. This measurement includes weight acceptance and leaving support outside the lock intervals, and excludes pairs where the vertex changes. Do not infer from the anchor drift column that the whole sole is still.
- **Sensitivity check.** No second pair of shoes has been approved. Tried a local 8 mm thickening in memory, then reverted it; the check detected a difference of 7.99–8.00 mm. Measured scrubbing, ten loops at each of 1× and 0.5×, protected joints, rotation limits and the existing builder's join between walking and standing. The trial did not change the model, weights, interface, gameplay or any data in public.

### Rebuilding the review

Needs Node 24, Chrome, Git Bash and FFmpeg with drawtext on Windows. Run PowerShell from the project root. The first command creates a new folder and checks the hashes of the GLB and the acting pack. It does not overwrite older versions.

```powershell
$out = "work/hiyuki-gait-$([guid]::NewGuid())"
node pipelines/hiyuki-iai/gait-study.mjs $out
if ($LASTEXITCODE) { throw 'Motion build failed' }
node pipelines/hiyuki-iai/gait-check.mjs $out
if ($LASTEXITCODE) { throw 'Playback failed' }
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node pipelines/hiyuki-iai/gait-capture.mjs $out movie
if ($LASTEXITCODE) { throw 'Capture failed' }
node pipelines/hiyuki-iai/gait-video.mjs $out
```

The [builder](../../pipelines/hiyuki-iai/gait-study.mjs) writes four gzip JSON packs with the clips, forward travel, expressions and a report. The [checker](../../pipelines/hiyuki-iai/gait-check.mjs) reopens them on the rig and exports CSV, SVG and playback.json. The [capture script](../../pipelines/hiyuki-iai/gait-capture.mjs) plays them silently in headless Chrome, without starting a server. The [encoder](../../pipelines/hiyuki-iai/gait-video.mjs) makes three MP4s and a sole comparison image in the review folder. The walk video compares one representative body loop. The run and blend videos play the whole clip at 1×, then at 0.5×. The local trial session path is work/hiyuki-gait-lab.

After the review is approved, run `node pipelines/hiyuki-iai/gait-pack.mjs $out` to pack the result for the Studio, then `node tools/studio/project-catalog.mjs --write` if the catalog needs updating. The [packer](../../pipelines/hiyuki-iai/gait-pack.mjs) checks the input hashes and the Float32 precision. The new pack holds only the hip position channel of the walk, plus the two new clips. The [acting layer](../../projects/studio-demo/content/characters/hiyuki-performance/index.ts) combines this channel with the original Walk C and keeps the id `walk`. The Studio interpolates forward travel from the 60 Hz samples when **Tại chỗ** (in place) is off.

## Why start from the contact point

A shoe can touch the floor on exactly the right frames and still drag sideways. Re-reading Nabe's walking BVH, we found **the same point at the left toe base stays on the floor from F4 to F10 but drifts sideways by 16.17 mm**. Compensating for the straight forward motion along Z still leaves that X drift. This is a measurement on the sample skeleton; it does not yet say how much HIYUKI's shoes slide.

So each review must answer three questions separately. Which foot should carry the weight according to the acting? Which part of the sole actually touches the floor? How far does that same point drift relative to the floor while the character moves? Use IK only after knowing whether the fault is in timing, distance or sole geometry.

## The article and the source code have different scopes

[GameSlash](https://gameslash.app/item/physiotherapist-3d-character-walk-run-anatomy-free-blender-code) presents the Blender workflow and translates the prompt from the README. [Nabe's original post](https://x.com/nabe_ai_dev_pt/status/2134499594671366246) has 16 sections on how to build and measure one specific character. The Japanese text was read through [the public version of the post](https://api.fxtwitter.com/nabe_ai_dev_pt/status/2134499594671366246). The numbers in the post are the author's published numbers; the video has not been re-measured. [Gait Motion 0.1.0](https://github.com/na-bey/gait-motion/tree/2612fc64a7327f8a0c5cfdbe87585b9b916298c5) generates a synthetic 27-joint skeleton and runs locally in Python. If the source code is brought into the project, keep the [LICENSE](https://github.com/na-bey/gait-motion/blob/2612fc64a7327f8a0c5cfdbe87585b9b916298c5/LICENSE). The README separates the rights to the post, images, videos and character.

| Section of the [article](https://x.com/i/article/2134484442400067584) | How to bring it into the skill |
|---|---|
| 01, 10–11 · Cycle and timing | Mark left foot contact → right foot contact → left foot contact. Read double-support time and flight time separately. Mark the peak knee bend and the peak forward thigh swing separately. |
| 02–03 · Hips and pelvis | Check joint centers from the front and the side, ignoring the skirt edge. Measure the 3D length of each side. Separate pelvic sideways shift, bob, tilt and rotation. Allow phase offsets between the peaks. |
| 04–05 · Upper body | Set targets for pelvis and chest orientation, and distribute the difference along the real spine chain. Keep the gaze independent. View the arms from the front, side and diagonal to keep clearance from the body, sleeves and sword. |
| 06, 08–09 · Legs and shoes | Set the shoe orientation, find the contact point, derive the ankle, and only then solve the pelvis and knee. Measure the foot angle with a reference axis in the plane of motion. The toe curve of the shoe easily skews the angle if you take the ankle → toe-tip line. |
| 07, 12–13 · Surface | If the knee looks pointed, compare standing, weight acceptance and deep bend from the side and rear three-quarter. Turn off each correction layer, then check the weights and the skirt hem. Only study extra bones or muscle deformation when there is a visible fault. |
| 14–16 · Joining and checking | Blend on a shared support foot, and measure the sole again after blending. Compare velocity across the loop boundary too. Record the axis system, timestamps, the contact detection rule and floor penetration separately. |

### Read the algorithm before porting to Three.js

- [gait.py](https://github.com/na-bey/gait-motion/blob/2612fc64a7327f8a0c5cfdbe87585b9b916298c5/gait.py) has the hip height calculation, the intersection of two circles to solve the knee in a plane, and the read-back of angles. The timing function finds the phase back from the accumulated time of a cycle whose length changes. The upper-body and lower-body transition curves both read this phase. The marks 136–162 and 282–308 belong to the 396-sample scenario.
- [generate.py](https://github.com/na-bey/gait-motion/blob/2612fc64a7327f8a0c5cfdbe87585b9b916298c5/generate.py) interpolates the thigh, knee and foot keys cubically, with zero tangents at turning points. The right leg reads half a cycle offset. The pose function computes the height itself from the leading leg and the support transfer, uses its own height curve for running, limits reach, then calls solve_knee. So CSV angles can differ from the input keys. Editing hip_height alone will not change the BVH.
- SHARE is the accumulated interpolation position between the two directions. The sample interpolates angle components to build the world matrix, then exports relative Z–Y–X rotations. The original post describes quaternion interpolation. For HIYUKI, check the spine → chest → upperChest chain, interpolate orientation by accumulated length, convert to local through the updated parent and keep the rest-pose difference. Adding all eight ratios to eight joints would over-twist.
- The sample only estimates the sole with the heel, toe base and toe tip. There is no shoe mesh, sideways lock, force measurement, muscle, cloth or automatic retargeting tool. Take only the phase relationships and the measuring process as a test standard. The aesthetic coefficients, shoe thickness and pelvis amplitude need tuning per rig.

### Independent check on the exported data

Ran Python 3.14.0; **5/5** of the [geometry and timing](https://github.com/na-bey/gait-motion/blob/2612fc64a7327f8a0c5cfdbe87585b9b916298c5/test_gait.py) and [pose](https://github.com/na-bey/gait-motion/blob/2612fc64a7327f8a0c5cfdbe87585b9b916298c5/test_generate.py) tests passed. Generated and read back 3 BVH and 3 CSV files, 448 samples in total at 30 Hz. F is the CSV's frame0; Blender starts at F + 1.

| Metric | Walk | Light run |
|---|---|---|
| Cycle | 32 samples, 112.5 steps/min | 20 samples, 180 steps/min |
| Double support | F0–3 and F16–19 | None |
| Double flight | None | F8–9 and F18–19 |
| Left knee F0 → F3 | 5.00° → 15.88° | 19.01° → 43.99° |
| Sample's left bend peak | F22, 61.98° | F13, 98.00° |
| Root Y difference, F3 minus F0 | +1.30 mm | −20.00 mm |
| Corresponding difference the author reports on the finished character | about +2 mm | about −31 mm |

Compared the MOTION rows in BVH joint order, used the sample's tree and matrix functions to rebuild world coordinates, computed angles from three joint centers and the lowest height of the three sole points. The largest difference from the CSV is under 0.000006 mm and 0.000001°. This is an arithmetic consistency check that shares the source library. For walk, the X coordinate at the toe.L joint goes from 111.235 to 95.069 mm over F4–10. The sample's test threshold is a height under 0.001 cm, per the author's test. Measuring a mesh needs its own threshold.

In mix, at F143 the upper body has transitioned 17.27 % and the lower body 0 %. At F150 they reach 67.43 % and 48.68 %. The right foot has a sole height of 0 in all 13 samples where the lower body is transitioning, F147–153 and F290–295. There is no evidence yet that the right foot stays still in XZ. The 12.7 mm lift at F150 in the [original post](https://x.com/i/article/2134484442400067584) depends on the author's shoes.

**Timing table for reading Walk**, by the sample's left foot. For a new rig, find the boundaries from the actual contact events.

| F | 0 | 1–3 | 4–10 | 11–15 | 16–19 | 20–24 | 25–27 | 28–31 |
|---|---|---|---|---|---|---|---|---|
| Phase | Heel strike | Weight acceptance | Mid stance | Terminal stance | Pre-swing | Initial swing | Mid swing | Terminal swing |
| Observe | Heel | Toe lowers | Shin advances | Heel lifts | Support transfers | Knee bends | Toe clearance | Shin brakes |

## Comparison with HIYUKI and the current skill

[Workflow 00–21](../../.agents/skills/aaa-combat-animation/references/workflow.md) already has step 09 for locomotion. Keep the workflow as it is and add specialized guidance at the following points.

| Already there | What needs adding |
|---|---|
| [Foot placement mechanics](../../.agents/skills/aaa-combat-animation/references/mechanics.md) and [trace](../../.agents/skills/aaa-combat-animation/scripts/trace.mjs) measure the farthest drift from the start point of each contact | Distinguish heel, forefoot and toe tip. Check support, flight, contact-point transfer and support across the loop boundary automatically. |
| [Studio motion](../../apps/studio/motion.ts) estimates floor velocity with a median and adds up the remaining slide. [rigaudit](../../tools/audit/rigaudit.py) tracks toes and the loop boundary | Report the largest drift, the accumulated slide distance and the velocity separately. Compare the estimated velocity with the real travel distance. A median can hide an even speed error on both feet. |
| [sample-glb](../../.agents/skills/aaa-combat-animation/scripts/sample-glb.mjs) reads node transforms. [motion-kit](../../.agents/skills/aaa-combat-animation/scripts/motion-kit.mjs) has retarget, twoLink and blendRotation | Add local offset points for the sole, and check them again with skinned vertices. Handle a collinear pole before calling twoLink. Reuse the [3D IK guide](../../.agents/skills/aaa-combat-animation/references/procedural.md). |
| [Walk C](../../pipelines/hiyuki-iai/walk.mjs) has four vertex lock marks, hip correction and keeps the lowest sole on the floor. The [current test](../../pipelines/hiyuki-iai/walk-audit.mjs) samples the builder at 60 Hz | Read back the baked version after interpolation between keys over all six loops. Separate contact-point transfer from real sliding. Keep the acting, breathing, eyes, neck, hair, cape and ribbons. |

### Test measurement of HIYUKI · Walk C

**Pick the right source.** Per the [HIYUKI profile](../production/character/hiyuki.md#acting-and-dialogue), Walk C is approved. [avatar.ts](../../apps/studio/avatar.ts) prefers the clip of the same name from the [acting layer](../../projects/studio-demo/content/characters/hiyuki-performance/index.ts). The GLB provides the rig and geometry. The original walk clip in the GLB is only 1.8667 s long. The [bake](../../pipelines/hiyuki-iai/performance-bake.mjs) in the acting pack is 11.2 s long, 672 intervals at 60 Hz. At the time of the survey, neither source had a separate run clip.

**Method.** Use GLTFLoader, fitCollar and AnimationMixer on the CPU, picking walk from acting.json.gz. No sound, no new clip built. The shortened SHA-256 of public/assets/hiyuki/HIYUKI.glb is 06c131c7d3e6, of the acting pack 9f1731529384. Measure the skinned vertices on body_00001001_1 using walk-audit's point set, taking root Y under 0.13 m and splitting by the sign of X. There are 1,912 points on the left and 1,925 on the right. Floor coordinate Y = 0. The numbers are results of isolated playback, not yet judged by eye in the Studio.

| Property | Result and consequence |
|---|---|
| Leg chain | The GLB uses upper_leg.L → lower_leg.L → foot.L → toes.L and the matching R side. GLTFLoader drops the dots. Thigh length about 374.36 mm and shin 392.31 mm on each side. Use the rig's measurements when solving IK. |
| Timing | One body loop of 56 source frames at 30 Hz has **4 steps**, that is two left → left cycles and about 128.57 steps/min. The whole clip has 6 body loops, 24 steps. Do not set one Nabe cycle equal to one HIYUKI body loop. |
| Forward and in place | When moving forward, the Studio adds 2.48675 m per body loop along +Z, equal to 1.3322 m/s. Measured with continuous travel across the boundary, total 14.9205 m. When in place, compensate exactly this distance once in the measurement. |
| Pose | The center between the two hips is 863.32–911.40 mm high. 3D knee bend left 6.08–65.51°, right 4.03–70.86°. The 3D measurement differs from the side-projection angle in the original post. Do not force the two sides to be symmetric. |

Measured from 0 to just before 11.2 s, taking the lower height of the two soles at each sample. Measured the XZ drift from the start of each declared lock interval, over 24 intervals. The first interval is joined across the loop boundary, subtracting the previous loop's travel. 0.5 mm is used as the survey threshold, per section 16 of the article. This threshold is not yet an acceptance standard.

| Rate | Samples | Lowest Y range (mm) | Samples with both soles above 0.5 mm | Largest XZ drift of the lock point (mm) |
|---|---:|---:|---:|---:|
| 60 Hz | 672 | −0.0016 to +0.0026 | 0 | 0.0034 |
| 120 Hz | 1,344 | −0.290 to +2.290 | 18 | 0.101 |
| 240 Hz | 2,688 | −0.290 to +2.290 | 42 | 0.101 |

**Check the support transfer at F34.75 in the body loop first.** The peak for the whole clip is at F90.75, that is 3.025 s, between two 60 Hz keys. Both soles are above the floor by about 2.29 and 2.41 mm. Also check F7.125–7.25 and F21.625–21.75 in each loop. The error appears between baked samples. No reason yet to rework the whole gait or tighten the sideways lock. bindWalk was rerun at 240 Hz on 2,688 samples. The builder keeps at least one sole on the floor throughout the clip. At 3.025 s, the builder's left/right Y is about 0 and 0.113 mm, while playback gives 2.290 and 2.410 mm. The builder brings the lowest sole back to the floor after each solve. Playback interpolates the solved keys without reapplying this step. Check close-up sole and full-body views. If the error is not visible or does not affect the motion, keep Walk C and add the test.

**HIYUKI timing table** uses F at 30 Hz from [contacts](../../pipelines/hiyuki-iai/walk.mjs). These are the times the XZ anchor is held, which differ from the real sole contact times.

| Mark | F−5 to 4 | F10–19 | F25–32 | F37–47 |
|---|---|---|---|---|
| Foot and vertex | Left 322 across the boundary | Right 2097 | Left 322 | Right 2097 |
| Point to inspect next | F7.125 | F21.625 | F34.75 | Boundary 56 → 0 |

The height peak of vertex 2097 alone in the last lock interval reaches 3.92 mm. Another part of the sole may still touch the floor. Track the heel, toe base and toe tip before concluding there is sliding.

## Scope of each stage

The batches below are the order of tool development. When going into production, still approve each step and each clip under the current workflow.

| Batch | Scope | Test conditions |
|---|---|---|
| A · Skill and reference sample | Add a pointer in SKILL.md to the gait document in references. Link from mechanics, audit and motion-sources. Add a CSV + BVH reader and a synthetic test in the skill's scripts. Normal test runs need no network or Blender. | Correctly detects the two double-support intervals, two flight intervals, the 13 lower-body transition samples, the knee peak and the X-drift case. Negative tests catch cm/m mix-ups, left/right swaps, missing samples, and a foot pulled down during flight. |
| B · Measure the target rig | Extend the sampler with optional configuration. Keep trace's old input structure. Add a per-foot report, a contact-point plot image and a data file. | A still sample, an even treadmill, heel-to-toe transfer, a support foot crossing the loop boundary and intentional sideways shift all give known results. Old tests still pass. |
| C · HIYUKI, Walk C only | Use the results above to recheck the approved version. Compare the builder, baked data and interpolation. Only try edits on a copy if there is a clearly visible fault. Measure again after export at 19 and in isolated playback at 20. | Before/after videos with matching cameras at 1× and 0.5×, front, side, gameplay angle, sole close-up at the worst frame. An error table and a separate decision for Walk C. |
| D · Run and step transitions | Design a separate light run loop for HIYUKI at step 08. After approval, test each clip at 09, and only then join walk → run and run → walk on the Studio stage. Keep the acting layer independent of the foot timing. | Correct support foot, intentional flight kept, no control lag, no steps added or lost. Check in place, moving forward, scrubbing, looping and returning to idle. |
| E · Conditional extension | On HIYUKI, test again with other shoes if there is approved input. Only extend surface correction when images clearly show a fault. | Separate shared rules from per-shoe configuration. Do not reuse vertex indices if the topology changes. |

### Data and measurements for batch B

- Store the rig id, hash, clip, rate, meter units, Y-up axis, forward direction and locomotion mode. Each leg declares thigh, shin, foot, toe base, heel position and toe tip in the local space of the matching bone. On HIYUKI use the chain measured above. When toe bones are missing, use virtual points and state the limit on measuring toe bend.
- Record each sample by second, continuous phase, phase within the loop, root pose, both hip centers, knees, ankles, the three sole points, the expected support interval and the observed state. Keep expected labels separate from detections so a missed step does not flatter the numbers. Use different enter and exit thresholds to avoid flicker. Record the largest penetration and its frame separately.
- For in-place and straight-line clips, add the expected forward travel to the contact point's XZ. For runtime, take world coordinates after all layers and convert to floor space. If real travel is already included, do not add it again. Without velocity, report only an estimate. When the contact point changes, close the old segment and open a new one. When crossing the loop boundary while the foot is still supporting, keep the same anchor.
- For each segment, report the largest XZ drift from the segment start (mm), total slide path length (mm), P50/P95 velocity (m/s), sample count and the observed share of support time. One sample is not enough to measure sliding. Compare the representative points with fixed vertex clusters at the heel and toe after deformation. Use only the lowest point of the whole sole to measure height.

### Order of trials on a copy

For Walk C, check the image first. If a gap shows during the support transfer, try adding a local key at the moment the lowest sole changes, then measure again at 240 Hz, keeping the facial acting marks unchanged. Do not raise full-body key density by default. The trials below are for remaining stride, sliding or step-transition faults.

1. **A/B timing and stride.** Play at least 10 loops with the same input and camera, repeating the baseline to measure variation. Compare compensated in-place and moving forward at 0.5× and 1×. Try phase correction and image playback speed matched to the measured stride separately. Keep 2.48675 m per body loop when walking. If it already passes, stop.
2. **Solve legs that are still wrong.** From the rotated hip center and the shoe's contact point, derive the ankle target. With lengths a, b and bend angle θ, the squared distance is a² + b² + 2ab cos θ. Subtract the squares of the two horizontal offsets and take the root to find the height difference. Then subtract the hip offset from pelvic tilt. If it is out of reach, report the error and adjust stride or pelvis first. Use a per-leg pole and keep the bend direction before the leg is nearly straight. Do not stretch bones.
3. **Foot roll.** Let the heel be the pivot while the toe lowers, let the shin advance while the sole is flat, move to the forefoot as the heel lifts. Fade the influence when leaving the ground. During double flight, turn off the pull to the floor. Measure again after blending. Limit bindWalk's step that brings the lowest sole to the floor to supported segments; do not use it in the flight phase of a run clip.
4. **Step joins.** Align phase on actual left/right contacts. Find the overlap of single-support intervals in the two clips, trying both left and right foot. Let the chest change first, the pelvis and legs within that overlap. If there is no suitable overlap, keep control response immediate and try a separate transition or the current smoothing. Do not wait half a loop before accepting input.
5. **Compare boundaries.** Read the last two and first two samples, compare velocity over real time, including a short last step. When looping use the interval [0,T), keeping the end key needed for interpolation while avoiding showing a beat twice. Test 30/60/120 Hz, a dropped frame, scrubbing and reset.

**Proposed criteria for the first trial.** For Walk C, keep walk-audit's source test and recheck the 24 intervals on the bake. The 240 Hz baseline is 0.101 mm sideways drift and 2.29 mm floor gap. Accept a fix only if it improves a visible fault while keeping the support transfer natural. Largest drift, floor penetration, knee pop and jerk across the boundary must not get worse beyond measurement error. Compare the same support intervals, keep all approved steps and flight intervals. Check 0 changes to hit, cancel, power, input or gameplay movement marks. Any new fault in the arms, sword, cape or full-body view needs a review. This is a planned internal target and needs calibrating against the baseline. If it fails, drop only the trial change and keep the old version.

## Reusable commands and prompts

PowerShell from the project root, Python 3.10 or later. The commands download the public source into a separate folder. Read the code before running it. After the download, the Python commands run offline.

```powershell
$study = New-Item -ItemType Directory -Path (Join-Path 'work' ('gait-' + [guid]::NewGuid()))
git clone https://github.com/na-bey/gait-motion.git "$study/source"
if ($LASTEXITCODE) { throw 'Could not download the source' }
git -C "$study/source" checkout --detach 2612fc64a7327f8a0c5cfdbe87585b9b916298c5
if ($LASTEXITCODE) { throw 'Wrong version' }
Push-Location "$study/source"
try {
  python -B -m unittest -v
  if ($LASTEXITCODE) { throw 'Tests failed' }
  python -B generate.py --out ../sample
  if ($LASTEXITCODE) { throw 'Sample generation failed' }
  Import-Csv ../sample/mix.csv | Where-Object { [int]$_.frame0 -in 143,150,293 }
} finally { Pop-Location }
node .agents/skills/aaa-combat-animation/scripts/check-motion.mjs
node .agents/skills/aaa-combat-animation/scripts/test-sampling.mjs
```

Per [Nabe's README](https://github.com/na-bey/gait-motion#readme), open a new Blender scene at 30 fps, import the BVH with Scale 0.01, Forward −Z, Up Y, Start 1, Quaternion, time scaling off. The data before import uses cm, +Z forward and +X to the character's left. Confirm with the pose and the leading leg after import before changing axes any further.

**Source-check prompt for batch A**

> Use $aaa-combat-animation in research mode. Read the Gait Motion README and code at the commit recorded in the plan. Run the tests and generate the three BVH/CSV pairs into a new folder in work. Read back the exported data. Report the double-support intervals, flight, peak knee and sideways drift of the same point at the left toe base F4–10. For mix, separate the upper and lower body phases and mark each support-transfer sample. Distinguish measurements on the sample set from the numbers the author gives for the character. Stop at the report; do not edit the rig.

**Re-measure prompt for HIYUKI · Walk C**

> Use $aaa-combat-animation in read-only check mode. Read walk from the HIYUKI acting pack and use the skin of the hash-checked GLB. Compare the builder with AnimationMixer at 60, 120 and 240 Hz. Separate the four support transfers per loop, over six consecutive loops. Measure vertices 322 and 2097 after forward compensation, together with the lowest point of each sole. Compare F34.5–35 in each loop, with 3.025 s first. Send front and side images with joint centers, sole close-ups, the numbers and what is still unverified. Keep Walk C intact.

**Light-run design prompt, when asked to reach step 08**

> Use $aaa-combat-animation to draw up a light-run timing table for HIYUKI from the leg-length measurements, the shoes and the Walk C style. Mark contact, compression, push, flight, leg recovery, both step-transition directions and a plan for keeping the facial acting layer. Do not derive the timing from the whole 56-frame loop. Use the Nabe sample only to check phase relationships. Preserve Walk C, the sword moves, expressions and voice. Stop at the timing table for approval before building.
