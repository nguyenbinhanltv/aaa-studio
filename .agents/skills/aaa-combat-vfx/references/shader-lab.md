# Shader Skills for WebGL2

Use this exercise at 11–18 for construction and 19–20 for verification. Keep the [approved motion](motion-vfx.md) and the [production workflow](workflow.md). The lab is separate from gameplay. Its five effects are new diagnostic studies, including an ice treatment of a pre-existing sword clip. Each quality comparison uses the same approved pose. Keep the hit window, pose and camera fixed when judging a material.

## Choose the smallest useful part

[Shader Skills](https://github.com/gokayfem/shader-skills/tree/6b5b79a60355a65126fede68501b22306bfc43be) provides 275 distinct function names in 25 modules. The [source skill](https://github.com/gokayfem/shader-skills/blob/6b5b79a60355a65126fede68501b22306bfc43be/skills/shader-art-coding/SKILL.md) targets Shadertoy and WebGL2. Read its [credits](https://github.com/gokayfem/shader-skills/blob/6b5b79a60355a65126fede68501b22306bfc43be/CREDITS.md) before using other studies. Keep the [MIT notice](https://github.com/gokayfem/shader-skills/blob/6b5b79a60355a65126fede68501b22306bfc43be/LICENSE) on extracted source. Separate gallery and external assets need their own review.

Match the modules to the existing 90 capabilities. The table covers the whole upstream library. Only the selected exercises below have been run on HIYUKI.

| Modules | Existing decisions | Reuse or defer |
|---|---|---|
| common, hash, pattern | 01–07, 11, 59, 64 | Use stable integer cell seeds, remaps and filtered stripes. Keep UV wrap and hash input units explicit. |
| noise, domain | 02–04, 07, 17–18, 34, 65 | Start with gradient noise. Add curl for direction or a warp for erosion. A two-level warpedFbm call evaluates five fBm stacks. Reduce octaves before changing the silhouette. |
| sdf2d, operators | 08–09, 19, 28–29, 61–63 | Shape a mask on the authored mesh. Test tangency, zero-length segments, min/max joins and a pixel footprint around each edge. |
| sdf3d, intersect, raymarch | 19, 22–23, 33, 67 | Intersect a finite proxy first. Distinguish true distances and conservative bounds. An authored scene map and a finite step cap are prerequisites for a ray marcher. |
| shading, transfer, color, tonemap | 05–06, 15, 39–40, 45, 49, 53–55 | Keep local normals, rim and radiance separate. Use Studio's final transform. Save spherical harmonics or spectral approximations for a measured lighting problem. |
| volume, atmosphere, water | 20–23, 31–32, 38, 67–68 | Integrate extinction in metres. Guard refracted depth. Evaluate caustics and sky scattering separately from the attack. |
| camera, post, temporal, debug | 25–27, 30, 37, 40, 47–48, 81–89 | Preserve the Studio camera. Inspect each contribution in isolation. Reject invalid history and measure on the actual renderer. |
| splat | 10–11, 16, 66 | Assess projected footprint and fill before using many translucent particles. Prefer a single mesh when its silhouette suffices. |
| architecture, foliage, relativity | Environment or special studies | Defer building facades, plant wind and light bending unless the brief explicitly needs them. |

Retain [P3](p3-production.md) for reference and timing evidence, [P4](p4-production.md) for priority, palette and rhythm, [P5](p5-production.md) for geometry, release and simulation, [P6](p6-production.md) for provider choices and rights and [P7](p7-production.md) for testing and retention. The existing UV, dissolve, SDF and ribbon exercises still apply. The new facilities are dependency extraction, host compilation, matched quality tiers and measured playback.

## Reproduce locally

From the repository root use Node 24, the project dependencies, Chrome, Python 3.10+ and Git. A trusted local checkout is required for the Python bundler. Obtain it once. The lab does not fetch any code or assets. The browser receives only the locally intercepted test resources. The skill keeps the generic parts: [bundle.py](../scripts/shader-lab/bundle.py), the five trial materials in [effects.mjs](../scripts/shader-lab/effects.mjs) and their [test](../scripts/shader-lab/test.mjs). The scene a trial runs on belongs to the project that owns the character: HIYUKI's rig, take, camera, trial windows, runner and review page are in `projects/studio-demo/pipelines/hiyuki-shader-lab/` and need the private model and sword assets. Another project copies that folder's shape for its own character.

~~~powershell
$s = '.agents/skills/aaa-combat-vfx/scripts/shader-lab'
$src = 'work/shader-study/upstream'
# First setup in a new location only
git clone --filter=blob:none --sparse https://github.com/gokayfem/shader-skills.git $src
git -C $src sparse-checkout set skills/shader-art-coding/glsl skills/shader-art-coding/scripts skills/shader-art-coding/references tests
git -C $src checkout --detach 6b5b79a60355a65126fede68501b22306bfc43be
python -I -B "$s/bundle.py" $src voronoiBorder gradientNoiseD
python -I -B "$s/bundle.py" $src curlNoise volumeStep
node "$s/test.mjs" $src
~~~

For a clean existing checkout skip clone and checkout. To compile the five helper groups independently, put glslangValidator on PATH for this shell and run `python -I -B "$s/bundle.py" $src --check`. Use `python -I -B "$s/bundle.py" $src temporalInBounds temporalDepthValid temporalFeatureValid temporalHistoryAge temporalBlendWeight temporalClipVariance --check` for history helpers. This checks GLSL definitions only. A history buffer also needs a runtime owner, reprojection and reset tests. No history buffer runs in the five trials.

[bundle.py](../scripts/shader-lab/bundle.py) uses the upstream parser to emit the selected helpers and dependencies in declaration order. With no function names it emits JSON with a module inventory and five dependency groups. It rejects unknown names and a missing scene map. Check overloads, globals and precision in the host. The upstream checker uses a Shadertoy wrapper. Use its standalone and require-compiler flags for a Shadertoy file. The [lab runner](../../../../projects/studio-demo/pipelines/hiyuki-shader-lab/run.mjs) instead compiles and links all 15 real Three.js material variants in WebGL2, checks errors, saves clean and layered frames, and tests replay, window boundaries and confirmed hits.

~~~powershell
$p = 'projects/studio-demo/pipelines/hiyuki-shader-lab'
$out = "work/ice-$([guid]::NewGuid())"
& 'C:/Program Files/Git/bin/bash.exe' -c 'LOCK_NAME=hiyuki-shader LOCK_EXCLUSIVE=1 bash tools/test/queued.sh node "$1/run.mjs" "$2" "$3" 48' -- $p $src $out
node "$p/test.mjs" $src $out --require-gpu
node "$p/review.mjs" $out
~~~

Use an unused output directory. Omit 48, LOCK_EXCLUSIVE=1 and --require-gpu for untimed image checks. To inspect existing measurements run only the scene's [test.mjs](../../../../projects/studio-demo/pipelines/hiyuki-shader-lab/test.mjs) with the matching source, output directory and --require-gpu. Without that flag the script can verify untimed image data. [review.mjs](../../../../projects/studio-demo/pipelines/hiyuki-shader-lab/review.mjs) writes a standalone HIYUKI-Shaders.html into the output only once. It embeds local captures. Keep it out of Git. Review the manifest, hashes, contact frames and timing samples together. A clean frame disables the effect but retains all render targets. Low is a simplified new control. Neither is an archived Studio VFX render.

## Port a helper

1. In [effects.mjs](../scripts/shader-lab/effects.mjs) use the fragment body's main function. Map screen pixels to the actual target size, UVs to the authored strip, positions to one named space and seconds to clip age. Feed hit age independently of decorative flow. Replace iChannel inputs with explicit samplers. A pause, seek or repeated frame must reconstruct the same result.
2. In the scene's view.mjs ([HIYUKI's](../../../../projects/studio-demo/pipelines/hiyuki-shader-lab/view.mjs)) bind the rig and camera. Use the signed distance to shape light on the weapon sweep. An analytical curve drawn directly across the screen will drift when the camera moves. Use fwidth before discard and avoid computing it across a wrapped discontinuity. Derive the normal in a matching coordinate space. The sample uses uniform scale. For periodic bands differentiate the continuous coordinate before fract. For radial spokes derive the footprint in Cartesian coordinates to avoid a false jump at the angular seam.
3. Render the opaque scene and its depth first. Sample only completed targets. Guard screen offsets against nearer foreground geometry. Store premultiplied radiance and coverage separately. For a pure additive layer set coverage to zero. Compose in linear light, then apply ACES and display conversion once. Preserve a single active effect per trial. Multiple transparent objects require a separate [layering test](crossing-layers.md).
4. Debug views 1–4 show signed field, coverage or feature mask, normals and a lighting contribution. In the vortex, normal view describes the bounding shell. Match camera and clip before comparing images. Check the new angle and the frames on either side of contact.

