# 00GameDevs shader and object studies

Use the [shader shelf](https://00gamedevs.com/en/shaders/) to isolate a technique and the [object shelf](https://00gamedevs.com/en/objects/) to check pivots, animation events and visual scale. Use [Atlas](atlas.md) for the complete effects. These studies run outside gameplay. They confer no approval to replace the renderer, characters, scenery, rig, or hit rules.

## Finding a source

- [Manifest](../../../../vendor/00gamedevs-materials/manifest.json) pins 42 site-specific shader exports and 24 selected objects. For each shader family the room uses the default example from the linked page. Look up its version and source effect before changing a variant. Use search without accents, drag to orbit, zoom, pause, change speed, and compare isolated and full views when available.
- [Three r180 map](../../../../vendor/00gamedevs-materials/three-r180.json) maps the other 82 page slugs to 18 local ShaderLib keys and 64 addon definitions. Import an addon by its module path, for example `import { SobelOperatorShader } from 'three/addons/shaders/SobelOperatorShader.js'`. Resolve the core key `distanceRGBA` for the page named distance. Test shader chunks and uniforms on the target revision. A matching name does not establish parity with r187.
- [Vendor integration notes](https://00gamedevs.com/ai/integration.en.md) and the [catalog](https://00gamedevs.com/ai/catalog.v2.json) cover the objects and Pixel Outline. The other shader examples come from the pages' Download .js action. Their recorded SHA-256 values are local provenance. Only objects and Pixel Outline have independent checksums in this catalog version. Retain original embedded MIT notices and Three.js notices. Use exported code only. Keep website media, UI and usage reporting out of the project.

## Choose by failure

| Symptom | Study | Application and test |
| --- | --- | --- |
| Slash looks detached | [Weapon smear](https://00gamedevs.com/en/shaders/custom-smear/), [spatial sweep](https://00gamedevs.com/en/shaders/custom-spatialSweep/), [lightweight sword](https://00gamedevs.com/en/objects/lightweight-sword/) | Sample hilt and tip after the pose update. Compare strip edges with the moving sword at quarter speed. Reset history on teleport and weapon swaps. The lightweight test sword starts at its hilt and points along +X. Its example endpoints at 0.65 and 3 m are specific to that prop. Recompute local endpoints on production weapons. |
| The shockwave obscures the dodge boundary | [Spell indicator](https://00gamedevs.com/en/shaders/custom-spellIndicator/), [contact sparks](https://00gamedevs.com/en/shaders/custom-arcaneContactSparks/), [cracks](https://00gamedevs.com/en/shaders/custom-arcaneCracks/) | Separate the gameplay radius, contact burst and visual residue. Project the first layer onto terrain. Compare a miss, contact and interruption over light and dark ground. |
| Refraction disappears or stretches at the edge | [Spatial distortion](https://00gamedevs.com/en/shaders/custom-distortion/), [lensing](https://00gamedevs.com/en/shaders/custom-lensing/) | The cut samples an opaque transmission texture. A uniform background produced a single color in the isolated test. Toggle the effect over the room's patterned opaque wall ("Hiện hiệu ứng") at a fixed time. Fade offset strength near screen borders before clamping to half a texel. Vesper already has a signed offset field in `packages/renderer/render.ts`. Test adapting the displacement there before adding another scene capture. |
| Dark chain becomes a bright mass | [Ink aura](https://00gamedevs.com/en/shaders/custom-inkAura/), [golden chain](https://00gamedevs.com/en/shaders/custom-goldenChain/), [golden ripple](https://00gamedevs.com/en/shaders/custom-goldenRipple/) | Read the dark cavity, link spacing and impact separately. Compare the solid and sprite variants where supported. The isolated demo also draws its reference scene. Its triangle and draw counts include that work. Benchmark the chosen implementation on its own. |
| Leaves slide or the whole prop sways | [Watercolor tree](https://00gamedevs.com/en/objects/watercolor-tree-v4/), [vegetation](https://00gamedevs.com/en/shaders/custom-painterly-vegetation/) | The tree weights bend by squared normalized height and adjusts normals. Vary wind and canopy response while holding the root still. Compare against the combat silhouette and measure multiple instances before populating an arena. |
| Metallic trim loses shape | [Watercolor material](https://00gamedevs.com/en/shaders/custom-watercolor/), [toon](https://00gamedevs.com/en/shaders/custom-toon/) | Separate base colors, pigment variation and view-dependent highlights. Rotate the key light. Review trim at gameplay distance and avoid adding a second baked highlight. A material for rigid props requires separate skinning and morph support for a character. |

## Render ownership

Most shader exports supply an async demo with its own camera, comparison buffers, scene and disposal. For isolated effects inspect `demo.pipeline.selectedMaterials`, the mesh attributes, the time source and the parent effect. A source material can depend on generated geometry or a required prior pass. Never mount the demo as a general-purpose game material.

- [Pixel Outline](https://00gamedevs.com/en/shaders/pixel-outline/) uses depth and normal edges, a bevel term and alpha as a glow mask. The named pipeline owns scene rendering. Its default export is the comparison demo. Keep it on opaque rigid objects. Check silhouette at actual framebuffer size. Do not route animated faces, transparent cloth or HUD through this pipeline.
- [Oil Paint](https://00gamedevs.com/en/shaders/oil-paint/) returns a composer pass. The room uses a tree, RenderPass, Oil Paint and OutputPass. In Vesper a candidate would run on linear HDR after bloom and before output conversion. Inspect strokes in motion, focus loss on thin geometry and extra render targets. Preserve the user's post stack and render HUD separately.
- For native studies use `LuminosityHighPassShader` for threshold inspection, `SobelOperatorShader` for an intensity-edge diagnostic, and `RGBShiftShader` for a short screen accent. Check depth and normal inputs before enabling AO. Vesper already uses bloom, SMAA, ACES and OutputPass. Avoid duplicate output or gamma transforms.

## Objects, clocks and events

The four creature exports provide 43 selectable clips in total. The two dragons expose mouth and claw anchors. The Orc and Goblin expose weapon and gesture points. The scout drone is a moving target study. The other samples cover grip-relative weapons, shield, plants, stonework, roof and gem. For scene objects add `asset.group`, advance with seconds, detach and dispose once. Use absolute seeking for inspection or update for playback. Avoid advancing both clocks.

The following pattern is for the [Divine Flame Dragon](https://00gamedevs.com/en/objects/divine-flame-dragon/) in a test scene. The release callback fired at clip time 0.96 s locally. Sample each clip's event rather than hard-coding this timing.

```js
import createDragon from './exports/divine-flame-dragon.js'

function study(scene, launchVisual) {
  const dragon = createDragon()
  scene.add(dragon.group)
  const off = dragon.onAnimationEvent((event, spawn) => {
    if (event.name === 'fireball_release' && spawn) launchVisual(spawn)
  })
  dragon.setAnimation('cast_fireball', { fade: false })
  return {
    update(dt) { dragon.update(dt) },
    dispose() { off(); dragon.group.removeFromParent(); dragon.dispose() }
  }
}
```

Copy any retained transforms before reusing them. Keep damage, hit confirmation and cancellation with the gameplay owner. Verify emitter position on the current skeleton at release. Replay after interruption and check that the previous callback was removed.

## Open the samples

The 66 samples play in the project Studio: workspace VFX, "Thư viện VFX", room "Mẫu vật liệu" (Studio v2 loop V9; from a test, `window.__studio.vfx.open("materials")`). The files sit byte for byte in `vendor/00gamedevs-materials/` and are served in dev and preview only; a build carries none of them. Each sample is labelled "Tham khảo, không phải hiệu ứng của dự án này" and has no "Đặt vào cảnh". A shader sample draws its own demo on the room's renderer (the view list shows the shader alone, the scene before it, or both split); an object sample stands under a sky light and a sun with the camera fitted to its animated bounds, and a creature's animation list and event line show its release moments. Oil Paint runs as a pass over the watercolour tree, Pixel Outline as its demo's own pipeline, never in the Studio's composer. The playhead steps each sample from its reset at 60 frames a second, so going back replays it from the start.

The dev server and `vite preview` refuse to start when a file no longer matches its manifest: each sha256, shared.js against `sharedSHA256`, the original bytes of the 38 samples sharing that runtime (rebuilt by putting shared.js's body in place of its import) against `sourceSHA256`, and each MIT notice (`tools/vite-vfx-vendor.ts`). Keep the shared module and wrappers together. For a new revision compare the common block byte for byte and retain separate code when it differs.

`node tests/vfx-materials.mjs <build>` repeats those checks, finds the 82 native definitions on the project's three, then opens every sample in the room in muted headless Chrome: a picture of three colours or more without a WebGL error, the main colour, every animation, the three views, the distortion sample's refraction over its backdrop, the search for "rong" and the dragon's `fireball_release`. `node tests/vfx-prism.mjs <build> materials` runs three of them in the gate. Neither measures GPU timings, verifies every pose or tests in-game integration. The old offline lab, its builder and check left HEAD in V9; they are kept at git tag `vfx-library-frozen`.
