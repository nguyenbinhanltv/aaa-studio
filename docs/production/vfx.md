# Effects

Everything is pooled, built once and compiled behind the loading screen. Colours come from `packages/renderer/theme.ts`: each hero has a palette, and effects read it instead of naming a colour.

## The systems

| System | What it draws |
|---|---|
| `packages/vfx/impact.ts` | The baked kit: flipbook slashes, ink, shock domes, splinters, floor decals, funnels. One material, `FlipbookVFXMaterial`, picks its look with `mode`, so all of it shares one program. Dark under light, plus a refraction layer |
| `packages/vfx/curl.ts` | GPU particles on curl-noise paths |
| `projects/studio-demo/content/vfx/havoc.ts` | Cuts and spatial tears, sigils and floor cracks, pillars, spheres, shards, motes |
| `packages/vfx/fx.ts` | The blade ribbon, rings, sparks, damage numbers |
| `projects/studio-demo/content/vfx/qingvfx.ts`, `projects/studio-demo/content/vfx/qingswarm.ts` | Qingxiao's ink-wash strings and small swords |
| `projects/studio-demo/content/practice/actors.ts` | The construct's hit flash, the afterimages and the Echo's spectre |
| `packages/renderer/render.ts` | Screen-space distortion, impact frames, the ultimate's grade, bloom |

Qingxiao's effect timing follows her clip through `fireVfx` in `projects/studio-demo/content/practice/team.ts`.

## Adding an effect

1. Use an existing shape or `mode` first. A new material is a new program to warm.
2. Take a fixed pool. Nothing may be created during play.
3. Give the module a `warm(on)` and call it from the warm-up. Check with `node tools/test/probe-frame.mjs`: 0 programs linked mid-fight.
4. Draw a dark layer under the light. Pure additive light burns out to white under the bloom (threshold in `packages/renderer/render.ts`).
5. Keep large shapes off the line between the camera and the hero.
6. Look at it in the studio (VFX panel, ½ and ¼ speed), then run `tests/team.mjs` for the frame times.

## Baked sources

`pipelines/blender/vfx_kit.py` builds the seven meshes of `vfx_meshes.glb` (UV0 is flow, COLOR_0 edge coverage). `tools/bake_flipbooks.py` paints the four 4×4 atlases (R energy, G opacity, B erosion) and the ripple normal. Both are deterministic. The meshes go straight into `public/assets/vfx/`; the atlases are written as PNG to `assets/raw/vfx/`, and `node tools/optimize-assets.mjs vfx/` makes the lossless WebP copies the game loads.

Work notes of the last VFX round, with what is still weaker than the reference videos: `work/vfx-loop/BACKLOG.md`.