## Five transfer trials

Each row uses the 60 Hz Hiyuki_Loi_Giang take. Frame ranges are open intervals with zero effect at both ends. One frame is 16.67 ms.

| Trial | Trigger and key | Low → Medium → High | Reject when |
|---|---|---|---|
| Frost Blade Trail | F91, F85–100, key F93 | Mesh band → Bézier thread and gradient noise → secondary thread and three temporal pigment taps | The bright line floats away from the blade or old samples survive a rewind. |
| Crystal Fracture | F91, F91–113, key F98 | Facets → filtered veins → Voronoi edges, perturbed normals and guarded refraction | Fractures are painted over the foreground, or a miss spawns the cluster. This is a crack material and growth test. Detached shards need [release physics](rigid-fragments.md). |
| Frost Dissolve | F91, F91–115, key F101 | Height cutoff → gradient breakup → warped fBm | The cutoff swims with the camera, jumps at the UV seam or changes the actor. Only the test ice shell dissolves. |
| Cryo Vortex | F91, F61–91, key F79 | 8 steps → curl at 16 steps → 24 steps | The front hides the face, leaks through the floor or follows a past frame. A bounded sphere clips the volume against linearized opaque depth. |
| Frozen Impact | F231, F231–249, key F236 | Radial band → seeded rays → fine spokes and a guarded screen offset | The ring follows the weapon after contact, appears on miss or obscures the strike. |

