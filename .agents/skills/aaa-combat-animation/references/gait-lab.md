# Gait Motion Lab · gravity, load and transfer

Use alongside [gait](gait.md) at workflow 00, 08, 09 and 18–20. [Nabe's second post](https://x.com/nabe_ai_dev_pt/status/2135025955135721672) links the [24-section article](https://x.com/i/article/2135018709534253056) and [Gait Motion Lab](https://github.com/na-bey/gait-motion-lab/tree/ff9599b90a14a932f018c80e59bf910113df4df5). The [mechanics](https://github.com/na-bey/gait-motion-lab/blob/ff9599b90a14a932f018c80e59bf910113df4df5/MECHANICS.md) define a synthetic steady stride on a level floor. Keep three records separate.

| Source | Applicable evidence |
|---|---|
| Article and prototypes | Design hypotheses and earlier experiments. Never mix the 55 kg example with the published F01 profile. |
| Lab export | One analytical model, 60 Hz with a 29-joint BVH projection. Forces, pressure paths and mass fractions are assumptions. Use [the older reader](../scripts/gait-reference.mjs) only on the first 27-joint, 30 Hz release. |
| Character after transfer | Its own proportions, poses, motion clock, mesh and equipment. Measure again. Without a target force model leave load, CoP and moments unknown. |

## Generate, inspect, compare

From the project root use Node 24, Three.js and Python 3.9+ with its standard library. The [runner](../scripts/gait-lab-run.mjs) calls the author's generator in a clean pinned local Git checkout and then the [reader](../scripts/gait-lab.mjs). Only use a trusted checkout. Obtain it once if missing. Do not run an unreviewed fork. The generated report and original interactive viewer are offline. Keep the [MIT notice](gait-lab-license.txt) with redistributed code.

```powershell
$s = '.agents/skills/aaa-combat-animation/scripts'
$lab = 'work/nabe-gravity/lab'
# First setup only, skip both commands for an existing pinned checkout.
git clone https://github.com/na-bey/gait-motion-lab.git $lab
git -C $lab checkout --detach ff9599b90a14a932f018c80e59bf910113df4df5

$run = "work/gait-lab-$([guid]::NewGuid())"
node "$s/gait-lab-run.mjs" --source $lab --out $run
node "$s/test-gait-lab.mjs" $run
node "$s/gait-lab-run.mjs" --source $lab --profile F01 --gesture 1 --out "$run-arms"
node "$s/gait-lab-run.mjs" --source $lab --profile F01 --posture 5 --out "$run-lean"
```

Open index.html from the new output. Compare audit.json with the identical profile and mode in each output. The default creates five matched walk/run pairs. To isolate one change choose F01, P10, G02, P05 or P06, with either posture 1–8 or gesture 1–3. Check speed, step, width and cadence before attributing a difference. The original Python tests also check the load-bearing contact hull, schematic paths and HTML consistency. Run them inside the lab checkout with `python -B -m unittest discover -s tests -v`. For existing exports skip generation and run `node "$s/gait-lab.mjs" $run`. Synthetic tests run without the checkout via `node "$s/test-gait-lab.mjs"`.

## Decisions from the article

**01–06 · Time and net force.** Use metres, seconds, kg, newtons and N·m. +X points to the character's left, +Y up and +Z forward. The lab uses mm for JSON landmarks, cm for BVH and metres for dynamics. A full stride spans two steps and excludes the duplicate endpoint. Use each actual touchdown, including asymmetry. Restore travel once. For a transition differentiate positions on the real clock, including the changing phase rate. A 2× time compression multiplies acceleration by four while gravity stays fixed. Compare force impulse, timing and peak separately. In a level periodic stride with no other external forces, vertical impulse equals body weight times period and net horizontal impulse vanishes. Do not impose this on acceleration, turns, a landing or moving platforms.

**07–11 · Load and balance.** Read contact, positive vertical load and flight separately. Store unloaded CoP as null. A combined CoP is the vertical-force-weighted average over loaded feet. Inspect left and right fore-aft forces before interpreting the sum. Force split in double support is underdetermined by motion alone. At 50 ms (F3) check whether the centre is still descending during upward acceleration. For a loaded foot the external contribution about the knee's X axis is `(copY-kneeY)*Fz - (copZ-kneeZ)*Fy`. Moving only CoP forward 10 mm changes it by `-0.010*Fy`. This sensitivity test holds pose and force fixed. It cannot identify muscle tension or net internal torque.

Use [segmentCentre](../scripts/gait-mass.mjs) on same-basis landmarks. Compare the pelvis with the 20-point weighted centre, its cyclic Gaussian smooth (sigma 0.048 stride) and the solved reference. Compare simultaneous raw/reference RMS separately from smoothed/reference fit. A small residual measures internal consistency. A single 1 mm spike at 60 Hz contributes −7.2 m/s² to a central second difference. Record filter, endpoints and sample rate. Never infer impact load from noisy skinned points or wrap a transition through a cyclic smoother.

**12–18 · Pose construction.** Separate hip pivot width, outer width, foot placement and pressure track. Change one at a time. Measure rest-relative rotation in the parent basis. Distribute cumulative pelvis-to-chest and chest-to-neck changes over the destination spine by link length. Inspect clavicle and scapula before altering an elbow. Recompute the full centre after a gesture. Resolve both legs at a common reachable pelvis height. Handle unreachable targets and a nearly parallel pole separately. Roll from heel to ball to toe. Compare knee and big-toe extension extrema and their times. Inspect eight phases from first contact through terminal swing. Treat path length, change rate and display cue as separate quantities. Cues are schematic, never EMG or actuators.

**19–22 · Running and validation.** Mark support from the soles first. Test a free-flight trajectory only on fully observed airborne intervals. A run can have continuous ground contact. Compare force shape, timing, joint angles and amplitude independently. Keep the original profile and reserve a second condition for validation. Avoid tuning to the same reference used for evaluation or treating age and stature presets as population targets.

**23–24 · Recheck after transfer.** Verify the compact BVH heel, ball and tip with FK, including the seam. The lab heel offset in foot-local cm is `[0,-0.102*leg_cm,-heel_cm]`. Never reuse it on another shoe. Reproject motion through destination rest axes, re-solve support on the target mesh, then check [secondary motion](secondary-motion.md) and [surface crossings](cloth-collision.md). Reload serialized data, sample keys and subframes, inspect clean views and preserve approved clips.

For HIYUKI, run `node projects/studio-demo/pipelines/hiyuki-iai/gait-mass-study.mjs` from the project root with the approved local model. It prints a JSON report for walk, jog and the authored mix at 60/120/240 Hz. The 14-point approximation uses a single torso and one point per foot, a fixed crown vertex, distal middle finger joints and toe-end vertices. It excludes equipment, cloth and hair mass. Only the proxy and hips contain continuous travel. Measure flight with the signed sole minima and [gait hysteresis](../scripts/gait.mjs). The ballistic residual is the vertical departure from a parabola through the first and last airborne samples. The endpoints change with the sampling rate and threshold. It is a review cue, never an automatic correction.

## Regression examples

From the project root with the default ten-clip output in $run, use PowerShell 7.4+ for byte-preserving redirection.

```powershell
node projects/studio-demo/pipelines/hiyuki-iai/gait-mass-study.mjs > "$run/hiyuki.json"
node "$s/test-gait-lab.mjs" $run "$run/hiyuki.json"
```

- **Check the contact clock.** The first left touchdown is F0 in the lab. In F01 run, 14 samples have zero vertical load but only 12 are airborne. At F3 the reference centre still falls at 0.636 m/s while the total upward reaction reaches 1.475 body weights. HIYUKI jog begins in support. At 60 Hz her F3 proxy rises at 0.323 m/s. The first observed left touchdown is F36, so the comparable sample is F39, descending at 0.382 m/s. At 240 Hz this becomes sample 142 → 154, descending at 0.419 m/s. Report the rate and event used.
- **Check both feet.** In F01 walk at F3, left and right forward forces are −44.87 and +63.75 N. Looking at the +18.88 N total hides the braking component. Moving the left CoP 10 mm forward changes the external knee contribution by −2.78 N·m. Reject a pressure point outside the contacting sole even when the moment equation balances.
- **Isolate a change.** With F01 run speed, cadence, step length and width held fixed, the raw lateral centre range is 7.38 mm by default, 7.17 mm with smaller arm swing (gesture 1) and 7.51 mm when leaning from the hips (posture 5). The solved vertical velocity at F3 stays the same. Use the other profiles as independent checks before generalizing.
- **Check between keys.** In HIYUKI jog at 240 Hz, lateral ranges are 19.88 mm at the hips and 8.79 mm for the proxy. The lowest sole reading changes from −0.0007 mm at 60 Hz to −0.1645 mm at 240 Hz (F78.25). Inspect the actual frame and scale before considering a correction. These are baselines for the pinned takes, never acceptance thresholds for a different rig.

## Example request

“Use the lab to compare one matched profile with smaller arm swing. List the fixed parameters, opposing fore-aft forces at F3, impulse, three centre trajectories, knee and toe peak times, and BVH sole errors. Then audit the actual character independently, state which quantities remain unknown and stop before changing any approved clip.”
