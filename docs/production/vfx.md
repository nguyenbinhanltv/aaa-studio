# Effects

Every in-fight effect uses a pool, is built once and is compiled after the loading screen (`packages/core/warm.ts`). Colors come from the current palette in `packages/renderer/theme.ts`: effects read that palette instead of setting their own colors.

## Systems

| System | What it draws |
|---|---|
| `packages/vfx/impact.ts` | The baked kit: flipbook slashes, ink, shock domes, debris, floor marks, funnels. One material, `FlipbookVFXMaterial`, picks the shape with `mode`, so everything shares one shader program. A dark layer under the bright layer, plus a refraction layer |
| `packages/vfx/curl.ts` | GPU particles driven by curl noise |
| `projects/studio-demo/content/vfx/havoc.ts` | Space cuts and tears, seals and floor cracks, pillars, spheres, shards, light motes |
| `packages/vfx/fx.ts` | Blade ribbons, rings, sparks, damage numbers |
| `projects/studio-demo/content/vfx/qingvfx.ts`, `projects/studio-demo/content/vfx/qingswarm.ts` | Qingxiao's ink-wash ribbons and small swords |
| `packages/vfx/blade-style.ts`, `packages/vfx/tsvk/` | Qingxiao's blade style and the Thiên Sương Vạn Kiếm ultimate |
| `projects/studio-demo/content/practice/actors.ts` | The dummy's hit flash, afterimages, Echo's ghosts |
| `packages/renderer/render.ts` | Screen-space distortion, impact frames, the ultimate's color grading, bloom |

Qingxiao's effect timing follows the clip through `fireVfx` in `projects/studio-demo/content/practice/team.ts`.

Outside the fight:

- **Thư viện VFX** (VFX library; workspace `library`): the test rooms in `apps/studio/vfx/rooms/`, shared effect code in `packages/vfx/library/`, `packages/vfx/thien-quang/` and the [Huyết Hoa](huyet-hoa.md) package.
- **HIYUKI**: sword effects in `projects/studio-demo/content/characters/hiyuki-katana/` (Iai) and `projects/studio-demo/content/effects/hiyuki-*/` (Combat, Twin, R1); see [the HIYUKI page](character/hiyuki.md).

## Adding an in-fight effect

1. Use an existing shape or `mode` first. A new material is a new shader program that must be warmed up.
2. Take a fixed pool. Create nothing during a fight.
3. Give the module a `warm(on)` function and call it in the warm-up step. Check with `node tools/test/probe-frame.mjs`: 0 programs linked mid-fight.
4. Draw a dark layer under the bright layer. Pure additive light burns to white under bloom (the threshold is in `packages/renderer/render.ts`).
5. Keep large shapes out of the line between the camera and the character.
6. Look at it in the Studio (workspace **Kỹ năng VFX** (VFX skills), at ½ and ¼ speed), then run `node tests/team.mjs` to measure frame time.

## Baked sources

`pipelines/blender/vfx_kit.py` builds the seven meshes of `vfx_meshes.glb` (UV0 is the flow direction, COLOR_0 is the edge coverage). `tools/bake_flipbooks.py` draws four 4×4 atlases (R energy, G opacity, B erosion) and a ripple normal map. Both give the same result on every run. The meshes go straight into `public/assets/vfx/`; the atlases are written as PNG to `assets/raw/vfx/`, then `node tools/optimize-assets.mjs vfx/` makes the lossless WebP versions that the Studio loads.

Working notes from the latest VFX loop, with the places that still fall short of the reference video: `work/vfx-loop/BACKLOG.md`.
