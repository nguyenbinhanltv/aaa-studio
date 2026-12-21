# Visual feedback loop · diagnose, change, verify

[Blender Motion Paths](https://docs.blender.org/manual/en/latest/animation/motion_paths.html) can display bone trajectories and keyed positions. Recalculate after edits. [Epic's animation debugging tools](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-debugging-and-optimization-in-unreal-engine) demonstrate synchronized animation inspection. [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots) warn that environment differences change pixels. The procedure below adapts those ideas to a controlled review.

## Capture a repeatable pair

Save candidate and baseline identifiers, scene, camera matrix, lens, target distance, input sequence, animation and simulation time, random seed, light, viewport, pixel ratio and renderer version. Use the same renderer for pixel differences. For cross-renderer checks compare landmarks and silhouettes. Warm shaders and wait for assets. Advance simulation deterministically, including secondary motion pre-roll. For history-dependent effects replay from the same initial state rather than seeking directly. Follow project audio and shutdown rules.

1. Capture the unchanged baseline twice first. If they differ, isolate nondeterminism before attributing changes to edits. Keep masks for genuinely unrelated regions only. Never hide the region under test.
2. Capture clean shaded, solid silhouette and effects passes. Use fixed side and gameplay views, with identical framing across variants. Compare the actual action clock as well as matching clip phase. Phase alignment alone can hide a delayed strike.
3. Make a contact sheet with rows for baseline and candidate, columns for two samples before the flagged event through two after. Include a wider strip of load, strike and recovery. Overlay unoccluded joint markers in a separate diagnostic pass. Render a normal-speed loop and quarter-speed replay.
4. For a nonempty silhouette compare intersection area divided by union area. Report empty masks as missing evidence. Compare wrist, heel and tip displacement in pixels normalized by a fixed reference body height. Compute visibility with depth when occlusion matters. A large difference localizes change. It does not establish which image looks better.
5. Choose one cause. For example, if the tip jumps in both world and screen traces inspect IK or keys. If only screen coordinates jump inspect camera or projection. If the clean pose is stable and the trail snaps inspect history reset and socket sampling. Revise one factor, then replay the exact pair and an unseen branch.

## Verify contact and stroke timing

Record separate frames for authored cue, closest measured approach, first sustained support, projected motion and gameplay confirmation. State the floor, surface offset, tolerance and sampling rate. Compare tip position with the actual contact surface. A near-ground minimum at an adjacent sample does not justify moving an effect or hit.

Import `beats({fps, marks, rows, radius: 2})` from [coverage.mjs](../scripts/coverage.mjs). Give strictly increasing integer cue frames and contiguous rows `{frame, tip:[x,y,z], root:[x,y,z]}` in metres at constant fps, including an extra frame outside each window for centered differences. Use a common world basis. Subtract the hips to isolate the sweep from travel, or the grip for blade motion relative to the hand. Compare with the absolute path for actual reach. For screen comparisons supply pixel x,y with z=0, keeping viewport and projection recorded.

Each result includes interval in ms, two-frame relative displacement at the cue, and peak centered speed in units/s within a disjoint window. A tie or zero speed gives a null peak. Widen a boundary peak before drawing conclusions, and flag unresolved truncation by a neighboring stroke. Record separate direction judgments when the camera moves. Never use peak speed as a hit detector. See [HIYUKI measurements](../../../../docs/planning/animation-research.md).

For the [R1 capture](../../../../projects/studio-demo/pipelines/hiyuki-student10/review-r1.mjs), pair each frame's `points.tip.stage` with `points.hips.stage` in `views['anh-film'].frames` or its wide counterpart. See [measure-r1](../../../../projects/studio-demo/pipelines/hiyuki-student10/measure-r1.mjs) for the pixel conversion and clock. Take marks from the authored sequence and verify against the current clip. Sound cues may differ.

## Is the weapon hidden or foreshortened?

Use for a hard-to-read pose or blade, especially when changing the camera seems to help. [Jason de Heras on melee framing](https://x.com/jasondeheras/status/1341627560505921538) suggests checking mutual obstruction. [Jude Morey's paired animation example](https://x.com/jude_morey/status/1581685116786864128) matches camera parameters between tools. The following measurement is a local adaptation.

1. Capture the clean image, viewport, camera world and projection matrices, rig landmarks and blocker transforms at the same tick. Convert everything to one space. Check reprojection against independent joints when undoing in-place translation. Test the preparation window separately from the cue and follow-through.
2. Import `sightline` from [sightline.mjs](../scripts/sightline.mjs). Pass `{camera, blockers, start, end, width, height, samples:128}` with a Three.js perspective camera, world Vector3 endpoints, viewport pixels and a flat list of opaque single-material meshes. Update world matrices before sampling. Include only the intended occluders, excluding the measured object. Use a depth pass for alpha cutouts, shader deformation or unusual culling. [Raycaster](https://threejs.org/docs/pages/Raycaster.html) uses the mesh raycast rules.
3. Assess the weapon line, grip arm and torso separately. The sampled straight segments are proxies. Record projected length, pixels outside frame, pixels behind blockers and remaining pixels. A short projection can arise from viewing down the weapon axis. A clear ray says nothing about contrast or other objects. Treat `end-on`, `depth-clipped` and null fractions as unresolved. Aggregate covered pixels divided by total in-frame pixels over a window with valid samples. Report missing frames.
4. Compare with no blockers, double sample density and a second angle. Change one camera parameter while holding timing fixed. Check other strokes, framing and body readability before proposing an edit. Validate on an actual replay. See the [paired-view example](../../../../docs/planning/animation-research.md) and [control tests](../scripts/test-sightline.mjs).

## Decision record

Record version, hypothesis, changed variable, trace times, before/after values, visible improvement, regressions, uncertain areas and links to actual frames. Keep an earlier candidate if a fix moves contact, breaks an approved transition or only hides the fault from one angle. Preserve the baseline until visual approval. When images are unavailable report a numerical audit only. Do not infer approval or generate a passing screenshot by overwriting the reference.
