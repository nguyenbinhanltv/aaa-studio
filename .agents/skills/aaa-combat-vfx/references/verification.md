# Timing, visual and performance review

## Offline revision diagnostics at 19

[review_delta.py](../scripts/review_delta.py) supplements compare.mjs. It prints JSON only. Set $s to the skill scripts directory. With Python, Pillow and NumPy use registered opaque PNGs from identical cameras, clean pose, background, exposure and frame. For R3 compare an approved previous candidate against this revision if available. Skip image metrics for repainted, unmatched or unrelated scenes.

```powershell
python -B "$s/review_delta.py" image clean.png approved.png take.png --threshold 24 --protected face.png
python -B "$s/review_delta.py" image clean.png approved.png take.png --threshold 24 --roi cast.png --gap opening.png
python -B "$s/review_delta.py" time prior-measure.json take-measure.json --fps 60
```

Use actual clip fps. Both reports must come from measure.mjs on the same mapped clip with identical regions and settings. Positive times mean later, shared or missing layers stay unknown. This measures area timing, never damage. For images each pixel counts if any absolute RGB code difference from clean reaches the threshold. Compare several thresholds above the observed repeat noise. Centroid is take minus target, positive down and right. The optional white-on-black mask marks protected pixels. Change inside it may be lighting, so inspect visually before inferring occlusion. Empty union has no overlap score. These checks cannot grant approval or establish fidelity.

