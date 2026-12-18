# Visual feedback loop · diagnose, change, verify

[Blender Motion Paths](https://docs.blender.org/manual/en/latest/animation/motion_paths.html) can display bone trajectories and keyed positions. Recalculate after edits. [Epic's animation debugging tools](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-debugging-and-optimization-in-unreal-engine) demonstrate synchronized animation inspection. [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots) warn that environment differences change pixels. The procedure below adapts those ideas to a controlled review.

## Capture a repeatable pair

Save candidate and baseline identifiers, scene, camera matrix, lens, target distance, input sequence, animation and simulation time, random seed, light, viewport, pixel ratio and renderer version. Use the same renderer for pixel differences. For cross-renderer checks compare landmarks and silhouettes. Warm shaders and wait for assets. Advance simulation deterministically, including secondary motion pre-roll. For history-dependent effects replay from the same initial state rather than seeking directly. Follow project audio and shutdown rules.

1. Capture the unchanged baseline twice first. If they differ, isolate nondeterminism before attributing changes to edits. Keep masks for genuinely unrelated regions only. Never hide the region under test.
2. Capture clean shaded, solid silhouette and effects passes. Use fixed side and gameplay views, with identical framing across variants. Compare the actual action clock as well as matching clip phase. Phase alignment alone can hide a delayed strike.
3. Make a contact sheet with rows for baseline and candidate, columns for two samples before the flagged event through two after. Include a wider strip of load, strike and recovery. Overlay unoccluded joint markers in a separate diagnostic pass. Render a normal-speed loop and quarter-speed replay.
4. For a nonempty silhouette compare intersection area divided by union area. Report empty masks as missing evidence. Compare wrist, heel and tip displacement in pixels normalized by a fixed reference body height. Compute visibility with depth when occlusion matters. A large difference localizes change. It does not establish which image looks better.
5. Choose one cause. For example, if the tip jumps in both world and screen traces inspect IK or keys. If only screen coordinates jump inspect camera or projection. If the clean pose is stable and the trail snaps inspect history reset and socket sampling. Revise one factor, then replay the exact pair and an unseen branch.

## Decision record

Record version, hypothesis, changed variable, trace times, before/after values, visible improvement, regressions, uncertain areas and links to actual frames. Keep an earlier candidate if a fix moves contact, breaks an approved transition or only hides the fault from one angle. Preserve the baseline until visual approval. When images are unavailable report a numerical audit only. Do not infer approval or generate a passing screenshot by overwriting the reference.
