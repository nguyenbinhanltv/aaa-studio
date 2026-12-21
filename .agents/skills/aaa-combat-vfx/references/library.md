# Eight-module VFX library · WebGL2

This is an independent reference implementation. Research sources below explain the principles. Timings, colors, geometry and thresholds are original lab choices. The implementation targets Three.js WebGLRenderer, tested with revision 180. Since Studio v2 (loop V2, 2026-12-19) the eight modules live in the project at [packages/vfx/library](../../../../packages/vfx/library/textures.mjs), and the lab is the Studio room Nhật thực ([rooms/eclipse.ts](../../../../apps/studio/vfx/rooms/eclipse.ts)). Import only the required runtime factories. Node, esbuild and playwright-core are tooling dependencies.

## Use and reproduce

Open the room in the project Studio (`window.__studio.vfx.open("eclipse")` until the shell lists rooms). From the repository root, the modules' own checks need no browser; the room's checks need a build:

```powershell
node tests/vfxlib.mjs
node tests/studio-vfx.mjs work/<build> room
```

The test runs headless and muted against the build. Test in a consistent environment. The room plays, pauses, seeks, replays, switches speed, selects hit/miss/cancel, changes particle families and toggles five layers. Read the draw count at a paused timestamp.

## Research to implementation

The default scene is now [Nhật thực](eclipse.md). Select Quỹ đạo lam to reproduce the original crystal timeline below. The particle selector belongs to Quỹ đạo lam. The headless test also writes eclipse.png, eclipse-mobile.png, beat-520.png and beat-1100.png when a capture directory is supplied.

### 1 · [Energy shader](../../../../packages/vfx/library/shaders.mjs)

