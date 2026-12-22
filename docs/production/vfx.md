# Effects

Every in-fight effect uses a pool, is built once and is compiled after the loading screen (`projects/studio-demo/studio/arena/warm.ts`). Colors come from the current palette in `projects/studio-demo/runtime/effects/theme.ts`: effects read that palette instead of setting their own colors.

## Systems

| System | What it draws |
|---|---|
| `projects/studio-demo/runtime/effects/impact.ts` | The baked kit: flipbook slashes, ink, shock domes, debris, floor marks, funnels. One material, `FlipbookVFXMaterial`, picks the shape with `mode`, so everything shares one shader program. A dark layer under the bright layer, plus a refraction layer |
| `packages/vfx/curl.ts` | GPU particles driven by curl noise |
| `projects/studio-demo/content/vfx/havoc.ts` | Space cuts and tears, seals and floor cracks, pillars, spheres, shards, light motes |
| `projects/studio-demo/runtime/effects/fx.ts` | Blade ribbons, rings, sparks, damage numbers |
| `projects/studio-demo/content/practice/actors.ts` | The dummy's hit flash, afterimages, Echo's ghosts |
| `packages/renderer/render.ts` | Screen-space distortion, impact frames, the ultimate's color grading, bloom |

Qingxiao's effects (her ink-wash ribbons, small swords, blade style and the Thiên Sương Vạn Kiếm ultimate) were removed with her on 2026-12-21; the stand-in fighter plays none. A new fighter's effect timing should follow its clips the way hers did (git tag `before-xiao-removal`).

Outside the fight:

- **Thư viện VFX** (VFX library; workspace `library`): the test rooms in `apps/studio/vfx/rooms/`, shared effect code in `packages/vfx/library/` and the [Huyết Hoa](huyet-hoa.md) package. The reference rooms and the 98 cards are an optional part of the Studio (`apps/studio/vfx/rooms.ts`): Studio Demo lists its rooms in `projects/studio-demo/studio/effects/catalog.ts` and declares `vfx-library`.
- **Move layers in the Kỹ năng tab**: Studio Demo declares them in `projects/studio-demo/studio/effects/catalog.ts` (`LAYERS`: the blade by its blade-style uniforms, the trail by its object name, the shockwave by its name table and the impact pool, the camera shake; `TUNE`: the blade style's ink, qi, erosion and held uProgress). The Studio hides what a layer names and knows no name of its own (`apps/studio/vfx/layers.ts`). A new effect that should switch with a layer gets its name added there; the workshop's test checks every named object is still in the scene.
- **Effect checks shared by the Studio and the VFX skill**: `packages/vfx/spec.mjs` (the effect spec's checks, the "Hồ sơ" tab and the skill's `spec-check.mjs`), `packages/vfx/seek.mjs` (the frame contract's check, the skill's `seek-check.mjs`) and `packages/vfx/frame-sample.mjs` (the sample frame-keyed effect). They import nothing; `node tests/e-vfx-shared.mjs` runs them without `.agents/`. The skill's old paths (`.agents/skills/aaa-combat-vfx/scripts/spec-core.mjs`, `.agents/skills/aaa-combat-vfx/scripts/seek-core.mjs`, `.agents/skills/aaa-combat-vfx/assets/effect.sample.mjs`) re-export them until the Studio's imports have switched.
- **Shader lab**: the skill keeps the GLSL extraction and the five trial materials; HIYUKI's scene for them is `projects/studio-demo/pipelines/hiyuki-shader-lab/` (`.agents/skills/aaa-combat-vfx/references/shader-lab.md`).
- **HIYUKI**: sword effects in `projects/studio-demo/content/characters/hiyuki-katana/` (Iai) and `projects/studio-demo/content/effects/hiyuki-*/` (Combat, Twin, R1); see [the HIYUKI page](character/hiyuki.md).

## Adding an in-fight effect

1. Use an existing shape or `mode` first. A new material is a new shader program that must be warmed up.
2. Take a fixed pool. Create nothing during a fight.
3. Give the module a `warm(on)` function and call it in the warm-up step. Check with `node tools/test/probe-frame.mjs`: 0 programs linked mid-fight.
4. Draw a dark layer under the bright layer. Pure additive light burns to white under bloom (the threshold is in `packages/renderer/render.ts`).
5. Keep large shapes out of the line between the camera and the character.
6. Look at it in the Studio (workspace **Kỹ năng VFX** (VFX skills), at ½ and ¼ speed), then run `node tests/studio.mjs <build>` to measure frame time.

## Baked sources

`projects/studio-demo/pipelines/blender/vfx_kit.py` builds the seven meshes of `vfx_meshes.glb` (UV0 is the flow direction, COLOR_0 is the edge coverage). `projects/studio-demo/pipelines/flipbooks/bake_flipbooks.py` draws four 4×4 atlases (R energy, G opacity, B erosion) and a ripple normal map. Both give the same result on every run. The meshes go straight into `public/assets/vfx/`; the atlases are written as PNG to `assets/raw/vfx/`, then `node projects/studio-demo/pipelines/flipbooks/optimize-assets.mjs vfx/` makes the lossless WebP versions that the Studio loads.

Working notes from the latest VFX loop, with the places that still fall short of the reference video: `work/vfx-loop/BACKLOG.md`.
