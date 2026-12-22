# Eclipse · Three.js

Open Eclipse.html in Chrome or Edge with WebGL2. The HTML bundles Three.js, the shaders and the synthesized sound. No server or source video is needed. Turn on SFX with the button at the top or the M key. The move has four short inverted-color flashes. Untick **Chớp đảo sắc** (inverted flash) to turn them off.

- Left-drag orbits 360°, right-drag pans the center, scroll zooms. C switches between the staged camera and the free camera.
- Space pauses or plays, R replays. ← and → step one frame. Click a phase name to jump to the start of that phase.
- Adjust the size of the light volume, particle count, saturation and volume. **Nhẹ** (light) mode uses 896×504 and 16 samples along each ray. **Chuẩn** (standard) uses 1280×720 and 30 samples. **Chi tiết** (detailed) uses 46 samples.
- The build has six phases, 780 samples from f0 to f779 at 60 Hz. The 48 kHz stereo SFX is synthesized by audio.mjs from oscillators, noise and delay feedback. The viewer and the export share the same synth function.

## Rebuilding from source

Put this folder at projects/studio-demo/pipelines/eclipse-three in a project that has three 0.180.0 and esbuild. Run from the project root.

```sh
node projects/studio-demo/pipelines/eclipse-three/build.mjs
node projects/studio-demo/pipelines/eclipse-three/test-ui.mjs
node projects/studio-demo/pipelines/eclipse-three/check.mjs bench
node projects/studio-demo/pipelines/eclipse-three/check.mjs Eclipse
node projects/studio-demo/pipelines/eclipse-three/check.mjs Orbit
```

Results go to work/vfx-ref/standalone/eclipse-13. The check commands need playwright-core and Chrome. Exporting MP4 also needs FFmpeg. The checks run hidden and muted. Use the user's source files only for comparison outside the build.

## Scope

effect.mjs creates a standalone scene. Call create with THREE and an object holding the fragmentShader read from volume.glsl. Add root to the scene, call seek(frame) before each render, and call dispose when closing. The perspective camera uses near 0.025 and far 260, to match the depth-writing formula in the shader. cameraShot builds the camera angle from the video at a 16:9 ratio. The shader integrates the light volume along rays in world space and also draws the background. So the environment has to be separated out before compositing into another stage. The effect is not yet attached to a character, damage or the Studio.

Hidden angles and world distances are estimated. Flame texture, trees, rock trajectories, ray thickness and smoke color still differ from the source. The Compare video puts the source on the left and the Three.js version on the right. Orbit is a sample camera path around the center.
