# WebGPU feasibility (Studio v2, loop X1)

What moving the Studio from `WebGLRenderer` (WebGL2) to three 0.180's `WebGPURenderer` would cost. Research only: the renderer was not switched, no dependency was added, and no shipped file changed. Measured on 2026-12-19.

**Recommendation: stay on WebGL2 and do not schedule the switch.** The prototype finds no speed gain for a Studio scene, and 32 source files, the post-processing chain and every effect of the VFX library are GLSL that `WebGPURenderer` cannot run. Section 6 lists what would change this.

## 1. Summary by area

"Lines" are lines matched by `git grep -c`; the commands are in section 2. Loops are Studio loops as in `docs/roadmap.md` section 4: a few commits, each through tsc, deadcode and docs, and one full gate per loop.

| Area | Today | Under `WebGPURenderer` | Work | Loops |
|---|---|---|---|---|
| Renderer setup, `renderer()` in `packages/renderer/render.ts` | Synchronous constructor, PCF soft shadows, ACES, sRGB | Needs `await renderer.init()`; same settings exist. `compileAsync` builds into the canvas target, but the frame draws into an internal half-float target, so pipelines miss (section 3) | Async start-up; warm-up into the frame target | 1 |
| Post chain, `packages/renderer/render.ts` | `EffectComposer`: `RenderPass`, `UnrealBloomPass`, one `ShaderPass`, `SMAAPass`, `OutputPass`; a half-resolution half-float distortion target | `PostProcessing` with `pass()`, `bloom()`, `smaa()`, `renderOutput()` (all in three 0.180). The 35-line GLSL post shader (refraction, chromatic pulse, grade, ten flash kinds) must be rewritten in TSL | Port and match frame for frame against golden frames | 2 |
| Custom materials in `src/` | 32 of 89 `.ts` files: 63 `ShaderMaterial` lines in 29 files, 11 `onBeforeCompile` in 9 files, 30 GLSL chunk patches in 10 files (such as `packages/vfx/blade-style.ts` replacing `void main()`, and a character shader, since removed, rewriting `texture2D` with a regex) | A `ShaderMaterial` logs `NodeMaterial: Material "ShaderMaterial" is not compatible.`; `onBeforeCompile` is never called (no reference in three's WebGPU path), so a patched material silently loses its look | Rewrite each in TSL; the approved character looks (Qingxiao's cel shading, the blades) need golden comparisons | 6 to 7 |
| Weight overlay, `apps/studio/rig.ts` | One `ShaderMaterial`, 8 `#include` lines for skinning | Same as above | A TSL node material reading `skinIndex`, `skinWeight` | ½ (with the next row) |
| Studio measuring tools | `tools/studio/warm-audit.mjs` hooks `WebGL2RenderingContext.shaderSource`; tests and the planned perf HUD read `renderer.info.programs` | No WebGL calls, no `info.programs`; the WebGPU backend counts shadow-pass draws (73 draws where WebGL counts 37 for the same frame); info resets on the renderer's own animation frame, not per `render()` | Hook `GPUDevice.createRenderPipeline` and `createRenderPipelineAsync` (the prototype does, with labels); `info.autoReset = false`; rebase the draw-call gates | 1 |
| Own VFX library (rooms, loops V2 to V9) | 175 `ShaderMaterial` lines in 31 files, 28 `onBeforeCompile` in 21 files, 45 chunk patches in 21 files; 12 files create their own `WebGLRenderer` | Cannot run unported | Rooms have their own canvas, so they can stay WebGL beside a WebGPU main view (0 loops); a full port is about 3 files a loop | 0, or 8 to 10 |
| 98 reference effects (`vendor/00gamedevs`, moved there by V3) | Written for three 0.187.0 and WebGL2: 801 `ShaderMaterial` lines in 98 files, 465 `onBeforeCompile` lines in 65, 310 chunk patches in 66, render targets in 73 | Cannot run. The files are third-party and kept byte-identical to their manifest, so they cannot be ported in place | Stay on a WebGL renderer for good. "Place in scene" (plan section 8) would need a second WebGL canvas composited over the WebGPU view | not portable |
| Start-up bundle | `three.core.min.js` + `three.module.min.js` 720 032 B | `three.core.min.js` + `three.webgpu.min.js` 960 904 B (+240 872 B); both renderers 1 299 812 B | Raw minified files, before tree-shaking | n/a |

**Total:** the main view alone (rows 1 to 5) is about 11 loops; with the own library ported, about 20. The 98 reference effects stay WebGL either way, so a WebGPU Studio is always a two-renderer Studio.

## 2. Inventory commands

