# 00GameDevs shader and object studies

Use the [shader shelf](https://00gamedevs.com/en/shaders/) to isolate a technique and the [object shelf](https://00gamedevs.com/en/objects/) to check pivots, animation events and visual scale. Use [Atlas](atlas.md) for the complete effects. These studies run outside gameplay. They confer no approval to replace the renderer, characters, scenery, rig, or hit rules.

## Finding a source

- [Manifest](../assets/library/materials/manifest.json) pins 42 site-specific shader exports and 24 selected objects. For each shader family the lab uses the default example from the linked page. Look up its version and source effect before changing a variant. Use search without accents, drag to orbit, zoom, pause, change speed, and compare isolated and full views when available.
- [Three r180 map](../assets/library/materials/three-r180.json) maps the other 82 page slugs to 18 local ShaderLib keys and 64 addon definitions. Import an addon by its module path, for example `import { SobelOperatorShader } from 'three/addons/shaders/SobelOperatorShader.js'`. Resolve the core key `distanceRGBA` for the page named distance. Test shader chunks and uniforms on the target revision. A matching name does not establish parity with r187.
- [Vendor integration notes](https://00gamedevs.com/ai/integration.en.md) and the [catalog](https://00gamedevs.com/ai/catalog.v2.json) cover the objects and Pixel Outline. The other shader examples come from the pages' Download .js action. Their recorded SHA-256 values are local provenance. Only objects and Pixel Outline have independent checksums in this catalog version. Retain original embedded MIT notices and Three.js notices. Use exported code only. Keep website media, UI and usage reporting out of the project.

## Choose by failure

| Symptom | Study | Application and test |
| --- | --- | --- |
| Slash looks detached | [Weapon smear](https://00gamedevs.com/en/shaders/custom-smear/), [spatial sweep](https://00gamedevs.com/en/shaders/custom-spatialSweep/), [lightweight sword](https://00gamedevs.com/en/objects/lightweight-sword/) | Sample hilt and tip after the pose update. Compare strip edges with the moving sword at quarter speed. Reset history on teleport and weapon swaps. The lightweight test sword starts at its hilt and points along +X. Its example endpoints at 0.65 and 3 m are specific to that prop. Recompute local endpoints on production weapons. |
| The shockwave obscures the dodge boundary | [Spell indicator](https://00gamedevs.com/en/shaders/custom-spellIndicator/), [contact sparks](https://00gamedevs.com/en/shaders/custom-arcaneContactSparks/), [cracks](https://00gamedevs.com/en/shaders/custom-arcaneCracks/) | Separate the gameplay radius, contact burst and visual residue. Project the first layer onto terrain. Compare a miss, contact and interruption over light and dark ground. |
| Refraction disappears or stretches at the edge | [Spatial distortion](https://00gamedevs.com/en/shaders/custom-distortion/), [lensing](https://00gamedevs.com/en/shaders/custom-lensing/) | The cut samples an opaque transmission texture. A uniform background produced a single color in the isolated test. Toggle the effect over the lab's patterned opaque wall at a fixed time. Fade offset strength near screen borders before clamping to half a texel. Vesper already has a signed offset field in `src/render.ts`. Test adapting the displacement there before adding another scene capture. |
| Dark chain becomes a bright mass | [Ink aura](https://00gamedevs.com/en/shaders/custom-inkAura/), [golden chain](https://00gamedevs.com/en/shaders/custom-goldenChain/), [golden ripple](https://00gamedevs.com/en/shaders/custom-goldenRipple/) | Read the dark cavity, link spacing and impact separately. Compare the solid and sprite variants where supported. The isolated demo also draws its reference scene. Its triangle and draw counts include that work. Benchmark the chosen implementation on its own. |
| Leaves slide or the whole prop sways | [Watercolor tree](https://00gamedevs.com/en/objects/watercolor-tree-v4/), [vegetation](https://00gamedevs.com/en/shaders/custom-painterly-vegetation/) | The tree weights bend by squared normalized height and adjusts normals. Vary wind and canopy response while holding the root still. Compare against the combat silhouette and measure multiple instances before populating an arena. |
| Metallic trim loses shape | [Watercolor material](https://00gamedevs.com/en/shaders/custom-watercolor/), [toon](https://00gamedevs.com/en/shaders/custom-toon/) | Separate base colors, pigment variation and view-dependent highlights. Rotate the key light. Review trim at gameplay distance and avoid adding a second baked highlight. A material for rigid props requires separate skinning and morph support for a character. |

## Render ownership

Most shader exports supply an async demo with its own camera, comparison buffers, scene and disposal. For isolated effects inspect `demo.pipeline.selectedMaterials`, the mesh attributes, the time source and the parent effect. A source material can depend on generated geometry or a required prior pass. Never mount the demo as a general-purpose game material.

- [Pixel Outline](https://00gamedevs.com/en/shaders/pixel-outline/) uses depth and normal edges, a bevel term and alpha as a glow mask. The named pipeline owns scene rendering. Its default export is the comparison demo. Keep it on opaque rigid objects. Check silhouette at actual framebuffer size. Do not route animated faces, transparent cloth or HUD through this pipeline.
- [Oil Paint](https://00gamedevs.com/en/shaders/oil-paint/) returns a composer pass. The lab uses a tree, RenderPass, Oil Paint and OutputPass. In Vesper a candidate would run on linear HDR after bloom and before output conversion. Inspect strokes in motion, focus loss on thin geometry and extra render targets. Preserve the user's post stack and render HUD separately.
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

## Reproduce the lab

From the project root use a fresh HTML output path. No running server or paid service is needed.

```powershell
$d = ".agents/skills/vesper-combat-vfx/assets/library/materials"
node "$d/build.mjs" "$env:TEMP/Vesper-Materials.html"
node "$d/check.mjs"
```

The [builder](../assets/library/materials/build.mjs) verifies each local hash, reconstructs the original bytes of the 38 modules sharing an identical runtime, verifies their source hashes, checks local shader definitions and bundles one copy of Three.js. Keep the shared module and wrappers together. For a new revision compare the common block byte-for-byte and retain separate code when it differs.

The [check](../assets/library/materials/check.mjs) tests the isolated lab in muted headless Chrome, checks a pixel signal, WebGL errors, color controls, clip selection, layout, search and a dragon release callback. It also compares the distortion grid at one instant with and without the material. The test checks presence of the native definitions only. It does not measure GPU timings, verify every pose or test in-game integration.