For a reconstruction, [inspect consecutive frames](reconstruction.md#02--locate-changes) around onset, reversal and decay on the aligned split movie. For numerical diagnostics use the original registered PNGs before labels, compression or resizing. Keep masks identical across candidates. They are opaque full-size PNGs with white marking the region (grayscale ≥128).

- `--roi` restricts silhouette, overlap and centroid to pixels valid in all three frames. Record the excluded region and why. The protected cue is measured independently even outside that region.
- `missing_pixels` counts target changes absent in the take. `extra_pixels` counts the reverse. An equal total area can hide a displaced contour. Check which side loses pixels before changing width.
- `--gap` tests a deliberate opening such as a crescent interior. The denominator is the number of gap pixels inside the ROI. `target_fraction` and `take_fraction` measure changed pixels there. `newly_filled_fraction` counts only changes present in the take and absent in the target, divided by that same denominator. Inspect the unlit pass before blaming geometry for light spill.

## Maintenance checks

From the skill directory run each command independently. Requires Node and Python with Pillow and NumPy. FFmpeg enables the variable-frame-rate sheet test. Report a skip if unavailable. These checks use synthetic data and no game, editor, network or cloud credits.

```powershell
python -B scripts/test_upgrade.py
node scripts/test.mjs
node scripts/spec-check.mjs assets/spec.sample.json
node scripts/seek-check.mjs assets/effect.sample.mjs
```

These tests check file links, row structure, numerical behavior and example contracts. They do not demonstrate artistic acceptance, renderer correctness, actual user consent or GPU performance.

## Offline event audit

From the project root run the synthetic trace and regression checks.

```powershell
$d = ".agents/skills/aaa-combat-vfx"
node "$d/scripts/audit.mjs" "$d/assets/trace.json"
node "$d/scripts/test.mjs"
```

For a real capture replace the sample path with a UTF-8 JSON trace. Use one monotonic timebase in milliseconds, ordered by actual emission, with unique string cast IDs. Include the entire lifetime and tail. Select toleranceMs from the presentation requirement. The example 17 ms is illustrative. Exit codes are 0 for consistent events, 1 for mismatches and 2 for malformed input or read errors.

- start creates a cast. end or cancel exits it. A hit is an actual confirmed contact expected to produce one primary impact. Encode hit and target as strings, unique as a pair within the cast. Use separate hit IDs for repeat contacts. Exclude intentionally silent hits and secondary sparks. For coalesced bursts define one logical confirmation per displayed burst before using this contract.
- impact records the first visible primary response. It may arrive after exit for a previously confirmed hit within tolerance. A miss has neither event. Give projectiles that outlive their parent their own cast lifetime.
- open and close describe tracked resource leases. Use an individual layer string per concurrent lease. A close may follow exit for a fading tail. The checker detects outstanding leases at trace end, not silent GPU leaks or an excessively long but closed tail.
- Report individual delays. A logged spawn time measures scheduling only. To measure presentation use observed visible-frame timestamps. This script neither captures game events nor verifies shader output.

## Spec, seek, measure and compare

Run these for an effect built with the [workflow](workflow.md). Exit codes match the audit: 0 consistent, 1 problems found or a tool failed, 2 unreadable input.

```powershell
$d = ".agents/skills/aaa-combat-vfx"
node "$d/scripts/spec-check.mjs" spec.json
node "$d/scripts/seek-check.mjs" effect.mjs
bash tools/test/locked.sh node "$d/scripts/capture.mjs" --character <name> --move <move> --out work/vfx-ref/<name>/<move> --pass take
node "$d/scripts/measure.mjs" --spec spec.json --clean clean.mp4 --take take.mp4 --out take-measure.json
node "$d/scripts/compare.mjs" --spec spec.json --ref ref.mp4 --take take.mp4 --out compare --measure take-measure.json
node "$d/scripts/compare.mjs" --strip before,after --dir work/vfx-ref/<name>/<move> --frames 23,27,31
```

- spec-check runs at step 10. It checks frame order, beats, depth constraints, outcomes and the coverage budget. It cannot judge the design.
- seek-check runs from step 11. It draws every frame for hit, miss and cancel, revisits frames in both directions and compares a cold jump with playing up to the frame. It needs no GPU and cannot see shader output.
- capture plays the move in the game with the effect layer off and on and writes both passes indexed by clip frame, with the camera of every frame. Run it under the test lock. It is the only source of `clean.mp4` and `take.mp4`, so two sessions get the same pictures. Two captures of the same code are identical up to the first contact and can then differ, because the game's hit feedback uses random numbers: about 0.5% of the picture in an earlier trial. Measure repeat variability per scene before interpreting small differences. The strip's rows follow `--strip` and its columns follow `--frames`.
- measure reads what the effect adds to the clean take, per layer, inside the layer's `region`: first, peak and last frame above a fifth of the peak, coverage, and the long side of the bounding box in character heights at the target's distance. Use `--mode diff` for dark layers and `--target` for the reference clip. A generated clip repaints the whole picture, so its numbers are rough: confirm them on the frames. Layers that share a window are reported as `shared` and measured together. A screen flash or dim counts across the whole picture, so read the coverage of other layers on a frame without it or raise `--threshold`. Thickness is not measured.
- compare runs at step 19. Capture the take from the recorded camera at the spec's frame rate with the HUD hidden. The target is retimed through `reference.map`, so both halves show the same clip frame. Report per layer the timing error in frames and the length and coverage ratios. Show the accent sheet beside the numbers. Never merge them into one score.
- Freeze at the hero frame and orbit to at least four positions, one of them low. A generated target has a single view, so the orbit is the only evidence of depth.
- After warm-up, count the programs compiled during a fight. The expected number is zero.

## Compare matched renders

Use identical camera, resolution, light, seed, hardware and simulation history. Replay from entry for stateful effects. Compare clean, core only, complete and reduced effects at the same input times. Inspect two frames on each side of release, contact and exit as well as normal-speed playback. Review whether warnings, pose and contact remain legible on bright and dark backgrounds. Check reduced motion and rapid recasts. Record any whiteout or flicker by time and affected region. A screenshot difference alone cannot establish readability or flash safety.

For quantitative comparison, define masks for face, target and warning. Compare the fraction of each region obscured by effect coverage using a diagnostic mask pass. For additive light compare luminance before and after compositing in the same color space. Do not infer overdraw from final brightness. For an approximate overlap heatmap accumulate one unit per surviving effect fragment in a separate diagnostic target with matching depth test, discard rules and geometry. This excludes early work and says nothing about shader complexity.

## Performance experiment

[Three.js renderer statistics](https://threejs.org/docs/pages/WebGLRenderer) track draw activity. For multiple passes turn automatic counter reset off for the measurement, reset once per frame and restore prior settings. Record shader warm-up separately from repeated casts. For GPU time use asynchronous [WebGL timer queries](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) when supported, wait for availability and discard disjoint results. Otherwise report frame time with no GPU attribution.

1. Compare the same scripted fight with VFX off, core only and full effects. Capture cold activation, steady repeats, overlapping casts and recovery. Report device, browser, resolution, DPR, sample count, median, p95, p99, worst frame, calls, active leases and target memory. Separate headless diagnostics from target hardware.
2. Frame budgets for the entire scene are 16.67 ms at 60 Hz and 8.33 ms at 120 Hz. Inspect paired frame deltas. Avoid subtracting unrelated percentile values as if they measured a single pass.
3. Halve effect resolution with count fixed. Then hold resolution and reduce instances. A fill-rate response suggests [transparent overdraw](https://dev.epicgames.com/documentation/unreal-engine/using-transparency-in-unreal-engine?lang=en-US). Investigate draw overhead, simulation and sorting separately. Estimate target bytes from physical dimensions × bytes per pixel × attachments × copies, including depth, samples and mip levels as applicable.
4. Reduce screen coverage and stacked transparencies, then simulation resolution, branches and distant decorations. Preserve trajectory, warning geometry and primary feedback. [Epic's scalability guide](https://dev.epicgames.com/documentation/unreal-engine/scalability-and-best-practices-for-niagara) discusses instance overhead even with pooling. Verify bounded resource counts after repeated cancellation, resize and scene disposal.
5. Record the baseline, hypothesis, single change, measured result, regression checks and untested cases. Only claim visual success for frames actually reviewed.

In the project Studio, the "Hồ sơ" tab's step 20 runs part of item 1 on the source it has open: layers off, the core layers the user marks, and all layers, each a cold run and three repeats played frame by frame, as records of the Studio's performance table, and writes `perf.md` with device, browser, resolution, DPR, median, p95, worst frame, draw calls and the programs linked after warm-up. It has no GPU attribution, no overlap or recovery and no target hardware: list those as untested. The Studio page shares the GPU with whatever else runs, so take its numbers when the machine is idle.