Run from the project root. `git grep -c` counts matching lines per file; the comment is the output on `56820f0`, and the
grep lines read that commit, so they still give it after Studio v2 V9 emptied the skill's library folder from HEAD (the
folder is found by the Bàn phối lab it held).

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
git grep -l 'new T.WebGLRenderer\|new THREE.WebGLRenderer\|new WebGLRenderer' -- $L ":!$V" | wc -l   # 12
git grep -lE 'new [A-Za-z_.]*ShaderMaterial\(|onBeforeCompile *=|\.replace\(\s*["'"'"'`](#include|void main)' -- src | wc -l   # 32
git ls-files src | grep -c '\.ts$'                # 89
```

GLSL chunk patches, that is `.replace(` whose first argument is an `#include <chunk>` or `void main` string (calls split over lines count too):

```sh
p(){ git ls-files -z "$@" | xargs -0 perl -0777 -ne '$c+=()=/\.replace\(\s*["\x27`](?:#include\s*<\w+>|void main)/g; $f++ if /\.replace\(\s*["\x27`](?:#include\s*<\w+>|void main)/; END{print "$c patches / ".($f+0)." files\n"}'; }
p src            # 30 patches / 10 files
p $L ":!$V"      # 45 patches / 21 files
p $V             # 310 patches / 66 files
```

Post chain, weight shader, versions and sizes:

```sh
grep -oE "new (EffectComposer|RenderPass|UnrealBloomPass|ShaderPass|SMAAPass|OutputPass)" packages/renderer/render.ts   # the six, in that order
sed -n '/fragmentShader: `uniform sampler2D tDiffuse/,/gl_FragColor=vec4(c,1.);}`/p' packages/renderer/render.ts | wc -l   # 35
grep -c "#include" apps/studio/rig.ts              # 8
grep -rl onBeforeCompile node_modules/three/src/renderers/common node_modules/three/src/materials/nodes node_modules/three/src/nodes | wc -l   # 0
node -p "require('./node_modules/three/package.json').version"   # 0.180.0
git show $R:$V/manifest.json | node -p "const m=JSON.parse(require('fs').readFileSync(0,'utf8')); m.three+' '+m.assets.length"   # 0.187.0 98
wc -c node_modules/three/build/three.core.min.js node_modules/three/build/three.module.min.js node_modules/three/build/three.webgpu.min.js   # 381124, 338908, 579780
powershell -NoProfile -c "(Get-Item 'C:\Program Files\Google\Chrome\Application\chrome.exe').VersionInfo.ProductVersion"   # 159.0.8154.59
```

## 3. Prototype

`work/x1-webgpu/` (outside git, like all of `work/`): `index.html`, `main.js` and `work/x1-webgpu/run.mjs`, with a copy of the skinned model of the second hero the project had then (35 meshes, 2 skins, 45 clips; removed from the project on 2026-12-20). One scene: that model playing its idle clip, a grey floor, a grid, a hemisphere fill and one 2048 px shadowing key, 1366 x 768 at pixel ratio 1, no post-processing. The same scene runs three ways: `WebGLRenderer` (today), `WebGPURenderer` on its WebGPU backend, and `WebGPURenderer` with `forceWebGL` (its WebGL2 backend). A script in the page head counts `GPUDevice.createRenderPipeline`, `createRenderPipelineAsync`, `createShaderModule` and `WebGL2RenderingContext.linkProgram` before three loads.

Steps: warm-up as `packages/renderer/render.ts` does it (`compileAsync` with a hidden probe shown, then two frames), a "move" (switch to the `Run` clip and show the warmed probe for 30 frames), a cold probe added after warm-up (proves the counters see a link), 240 frames timed, 120 frames back to back with a GPU sync, then `renderer.info` for one frame.

```sh
bash tools/test/locked.sh node work/x1-webgpu/run.mjs 2
```

Headless system Chrome, `--mute-audio`, port 14297; it writes `work/x1-webgpu/results.json`. Query `r=webgpu`, `r=webgpu-gl` or `r=webgl` picks the renderer; `warm=fb` compiles into the WebGPU renderer's internal frame target; `glsl=1` adds one GLSL `ShaderMaterial`.

### Counts (identical in the last three runs)

| | `WebGLRenderer` | `WebGPURenderer`, WebGPU | `WebGPURenderer`, WebGL2 backend |
|---|---|---|---|
| Created by `compileAsync` | 10 programs | 39 pipelines (37 async), 48 shader modules | 37 programs |
| Created on the first frame | 6 (shadow depth) | 20 | 1 |
| Created during the move, plain warm-up | **0** | **1** (`MeshPhysicalMaterial` probe) | **0** |
| Created during the move, warm-up into the frame target (`warm=fb`) | n/a | **0** (first frame: 1, the output pass) | **0** |
| Cold probe (counter check) | 1 | 1 pipeline, 2 modules | 1 |
| `renderer.info`, one frame | 37 calls, 151 730 triangles, 39 geometries, 18 textures, 17 programs | 73 draws, 303 459 triangles, 40 geometries, 19 textures, no `programs`; 59 cached pipelines | 38 draws, 151 731 triangles, 40 geometries, 19 textures, no `programs`; 39 cached pipelines |
| One GLSL `ShaderMaterial` (`glsl=1`) | Draws | Error `NodeMaterial: Material "ShaderMaterial" is not compatible.` | Same error |

Why the WebGPU move links a pipeline: with tone mapping or an sRGB output, `WebGPURenderer` draws into an internal frame target and copies it out, but `compileAsync` builds for the current target, which is the canvas. Pipelines are keyed by target format, so what warm-up compiled is built again on first use: the 20 pipelines of the first frame are the floor, the grid, the model's two materials and the output pass, by their labels. Setting the private `_getFrameBufferTarget()` as the target during `compileAsync` fixes it (move: 0). Also, unlike `WebGLRenderer.compile`, which walks hidden objects too, `compileAsync` only builds visible ones, so the hidden-pool flip in `warmup()` stays essential.

### Timing (recorded only, as plan section 4 asks)

Ranges over the six samples of the last three runs of the command above. They move with machine load; only the order between renderers is meaningful.

| | `WebGLRenderer` | `WebGPURenderer`, WebGPU | `WebGPURenderer`, WebGL2 backend |
|---|---|---|---|
| `init()` | 7.1–8.0 ms | 23.9–29.3 ms | 7.1–8.5 ms |
| `compileAsync` | 30.6–114.9 ms | 420.6–465.6 ms | 215.7–397.5 ms |
| CPU time in `render()`, median | 0.9–1.1 ms | 1.5–1.7 ms | 1.2–2.0 ms |
| 120 frames with a GPU sync, per frame | 0.51–0.66 ms | 0.56–0.81 ms | 0.81–1.98 ms |
| Animation-frame interval, median | 9.7–9.9 ms | 9.7–9.8 ms | 9.6–9.9 ms |

The animation-frame interval is headless Chrome's own pacing; no renderer comes close to it with one character. `WebGLRenderer.compile` is fast on the second page of a run because Chrome keeps compiled programs per browser process. The first launch after copying the prototype was slower for every renderer (cold shader cache).

### Headless Chrome on this machine

Chrome 159.0.8154.59 (also printed by `work/x1-webgpu/run.mjs` as `browser.version()`). Headless with only `--mute-audio`, `navigator.gpu` gives a hardware adapter: vendor `nvidia`, architecture `ampere`, not a fallback adapter, `maxTextureDimension2D` 16384, 16 storage buffers per stage, 22 features including `timestamp-query`, `shader-f16`, `subgroups` and `texture-compression-bc`. WebGL2 is ANGLE on Direct3D 11, NVIDIA GeForce RTX 3060 Ti. So the gate could test WebGPU here without extra flags; another machine may get a fallback adapter or none.

## 4. Against the Studio's rules

- **`compileAsync` and 0 programs linked between moves** (plan section 8, rules `warm()` and "Place in scene"). Reachable, but only through a private member (`_getFrameBufferTarget`), and only after a full frame, since the output pass is built on first draw. With the plain call the Studio uses today, the WebGPU backend links 1 pipeline in a move.
- **`renderer.info`.** `info.programs` is gone; a pipeline count needs the private `_pipelines.caches` or a hook on `GPUDevice`. Draw and triangle counts change meaning (shadow passes counted, 73 against 37), so the hard gate "draw calls equal `renderer.info.render` of the same frame" and every recorded baseline would be rebased. Info must be reset by hand (`autoReset = false`) because the renderer resets it from its own animation loop.
- **The 98 reference effects and the own library.** All GLSL for WebGL: none runs on the WebGPU backend, and the vendor files cannot be edited. The plan's rooms each have their own WebGL renderer, so they survive as WebGL; mixing a WebGPU main view with WebGL rooms means two kinds of GPU context and no sharing of textures between them.
- **Chrome version.** 159 on this machine supports WebGPU headless on the real GPU, so the browser is not the blocker.

## 5. Risks if the switch were made

- Silent look changes: `onBeforeCompile` is ignored without a warning, so a missed patch shows up only in pixels. Every character and arena needs golden frames before and after, and G7 to G10 already need that machinery.
- Reliance on private three members (`_getFrameBufferTarget`, `_pipelines`), which can change in any three release.
- Slower start: about 4 to 15 times the `compileAsync` time of WebGL on this scene, and more pipelines than WebGL programs (40 pipelines with the frame-target warm-up against 16 programs here), so the Studio's warm-up and item switches get longer.
- Two renderers for good (vendor effects), so two warm-ups, two memory budgets and the plan's cap of two WebGL contexts to rethink.
- Bundle +240 872 B raw for the WebGPU build, or +579 780 B if both renderers ship.
- The swap touches src/main.ts (since Studio v2 G8: `apps/studio/boot.ts` and `packages/renderer/render.ts`), which waits for a quiet window (Q6); the prototype must not turn into the switch.

## 6. Conditions for revisiting

Look again when one of these holds, and rerun the prototype command first:

1. The user wants something WebGL2 cannot do well: compute shaders (GPU particle simulation at a scale CPU particles cannot reach), storage buffers or indirect draws, and a measurement shows the need.
2. The reference effects come in a TSL or WebGPU form, or the own library is being rewritten in TSL anyway.
3. three is upgraded (the vendor effects already target 0.187.0) and the new release compiles into the frame target from `compileAsync` and reports pipeline counts through a public API.
4. G7 to G10 are done, so `packages/renderer/render.ts` is the only owner of the renderer and the swap touches one module.
5. A Studio frame is shown to be bound by CPU draw submission (`render()` CPU time, not GPU time), where WebGPU render bundles could help.
