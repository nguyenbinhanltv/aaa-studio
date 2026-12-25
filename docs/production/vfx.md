# Effects

The rules for effects, for any project, and the shared code they are made of. The systems of a single project stand in its own documents.

Every in-fight effect uses a pool, is built once and is compiled after the loading screen. A project keeps its colours in one palette, and its effects read that palette instead of setting their own colours.

## What every project can use

| Code | What it gives |
|---|---|
| `packages/vfx/library/` | The effects and materials of the **Thư viện VFX** (VFX library; workspace `library`), which the test rooms and the cards are built from |
| `apps/studio/vfx/rooms/` | The Studio's test rooms (`apps/studio/vfx/rooms.ts`). A package lists the ones it offers in its effects part (`packages/project-api/effects.ts`), and may supply rooms of its own there. A project made in the Studio shows no rooms |
| `packages/vfx/curl.ts` | GPU particles driven by curl noise |
| `packages/renderer/render.ts` | Screen-space distortion, impact frames, the color grading of an ultimate, bloom |

- **Move layers in the Kỹ năng tab.** The project declares them, by what each one names: uniforms, an object name, a pool. The Studio hides what a layer names and knows no name of its own (`apps/studio/vfx/layers.ts`). A new effect that should switch with a layer gets its name added in the project's list.
- **Effect checks shared by the Studio and the VFX skill.** `packages/vfx/spec.mjs` (the effect spec's checks, the "Hồ sơ" tab and the skill's `spec-check.mjs`), `packages/vfx/seek.mjs` (the frame contract's check, the skill's `seek-check.mjs`) and `packages/vfx/frame-sample.mjs` (the sample frame-keyed effect). They import nothing; `node tests/e-vfx-shared.mjs` runs them without `.agents/`. The skill's old paths (`.agents/skills/aaa-combat-vfx/scripts/spec-core.mjs`, `.agents/skills/aaa-combat-vfx/scripts/seek-core.mjs`, `.agents/skills/aaa-combat-vfx/assets/effect.sample.mjs`) re-export them until the Studio's imports have switched.
- **Shader lab.** The skill keeps the GLSL extraction and the five trial materials (`.agents/skills/aaa-combat-vfx/references/shader-lab.md`).

## Adding an in-fight effect

1. Use an existing shape or `mode` first. A new material is a new shader program that must be warmed up.
2. Take a fixed pool. Create nothing during a fight.
3. Give the module a `warm(on)` function and call it in the warm-up step. In a project with a training room, check with `node tools/test/probe-frame.mjs`: 0 programs linked mid-fight.
4. Draw a dark layer under the bright layer. Pure additive light burns to white under bloom (the threshold is in `packages/renderer/render.ts`).
5. Keep large shapes out of the line between the camera and the character.
6. Look at it in the Studio (workspace **Kỹ năng VFX** (VFX skills), at ½ and ¼ speed), then measure the frame time with the browser test of the project.

## Baked shapes and flipbooks

- **Meshes.** UV0 is the direction of the flow, COLOR_0 the coverage at the edge. A script that builds them gives the same result on every run.
- **Atlases.** 4×4 frames in one picture: R energy, G opacity, B erosion. They are data, so they ship as lossless WebP and without mipmaps.
- **Packing.** Never quantize an effect mesh: see [packing a model](assets.md#packing-a-model).

How to get both out of Blender and FFmpeg is on the docs site under [effect meshes from Blender](https://studio3d.alandev.io.vn/docs/pipeline/blender-vfx).