Use the authored hit position for the ground projection. For the trail measure the curved mesh tip separately from the straight attack trace. The test samples eight substeps per frame over 12 frames, bounds interior smoothing to 25 mm and preserves the live endpoint. Use three weighted exposure samples for moving pigment only. For a history-based variant require valid reprojected coordinates, compatible depth and object identity, clamp to the current neighborhood and clear on seek, cancel, camera cut, resolution change or fresh cast. See [motion filtering](motion-filtering.md).

For [GPU evidence](gpu-attribution.md) alternate clean, Low, Medium and High at matched frames. After eight warm-up frames per variant, record median and nearest-rank p95. Reject disjoint or missing queries. The query covers the full isolated scene and composition. Wall time includes a blocking pixel readback. It cannot substitute for GPU timing. These numbers set no Studio frame-rate guarantee. Retest overlap and the actual display resolution before choosing a shipping tier.

## Evidence from the pinned study

Three.js r180, Chrome 159, ANGLE D3D11 on GeForce RTX 3060 Ti, 960 × 540 at DPR 1, linear half-float targets, ACES display pass. The 48 warm samples per condition cycle through the key frame and its two neighbors. GPU queries returned 960 of 960 samples with no disjoint interval. Measured milliseconds include the actor, depth pass, layer and composite.

| Trial | Off median | Low median | Medium median | High median | High p95 |
|---|---:|---:|---:|---:|---:|
| Trail | 0.935 | 0.995 | 1.016 | 1.051 | 2.747 |
| Crystal | 0.922 | 0.973 | 0.977 | 1.080 | 2.881 |
| Dissolve | 0.967 | 0.997 | 1.006 | 1.127 | 3.041 |
| Vortex | 0.913 | 1.689 | 2.506 | 3.037 | 6.596 |
| Impact | 0.969 | 1.066 | 1.098 | 1.196 | 2.924 |

Treat small changes in the tail cautiously. Start the next overlap trial at Medium for the vortex (p95 4.220 ms). The crystal adds eleven calls. Consider instancing before scaling up simultaneous bursts. For the sword, the mesh end is 160 mm off the nominal straight axis. Sampling the visible tip avoids changing the authored hit or editing the rig.

The tests sample the [clip clock](../../../../projects/studio-demo/pipelines/hiyuki-shader-lab/clock.mjs) at simulated 30/60/120 Hz. These are visibility tests. The rendered sequences use the 60 Hz source frames. A confirmed hit is supplied by the lab, and the miss case is injected. This study does not establish gameplay contact, multi-cast stability, performance at native display resolution or final character lighting.
