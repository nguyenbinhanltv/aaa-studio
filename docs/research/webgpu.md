# Feasibility of moving to WebGPU

The cost of moving the Studio from `WebGLRenderer` (WebGL2) to three 0.180's `WebGPURenderer`. Research only: the renderer has not been changed and no dependency has been added. Measured on 2026-12-19.

**Recommendation: keep WebGL2, do not schedule a move.** The trial shows no speed gain for a Studio scene, and 32 source files, the post-processing chain and every effect of the VFX library are GLSL, which `WebGPURenderer` cannot run. Section 6 lists the conditions for looking again.

## 1. Summary by part

"Lines" is the number of matching lines from `git grep -c`; the commands are in section 2. A "round" is a few commits, each passing tsc, deadcode and docs, plus one full gate run.

| Part | Now | With `WebGPURenderer` | Work | Rounds |
|---|---|---|---|---|
| Renderer setup, `renderer()` in `packages/renderer/render.ts` | Synchronous constructor, soft PCF shadows, ACES, sRGB | Needs `await renderer.init()`; all the settings exist. `compileAsync` builds for the canvas target but the frame draws into an internal half-float target, so pipelines get rebuilt (section 3) | Asynchronous startup; warm up into the frame's target | 1 |
| Post-processing chain, `packages/renderer/render.ts` | `EffectComposer`: `RenderPass`, `UnrealBloomPass`, one `ShaderPass`, `SMAAPass`, `OutputPass`; distorted half-resolution half-float target | `PostProcessing` with `pass()`, `bloom()`, `smaa()`, `renderOutput()` (all in three 0.180). The 35-line GLSL post shader (refraction, chromatic aberration pulse, color grading, ten flash styles) must be rewritten in TSL | Port and compare frame by frame with reference images | 2 |
| Custom materials in the source | At `56820f0`: 32 of the 89 `.ts` files in `src/`: 63 `ShaderMaterial` lines in 29 files, 11 `onBeforeCompile` in 9 files, 30 GLSL chunk patches in 10 files (such as Qingxiao's blade style, since removed, replacing `void main()`) | `ShaderMaterial` reports `NodeMaterial: Material "ShaderMaterial" is not compatible.`; `onBeforeCompile` is never called (three's WebGPU path does not reference it), so patched materials lose their look without any error | Rewrite each one in TSL; approved looks (Qingxiao's cel shading, the blade) need reference-image comparison | 6 to 7 |
| Weight overlay, `apps/studio/rig.ts` | One `ShaderMaterial`, 8 `#include` lines for skinning | As above | TSL node material reading `skinIndex`, `skinWeight` | ½ (with the row below) |
| Studio measuring tools | The warm audit (tools/studio/warm-audit.mjs until 2026-12-21) hooked `WebGL2RenderingContext.shaderSource`; tests and the performance HUD read `renderer.info.programs` | No WebGL calls, no `info.programs`; the WebGPU backend also counts shadow passes (73 draws versus 37 for WebGL on the same frame); info resets itself on the renderer's animation loop, not on each `render()` | Hook `GPUDevice.createRenderPipeline` and `createRenderPipelineAsync` (the trial did this, with labels); `info.autoReset = false`; reset the draw-call thresholds | 1 |
| Own VFX library (the rooms) | 175 `ShaderMaterial` lines in 31 files, 28 `onBeforeCompile` in 21 files, 45 chunk patches in 21 files; 12 files create their own `WebGLRenderer` | Does not run until ported | Rooms have their own canvas, so they can stay WebGL next to a WebGPU main frame (0 rounds); porting all of them is about 3 files per round | 0, or 8 to 10 |
| 98 reference effects (`vendor/00gamedevs`) | Written for three 0.187.0 and WebGL2: 801 `ShaderMaterial` lines in 98 files, 465 `onBeforeCompile` lines in 65, 310 chunk patches in 66, render targets in 73 | Does not run. Third-party files, kept byte-identical per the manifest; cannot be ported in place | Keep a WebGL renderer forever. Placing them in the scene would need a second WebGL canvas over the WebGPU frame | cannot be ported |
| Startup bundle | `three.core.min.js` + `three.module.min.js` 720 032 B | `three.core.min.js` + `three.webgpu.min.js` 960 904 B (+240 872 B); both renderers 1 299 812 B | Raw minified files, before tree-shaking | — |

**Total:** the main frame alone (the first five rows) is about 11 rounds; porting the own library too is about 20. The 98 reference effects stay WebGL, so a WebGPU Studio is always a two-renderer Studio.

## 2. Inventory commands

Run from the project root. `git grep -c` counts matching lines per file; the comments are the results on `56820f0`. The grep commands read that commit itself (at the time the code was in `src/` and the VFX library was in the skill), so they give the same results even though HEAD has moved. The library folder is found through the prism-lab.mjs file it used to contain.

```sh
R=56820f0; L=$(git ls-tree -r --name-only $R | grep '/prism-lab\.mjs$' | xargs dirname); V=$L/00gamedevs
c(){ git grep -cE "$1" $R -- "${@:2}" | awk -F: '{s+=$NF; n++} END{printf "%d lines / %d files\n", s, n}'; }
c 'new [A-Za-z_.]*ShaderMaterial\(' src           # 63 lines / 29 files
c 'new [A-Za-z_.]*ShaderMaterial\(' $L ":!$V"    # 175 lines / 31 files
c 'new [A-Za-z_.]*ShaderMaterial\(' $V           # 801 lines / 98 files
c 'RawShaderMaterial' src $L                      # 1 lines / 1 files (one vendor file)
c 'onBeforeCompile *=' src                        # 11 lines / 9 files
c 'onBeforeCompile *=' $L ":!$V"                  # 28 lines / 21 files
c 'onBeforeCompile *=' $V                         # 465 lines / 65 files
c 'WebGLRenderTarget|new [A-Za-z_.]*RenderTarget\(' $V   # 140 lines / 73 files
git grep -l 'new T.WebGLRenderer\|new THREE.WebGLRenderer\|new WebGLRenderer' $R -- $L ":!$V" | wc -l   # 12
git grep -lE 'new [A-Za-z_.]*ShaderMaterial\(|onBeforeCompile *=|\.replace\(\s*["'"'"'`](#include|void main)' $R -- src | wc -l   # 32
git ls-tree -r --name-only $R -- src | grep -c '\.ts$'   # 89
```

GLSL chunk patches, meaning a `.replace(` whose first argument is a `#include <chunk>` or `void main` string (including calls that span several lines), counted on a checkout of `56820f0`:

```sh
p(){ git ls-files -z "$@" | xargs -0 perl -0777 -ne '$c+=()=/\.replace\(\s*["\x27`](?:#include\s*<\w+>|void main)/g; $f++ if /\.replace\(\s*["\x27`](?:#include\s*<\w+>|void main)/; END{print "$c patches / ".($f+0)." files\n"}'; }
p src            # 30 patches / 10 files
p $L ":!$V"      # 45 patches / 21 files
p $V             # 310 patches / 66 files
```

Post-processing chain, weight shader, versions and sizes, on the current tree:

```sh
grep -oE "new (EffectComposer|RenderPass|UnrealBloomPass|ShaderPass|SMAAPass|OutputPass)" packages/renderer/render.ts   # six passes, in that order
sed -n '/fragmentShader: `uniform sampler2D tDiffuse/,/gl_FragColor=vec4(c,1.);}`/p' packages/renderer/render.ts | wc -l   # 35
grep -c "#include" apps/studio/rig.ts              # 8
grep -rl onBeforeCompile node_modules/three/src/renderers/common node_modules/three/src/materials/nodes node_modules/three/src/nodes | wc -l   # 0
node -p "require('./node_modules/three/package.json').version"   # 0.180.0
git show $R:$V/manifest.json | node -p "const m=JSON.parse(require('fs').readFileSync(0,'utf8')); m.three+' '+m.assets.length"   # 0.187.0 98
wc -c node_modules/three/build/three.core.min.js node_modules/three/build/three.module.min.js node_modules/three/build/three.webgpu.min.js   # 381124, 338908, 579780
powershell -NoProfile -c "(Get-Item 'C:\Program Files\Google\Chrome\Application\chrome.exe').VersionInfo.ProductVersion"   # 159.0.8154.59
```

## 3. The trial

`work/x1-webgpu/` (outside Git, like all of `work/`): `work/x1-webgpu/index.html`, `work/x1-webgpu/main.js` and `work/x1-webgpu/run.mjs`, with a copy of the skinned model of the project's second character at the time (35 meshes, 2 skins, 45 clips; removed from the project on 2026-12-20). One scene: the model playing an idle clip, a gray floor, a grid, a hemisphere light and one key light casting 2048 px shadows, 1366 x 768, pixel ratio 1, no post-processing. The same scene runs three ways: `WebGLRenderer` (current), `WebGPURenderer` on the WebGPU backend, and `WebGPURenderer` with `forceWebGL` (WebGL2 backend). A script at the top of the page counts `GPUDevice.createRenderPipeline`, `createRenderPipelineAsync`, `createShaderModule` and `WebGL2RenderingContext.linkProgram` before three loads.

Steps: warm up as `packages/renderer/render.ts` does (`compileAsync` with a hidden probe shown, then two frames), one "switch" (change to the `Run` clip and show the warmed probe for 30 frames), one extra cold probe after warm-up (proving the counter can see a link), 240 timed frames, 120 consecutive frames with GPU sync, then `renderer.info` for one frame.

```sh
bash tools/test/locked.sh node work/x1-webgpu/run.mjs 2
```

System Chrome headless, `--mute-audio`, port 14297; writes `work/x1-webgpu/results.json`. The query `r=webgpu`, `r=webgpu-gl` or `r=webgl` picks the renderer; `warm=fb` builds into the WebGPU renderer's internal frame target; `glsl=1` adds a GLSL `ShaderMaterial`.

### Counts (identical in the last three runs)

| | `WebGLRenderer` | `WebGPURenderer`, WebGPU | `WebGPURenderer`, WebGL2 backend |
|---|---|---|---|
| Created by `compileAsync` | 10 programs | 39 pipelines (37 async), 48 shader modules | 37 programs |
| Created on the first frame | 6 (shadow depth) | 20 | 1 |
| Created during the switch, normal warm-up | **0** | **1** (`MeshPhysicalMaterial` probe) | **0** |
| Created during the switch, warm-up into the frame target (`warm=fb`) | — | **0** (first frame: 1, the output pass) | **0** |
| Cold probe (counter check) | 1 | 1 pipeline, 2 modules | 1 |
| `renderer.info`, one frame | 37 calls, 151 730 triangles, 39 geometries, 18 textures, 17 programs | 73 draws, 303 459 triangles, 40 geometries, 19 textures, no `programs`; 59 pipelines in cache | 38 draws, 151 731 triangles, 40 geometries, 19 textures, no `programs`; 39 pipelines in cache |
| One GLSL `ShaderMaterial` (`glsl=1`) | Draws | Error `NodeMaterial: Material "ShaderMaterial" is not compatible.` | Same error |

Why the switch on WebGPU links a pipeline: with tone mapping or sRGB output, `WebGPURenderer` draws into an internal frame target and then copies it out, but `compileAsync` builds for the current target, which is the canvas. Pipelines are keyed by target format, so what was warmed is rebuilt on first use: the 20 first-frame pipelines are the floor, the grid, the model's two materials and the output pass, according to their labels. Setting `_getFrameBufferTarget()` (a private member) as the target during `compileAsync` fixes it (switch: 0). Unlike `WebGLRenderer.compile`, which walks hidden objects too, `compileAsync` only builds visible objects, so the step in `warmup()` that flips the hidden pool is still needed.

### Timings (recorded only)

The range of six samples over the last three runs of the command above. The numbers change with machine load; only the order between renderers means anything.

| | `WebGLRenderer` | `WebGPURenderer`, WebGPU | `WebGPURenderer`, WebGL2 backend |
|---|---|---|---|
| `init()` | 7.1–8.0 ms | 23.9–29.3 ms | 7.1–8.5 ms |
| `compileAsync` | 30.6–114.9 ms | 420.6–465.6 ms | 215.7–397.5 ms |
| CPU time in `render()`, median | 0.9–1.1 ms | 1.5–1.7 ms | 1.2–2.0 ms |
| 120 frames with GPU sync, per frame | 0.51–0.66 ms | 0.56–0.81 ms | 0.81–1.98 ms |
| Animation frame interval, median | 9.7–9.9 ms | 9.7–9.8 ms | 9.6–9.9 ms |

The animation frame interval is headless Chrome's own pace; with one character, no renderer reaches it. `WebGLRenderer.compile` is fast on the second page of a run because Chrome keeps compiled programs per browser process. The first run after copying the trial is slower for every renderer (cold shader cache).

### Headless Chrome on this machine

Chrome 159.0.8154.59 (`work/x1-webgpu/run.mjs` also prints it through `browser.version()`). Headless with only `--mute-audio`, `navigator.gpu` gives a hardware adapter: vendor `nvidia`, architecture `ampere`, not a fallback, `maxTextureDimension2D` 16384, 16 storage buffers per stage, 22 features including `timestamp-query`, `shader-f16`, `subgroups` and `texture-compression-bc`. WebGL2 is ANGLE on Direct3D 11, NVIDIA GeForce RTX 3060 Ti. The gate can test WebGPU on this machine without extra flags; other machines may have only a fallback adapter or none.

## 4. Against the Studio's rules

- **`compileAsync` and 0 program links between switches** (the warm-up rule). Achievable, but only through the private member `_getFrameBufferTarget`, and only after one full frame because the output pass is built on the first draw. With the normal call the Studio uses now, the WebGPU backend links 1 pipeline during a switch.
- **`renderer.info`.** `info.programs` is gone; counting pipelines needs the private `_pipelines.caches` or a `GPUDevice` hook. Draw and triangle counts change meaning (shadow passes included, 73 versus 37), so the hard threshold "draw calls equal `renderer.info.render` of the same frame" and every recorded baseline must be reset. Info must be reset by hand (`autoReset = false`) because the renderer resets on its own animation loop.
- **The 98 reference effects and the own library.** All GLSL for WebGL: they do not run on the WebGPU backend, and vendor files must not be edited. Each room has its own WebGL renderer, so it can live on as WebGL; mixing a WebGPU main frame with WebGL rooms means two kinds of GPU context, with no shared textures.
- **Chrome version.** Version 159 on this machine supports headless WebGPU on the real GPU, so the browser is not an obstacle.

## 5. Risks of moving

- Looks change silently: `onBeforeCompile` is skipped without a warning, and a missed patch only shows up in pixels. Every character and stage needs reference images before and after (`tools/studio/golden.mjs`).
- Relies on three's private members (`_getFrameBufferTarget`, `_pipelines`), which can change in any three release.
- Slower startup: `compileAsync` takes about 4 to 15 times as long as WebGL on this scene, and there are more pipelines than WebGL programs (40 pipelines when warming into the frame target versus 16 programs), so warm-up and item switches take longer.
- Two renderers forever (vendor effects): two warm-ups, two memory budgets, and the two-WebGL-context limit must be recalculated.
- Bundle +240 872 B raw for the WebGPU build, or +579 780 B if both renderers ship.
- The move touches *projects/studio-demo/studio/scene.ts* and `packages/renderer/render.ts`; the trial must not be turned into the move.

### Interactive material comparison

On a local Studio with `?materialCompare=1`, choose a material profile in Shader Lab. **Neutral sphere** provides a repeatable sample. **First mesh** freezes positions from the first visible single-material mesh for the selected profile, keeps UVs and vertex red and recomputes normals. Both use the same neutral colour, four 35-degree cameras at 0, 45, 90 and 180 degrees and a 320 by 320 buffer per angle. Skin, cloth, hair, metal and eye accents share the current settings with the TSL version. The comparison excludes textures, outlines, blink, gaze, the post-processing chain and live animation.

The WebGL2 row uses the regular MToon accent. Only a user request loads the optional `three/webgpu` and `three/tsl` chunk. A missing adapter or a fallback backend leaves the WebGL2 row. The PNG can contain the selected mesh's shape. The JSON contains the profile settings, backend, coverage and RGB deltas and elapsed time including readback. No project model is uploaded. The measurements below belong to the older isolated metal probe.

### Actor material trial

Run `node tests/studio-material-views.mjs --webgpu` for the optional TSL comparison. Without the flag the gate checks the production WebGL2 MToon hooks, pixel outlines, camera and actor isolation, eyelid timing, authored tracks, fallback and program links. The extra run uses Three 0.180 as installed. The test bundles its own node material separately. A browser that cannot provide a WebGPU backend reports the trial as skipped.

The test compares the full-material metal profile on an untextured sphere, under neutral ambient light, at camera angles of 0, 45, 90 and 180 degrees. Both renderers use a 480 by 480 buffer per view, no multisampling and sRGB output. `work/material-views/metal.png` puts the MToon results above the TSL results. Its JSON records the intersection over union of the silhouettes, mean absolute RGB difference on their intersection, maximum channel error and wall times including synchronous readback.

On Windows with an RTX 3060 Ti and Chrome 159, the four IoU values were 1. The largest mean channel difference was 0.029 on a scale of 255, rounded up, with a maximum of one level. One run took 376 ms from renderer creation through first readback, then 14–24 ms per remaining render and readback. These figures include CPU and image transfer costs. They cannot predict Studio playback. Skinning, textured masks, outlines, multiple materials, effects and the post-processing chain still use the Studio's existing renderer. The earlier decision stands.

## 6. Conditions for looking again

Look again when one of the following is true, and rerun the trial command first:

1. The user needs something WebGL2 does poorly: compute shaders (GPU particle simulation at a scale CPU particles cannot reach), storage buffers or indirect draws, and there are measurements showing the need.
2. The reference effects get a TSL or WebGPU version, or the own library is being rewritten in TSL anyway.
3. three is upgraded (the vendor effects already target 0.187.0) and the new version builds into the frame target from `compileAsync` and reports pipeline counts through a public API.
4. Measurements show a Studio frame limited by CPU-side draw submission (CPU time in `render()`, not GPU), where WebGPU render bundles could help.
