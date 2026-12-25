# Studio Demo: characters, models and fight effects

What this project puts on the stage, the files it ships and how they are built again. The rules that hold for every project are in [models, motion and sound](assets.md) and [effects](vfx.md).

The project has the following entries. The **Sổ nhân vật** (character book; `apps/studio/characters/registry.ts`, a tab in the **Nhân vật** (character) workspace) records the file, rig root, attachment points and look-at bones of each entry. The Phòng tập starts with the stand-in. Select Tạ Hồi Yến before taking control to use Xuyên Vũ. Each session has one fighter.

| Entry | Type | Code | Notes |
|---|---|---|---|
| Tạ Hồi Yến | Fighter with a private VRM | `projects/studio-demo/content/practice/fighters/ta-hoi-yen/fighter.ts` | [Xuyên Vũ motions](animation.md) and [setup](#the-private-model) |
| Stand-in | Placeholder fighter | `projects/studio-demo/content/practice/stand-in.ts` | Fights for every item but Tạ Hồi Yến. See below |
| HIYUKI | VRM avatar, Studio only | `projects/studio-demo/studio/avatar.ts` | [Own page](character/hiyuki.md) |
| Tacet Construct | Dummy | `public/assets/dummy.glb` | |

HIYUKI is not a fighter: no fight code knows about her. She stands in her own spot on her own floor disc and loads the first time she is selected. Tạ Hồi Yến stands on a spot of her own the same way, and fights as herself in the **Phòng tập**.

## Tạ Hồi Yến

The [controller](../../projects/studio-demo/content/practice/fighters/ta-hoi-yen/fighter.ts) uses the [local VRM](#the-private-model) and the same [motions](animation.md) as the timeline. WASD runs, Shift or right click dashes in the input direction or forward, and a left click starts a cut. Click again during a cut to queue the next one or hold for the three-hit chain. Dash travels 2.35 m in open space, grants 340 ms of invulnerability and can chain to an attack after frame 31. A hit from the opponent interrupts the chain.

### The private model

Tạ Hồi Yến is a private, local VRM. Her [project entry](../../projects/studio-demo/content/characters/ta-hoi-yen.ts) pins the SHA-256 of the approved Charakuru export. The binary is not tracked or copied into the build. In Studio Demo, import the original `Xie-Huiyan-v2.vrm` through the project panel and save. A previous GLB import with identical bytes also works. The project editor accepts self-contained GLB and VRM up to 22 MiB. A reset removes the local reference until the project is restored or the file imported again.

### Xuyên Vũ, the sword

The [katana and scabbard](../../projects/studio-demo/content/weapons/xuyen-vu.ts) are generated in the project. The weapon stand (`w:xuyen-vu`) works without the VRM. With the model installed, open `?project=studio-demo&ws=character&item=ta-hoi-yen&equip=xuyen-vu` to inspect the [right-hand fit](../../projects/studio-demo/content/characters/ta-hoi-yen-fit.ts). The [animated export](animation.md) includes the sword.

Use Node 24 and run `node projects/studio-demo/pipelines/ta-hoi-yen/export-xuyen-vu.mjs <output-directory>` to produce separate self-contained GLBs. The exporter reopens both files and checks dimensions, sockets and sampled clearance in the sheathed position. Both origins coincide at the guard when sheathed. In metres, +Y runs from `Socket_Weapon_Base` to the blade end at Y = 1. The 32 cm hilt extends along −Y. Align `Socket_Hand_R` with the palm and use `Socket_Hand_L` as a support target. The static fit does not model the draw, collision during motion or combat range.

## Stand-in

Qingxiao (the default fighter, called "Xiao" by the user), Suhsin (both her duel and colossal forms), Tuyết Ly and Qingxiao's two swords, Kiếm linh and Đại kiếm Thiên Sương, were removed on 2026-12-21 at the user's word, with their files, pipelines, tools and tests (git tag `before-xiao-removal`; models and work folders in `D:\claude-archive\xiao-removed`). The fight layer stays with a stand-in: a grey mannequin about 1.7 m tall in the hero group. WASD walks it (1.6 m/s), Shift runs it (4.5 m/s), the construct can hit it (a short flinch), and Q is still the party's Echo. It has no clips, attacks, skills or gauges: every other move key shows "Chưa có đấu thủ: đấu thủ tạm không có chiêu". The HUD names it "Đấu thủ tạm". It hides while Tạ Hồi Yến fights.

## What is in the release

`tools/test/docs.mjs` checks the clip and triangle counts in this table.

| File | Clips | Triangles | What it is |
|---|---:|---:|---|
| `public/assets/hiyuki/HIYUKI.glb` | 5 | 82,766 | HIYUKI, the user's VRM avatar made with Charakuru: Studio only, loaded when selected (`projects/studio-demo/studio/avatar.ts`) |
| `public/assets/hiyuki/katana.glb` | 0 | 22,883 | HIYUKI's katana, in the grip coordinate frame (origin where the right hand holds it, blade along -Z, sharp edge along +Y) |
| `public/assets/hiyuki/saya.glb` | 0 | 16,939 | Scabbard, same coordinate frame: both hang on the attachment bone `katana_hip.L` |
| `public/assets/dummy.glb` | 0 | 11,708 | Tacet Construct |
| `public/assets/env/sanctuary.glb` | 0 | 55,372 | 18 reusable pieces of the arena |
| `public/assets/vfx/vfx_meshes.glb` | 0 | 21,808 | Effect meshes |

Alongside them are the flipbooks in `public/assets/vfx/` (lossless WebP; the original PNGs are in `assets/raw/vfx/`, outside git and the build). There is no music. The fight's sound effects are synthesized in code (see [audio.md](audio.md)); the only audio file for this part is the CC0 foley bank `projects/studio-demo/content/audio/foley-bank.wav` ([license](../../LICENSES/foley.md)). HIYUKI's lines and pre-mixed tracks are WAV, MP3 and OGG in `projects/studio-demo/content/characters/hiyuki-*/` (see [the HIYUKI page](character/hiyuki.md)).

The 14 public files the project declares: eleven are made by its own pipelines (the arena, the effect meshes, the flipbooks), HIYUKI.glb is the user's private avatar (`LICENSES/charakuru.md`), and the other three, `dummy.glb`, the katana and the saya, are models the user made with Tripo and Meshy (`LICENSES/user-models.md`).

Qingxiao's two GLBs, Tuyết Ly's VRM and clips, and Suhsin's two GLBs left the project on 2026-12-21; copies are in `D:\claude-archive\xiao-removed` and the committed files are at git tag `before-xiao-removal`. The fight's stand-in fighter is built in code (`projects/studio-demo/content/practice/stand-in.ts`) and has no model file.

## Fight effects

The effects of the fight read their colours from the current palette in `projects/studio-demo/runtime/effects/theme.ts` and are compiled after the loading screen (`projects/studio-demo/studio/arena/warm.ts`).

| System | What it draws |
|---|---|
| `projects/studio-demo/runtime/effects/impact.ts` | The baked kit: flipbook slashes, ink, shock domes, debris, floor marks, funnels. One material, `FlipbookVFXMaterial`, picks the shape with `mode`, so everything shares one shader program. A dark layer under the bright layer, plus a refraction layer |
| `packages/vfx/curl.ts` | GPU particles driven by curl noise |
| `projects/studio-demo/content/vfx/havoc.ts` | Space cuts and tears, seals and floor cracks, pillars, spheres, shards, light motes |
| `projects/studio-demo/runtime/effects/fx.ts` | Blade ribbons, rings, sparks, damage numbers |
| `projects/studio-demo/content/practice/actors.ts` | The dummy's hit flash, afterimages, Echo's ghosts |
| `packages/renderer/render.ts` | Screen-space distortion, impact frames, the ultimate's color grading, bloom |

Qingxiao's effects (her ink-wash ribbons, small swords, blade style and the Thiên Sương Vạn Kiếm ultimate) were removed with her on 2026-12-21; the stand-in fighter plays none. A new fighter's effect timing should follow its clips the way hers did (git tag `before-xiao-removal`).

- **Rooms.** The project lists its rooms of the VFX library in `projects/studio-demo/studio/effects/catalog.ts`, with the [Huyết Hoa](huyet-hoa.md) package among them.
- **Move layers.** The same file declares them: `LAYERS` has the blade by its blade-style uniforms, the trail by its object name, the shockwave by its name table and the impact pool, and the camera shake; `TUNE` has the blade style's ink, qi, erosion and held uProgress. A new effect that should switch with a layer gets its name added there; the workshop's test checks every named object is still in the scene.
- **HIYUKI.** Her sword effects are in `projects/studio-demo/content/characters/hiyuki-katana/` (Iai) and `projects/studio-demo/content/effects/hiyuki-*/` (Combat, Twin, R1); see [her page](character/hiyuki.md). Her scene for the shader lab is `projects/studio-demo/pipelines/hiyuki-shader-lab/`.

Working notes from the latest VFX loop, with the places that still fall short of the reference video: `work/vfx-loop/BACKLOG.md`.

## Baked effects and the arena

`projects/studio-demo/pipelines/blender/vfx_kit.py` builds the seven meshes of `vfx_meshes.glb` (UV0 is the flow direction, COLOR_0 is the edge coverage). `projects/studio-demo/pipelines/flipbooks/bake_flipbooks.py` draws four 4×4 atlases (R energy, G opacity, B erosion) and a ripple normal map. Both give the same result on every run. The meshes go straight into `public/assets/vfx/`; the atlases are written as PNG to `assets/raw/vfx/`, then `node projects/studio-demo/pipelines/flipbooks/optimize-assets.mjs vfx/` makes the lossless WebP versions that the Studio loads.

These scripts write to `public/assets/` as soon as they run, and some are older than the shipped files. Check `git status` after running them and restore with git.

| Script | Writes | Still used? |
|---|---|---|
| `projects/studio-demo/pipelines/blender/vfx_kit.py` | `public/assets/vfx/` | yes |
| `projects/studio-demo/pipelines/flipbooks/bake_flipbooks.py`, then `node projects/studio-demo/pipelines/flipbooks/optimize-assets.mjs vfx/` | PNG into `assets/raw/vfx/`, then WebP into `public/assets/vfx/` | yes |
| `projects/studio-demo/pipelines/blender/sanctuary.py` | `crowns.json` and the PNG images; the model is written to `work/sanctuary.glb` | yes |
| `pipelines/blender/weapons_tripo.py` | the weapons folder in public/assets, now gone | **no**: no weapon files ship anymore |

`node projects/studio-demo/pipelines/flipbooks/optimize-assets.mjs` converts the project's colour textures to WebP; `--check` lists the status. It only touches files that have no WebP yet, so run it again after a pipeline exports a file again.

Arena: `blender -b --python-exit-code 1 -P projects/studio-demo/pipelines/blender/sanctuary.py`, then `gltf-transform meshopt work/sanctuary.glb public/assets/env/sanctuary.glb`. The arena's loader has the decoder this needs.

## Inputs kept in `work/`

`work/` is outside git, but these items are inputs. Do not delete them when cleaning up:

- `work/weapons/`: the weapon sources
- `work/hiyuki-katana/`: HIYUKI's sword, and the step that adds its bones to her
- `work/kit/backup-cleanup-2/`: textures before the switch to WebP
- The Xiao, Tuyết Ly and Suhsin folders (xiao-kit, xiao-rig, xiao-anim, xueli, boss_fox and the rest) left `work/` on 2026-12-21 for `D:\claude-archive\xiao-removed`.
- Rin's folders were deleted on 2026-12-22 at the user's word. See the [cleanup record](../planning/work-cleanup.md).

## Still missing

- A real fighter to replace the stand-in.
