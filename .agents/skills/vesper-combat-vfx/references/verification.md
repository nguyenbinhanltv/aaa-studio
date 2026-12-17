# Timing, visual and performance review

## Offline event audit

From the project root run the synthetic trace and regression checks.

```powershell
$d = ".agents/skills/vesper-combat-vfx"
node "$d/scripts/audit.mjs" "$d/assets/trace.json"
node "$d/scripts/test.mjs"
```

For a real capture replace the sample path with a UTF-8 JSON trace. Use one monotonic timebase in milliseconds, ordered by actual emission, with unique string cast IDs. Include the entire lifetime and tail. Select toleranceMs from the presentation requirement. The example 17 ms is illustrative. Exit codes are 0 for consistent events, 1 for mismatches and 2 for malformed input or read errors.

- start creates a cast. end or cancel exits it. A hit is an actual confirmed contact expected to produce one primary impact. Encode hit and target as strings, unique as a pair within the cast. Use separate hit IDs for repeat contacts. Exclude intentionally silent hits and secondary sparks. For coalesced bursts define one logical confirmation per displayed burst before using this contract.
- impact records the first visible primary response. It may arrive after exit for a previously confirmed hit within tolerance. A miss has neither event. Give projectiles that outlive their parent their own cast lifetime.
- open and close describe tracked resource leases. Use an individual layer string per concurrent lease. A close may follow exit for a fading tail. The checker detects outstanding leases at trace end, not silent GPU leaks or an excessively long but closed tail.
- Report individual delays. A logged spawn time measures scheduling only. To measure presentation use observed visible-frame timestamps. This script neither captures game events nor verifies shader output.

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