[Three.js color management](https://threejs.org/manual/pages/color-management.html) distinguishes data textures, linear shading and output conversion. The shared helper appends tone mapping and color-space chunks. Its fragment argument leaves main open. Use an ordinary linear intermediate target without a display conversion. Do not add a second output conversion after the lab final pass.

energy(tex, color) returns a ShaderMaterial for a mesh with normals. It projects object coordinates, scrolls a two-channel field, warps UVs, samples a ramp, isolates a vein and evaluates a view-space Fresnel rim. Set uniforms.age.value in seconds and cut.value from above 1 for hidden to below 0 for intact. Inspect mirrored faces, high zoom and uniform leakage between casts. This is a rigid mesh example. For skinning, evaluate transformed positions and normals correctly and match shadow/depth discards before using on a character.

### 2 · [Slash strip](../../../../packages/vfx/library/slash.mjs)

[BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html) separates indexed connectivity from changing attributes. [BufferAttribute](https://threejs.org/docs/pages/BufferAttribute.html) describes update flags. [Epic trail sockets](https://dev.epicgames.com/documentation/unreal-engine/animation-notifies-in-unreal-engine) motivate endpoint pairs. ribbon(tex,color,capacity) preallocates a strip with one vertex pair per sample. arc(head,length,radius,width) generates an XY crescent with angles in radians. Alternatively, write tracked endpoints from a bounded history.

```js
const strip = ribbon(tex, 0x44eaff, 96)
scene.add(strip.mesh)
// pairs are evenly resampled in strip-local space, oldest first, at most 96
strip.setPairs(pairs.length, (attr, k, u) => {
  const { base, tip } = pairs[k / 2]
  attr.setXYZ(k, base.x, base.y, base.z)
  attr.setXYZ(k + 1, tip.x, tip.y, tip.z)
})
strip.mesh.material.uniforms.age.value = seconds
```

U is sample index fraction. Resample by travel distance for constant texel density. Clear both caller history and the strip with setPairs(0) on a discontinuity. Reject missing anchors rather than connecting to the origin. The lab timeline uses an analytical crescent, not a sampled character.

### 3 · [Instanced particles](../../../../packages/vfx/library/particles.mjs)

[InstancedBufferGeometry](https://threejs.org/docs/pages/InstancedBufferGeometry.html) and [instance attributes](https://threejs.org/docs/pages/InstancedBufferAttribute.html) allow many quads to share geometry. particles({mode,count,color,seed}) accepts spark, ember, crystal or vortex. seek(localSeconds) evaluates seeded analytic motion directly in the vertex shader. No particle positions are uploaded per frame. The effect is local to the emitter. Freeze the emitter transform at release for world-space debris. Test low and high counts while keeping screen coverage comparable. This does not simulate collisions or fluid dynamics.

### 4 · [Confirmed impact](../../../../packages/vfx/library/impact.mjs)

[Blizzard's directional contact examples](https://news.blizzard.com/en-us/article/23746639/diablo-iv-quarterly-updatedecember-2021) illustrate the need for an accurate hit point. impact(tex,color,seed) combines a short star, interpolated atlas ring and sparks. Set mesh.position at the confirmed point, orient the local XY burst plane as needed and call seek(secondsSinceHit, confirmed). Use distinct instances per overlapping contact. The example is radial. Surface-specific direction, collision queries and hit authority belong to the caller. A negative age or false confirmation suppresses the entire burst.

### 5 · [Cinematic composite](../../../../packages/vfx/library/cinematic.mjs)

[Render targets](https://threejs.org/manual/pages/rendertargets.html) isolate source color. [ShaderPass](https://threejs.org/docs/pages/ShaderPass.html) and [OutputPass](https://threejs.org/docs/pages/OutputPass.html) describe comparable composer responsibilities. cinematic().render(renderer,source,domain,age,origin) draws to the currently bound independent output. Supply a linear scene target, domain weight 0–1, elapsed seconds since confirmed impact or negative for none, and bottom-left normalized screen origin. The pass aspect-corrects radial distance, offsets color behind the wave and applies a cold halo and edge tint. Hide offscreen or behind-camera impulses in caller code. Do not bind source as destination. Render UI later. No history reset is required for this analytic pass. It is not a full environment replacement.

### 6 · [Texture generation](../../../../packages/vfx/library/textures.mjs)

[DataTexture](https://threejs.org/docs/pages/DataTexture.html) exposes raw texture controls. textures(seed) builds 256×256 periodic layered noise, a 256×1 response ramp and a 512×256 eight-frame ring atlas. All store numerical data in RGBA8. The field repeats with mipmaps. Atlas tiles leave padding and use linear filtering without mipmaps. Inspect at tile boundaries and at reduced resolution. Cache per theme. Dispose only after the last consumer. Change the seed to vary the noise without changing timing.

### 7 · [Lab and packaging](../../../../apps/studio/vfx/rooms/eclipse.ts)

[WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer) documents draw statistics across passes and [Material](https://threejs.org/docs/pages/Material.html) explains single-pass transparent geometry. The lab draws instanced orbit markers and uses single-pass additive strips. Its offscreen buffer prefers half float with an unsigned-byte fallback. The lab owns its renderer and resets statistics once before both passes. Do not reset a host renderer's counters unexpectedly.

| Seconds | Exercise |
| --- | --- |
| 0–0.45 | Reveal the energy crystal and gather particles |
| 0.45 | Start the slash |
| 0.61 | Optional cancel stops travel and starts restoration |
| 0.77 | Hit branch only starts impact and screen wave |
| 0.817 | Comparison frame with all five layers active |
| 1.4–2.2 | Finish tails and restore the neutral scene |

Use the same playhead for a clean comparison by unchecking layers. A hit is simulated for the exercise. A real cast must use the [event contract](verification.md). In a host, remove each factory mesh from its parent before dispose(), dispose the energy material and caller-owned geometry, then the final pass, target and shared textures. The room draws only when the Studio's frame clock asks; the offline builders `build.mjs` and `studio-build.mjs` left HEAD in loop V9 (tag `vfx-library-frozen`).

### 8 · [Visual QA](../../../../tests/studio-vfx.mjs)

[Playwright's visual comparisons](https://playwright.dev/docs/test-snapshots) explain environment-dependent differences. The headless test opens the room, reads pixels immediately after seeking, checks WebGL errors and compares hashes within one browser session. It tests per-layer contribution, four particle modes, miss versus disabled impact, cancelled slash, deterministic seek, loop boundary and portrait visibility. A changed hash only proves a pixel changed. Inspect both screenshots by eye.

Mean and near-white fraction use weighted display RGB code values. White means a weighted value above 250 of 255. The loose guard of 12% is a synthetic smoke test only. It does not measure scene luminance, safety, overdraw or GPU latency. Synchronous readback stalls rendering. Keep it out of normal gameplay. Use [performance review](verification.md) on real hardware before making frame-rate claims.
