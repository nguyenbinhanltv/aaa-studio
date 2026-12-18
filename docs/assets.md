# Assets

Vite bundles Rin from `src/rin04/`. Other models live under `public/assets/`. Files of 5 MB or more are not committed (see below).

## What ships

`tools/test/docs.mjs` checks the clip and triangle counts in this table.

| File | Clips | Triangles | What |
|---|---:|---:|---|
| `src/rin04/Rin04.glb` | 45 | 151,728 | Rin04 and the W04 sword |
| `public/assets/qingxiao-frostblade/qingxiao-frostblade.glb` | 46 (changing) | 336,540 | Qingxiao's body, drawn over the old rig |
| `public/assets/qingxiao/qingxiao.glb` | 47 | 34,431 | Qingxiao's old rig: runs hidden and holds the fight logic |
| `public/assets/boss_fox/boss_fox.glb` | 7 | 28,300 | Suhsin |
| `public/assets/boss_fox/boss_fox_colossal.glb` | 3 | 15,536 | Suhsin, colossal |
| `public/assets/dummy.glb` | 0 | 11,708 | Tacet Construct |
| `public/assets/cinematics.glb` | 5 | 0 | Camera and construct tracks |
| `public/assets/weapons/qingxiao_jian.glb` | 0 | 12,212 | The jian, the small sword, an unused scabbard |
| `public/assets/weapons/scythe.glb` | 0 | 4,999 | The scythe, shown only in the studio |
| `public/assets/env/sanctuary.glb` | 0 | 55,372 | 18 reusable pieces of the arena |
| `public/assets/vfx/vfx_meshes.glb` | 0 | 21,808 | Effect meshes |

Also included are the flipbooks in `public/assets/vfx/` (lossless WebP; their PNG sources are in `assets/raw/vfx/`, outside git and the build) and four music tracks in `public/assets/bgm/`.

## Models not in git

Since 2026-12-18 models of 5 MB or more are not committed (`.gitignore` lists them). A fresh clone lacks them; rebuild each from its pipeline. A copy of the version current on 2026-12-18 is in `assets/raw/shipped/`.

| File | Rebuilt by |
|---|---|
| `src/rin04/Rin04.glb` | `work/rin-kit04/game/export.py`, then `work/rin-kit04/game/pack.py` |
| `public/assets/qingxiao-frostblade/qingxiao-frostblade.glb` | The Xiao pipeline in `work/xiao-kit/` and `work/xiao-rig/` (body from `work/xiao-frostblade-01/`) |
| `public/assets/qingxiao/qingxiao.glb` | `tools/blender/qingxiao.py` and the passes in [animation.md](animation.md) |

Earlier versions stay in git history up to commit `b61aad9`.

## Compression

`node tools/optimize-assets.mjs` turns colour textures into WebP; `--check` lists the state. It only touches files that have none yet, so run it after a pipeline exports a file again.

**Do not quantize positions or run gltfpack or `gltf-transform meshopt` on** the Golden Eclipse rig, the weapons or the effect meshes. Their shaders read `position` in metres and the custom attributes `_CORE`, `_FINISH`, `_INKW` and `_INKC`. Those tools break them without any error. The animated models (`qingxiao`, the fox) and the sanctuary are packed with meshopt, and their loaders expect it.

`gltf-transform webp` on a meshopt file writes the geometry back unpacked. `tools/glb-splice-images.py` puts the new images into the original file instead.

## Scripts that overwrite `public/`

These write into `public/assets/` as soon as they run, and some are older than the file that ships. Check `git status` afterwards, and restore with git.

| Script | Writes | Current? |
|---|---|---|
| `tools/blender/cam_rig.py` | `cinematics.glb` | yes |
| `tools/blender/vfx_kit.py` | `public/assets/vfx/` | yes |
| `tools/bake_flipbooks.py`, then `node tools/optimize-assets.mjs vfx/` | PNG into `assets/raw/vfx/`, then the WebP into `public/assets/vfx/` | yes |
| `tools/blender/sanctuary.py` | `crowns.json` and the PNG maps; the model goes to `work/sanctuary.glb` | yes |
| `tools/blender/qingxiao.py` | event files unless `QX_OUT` is set | yes, see [animation.md](animation.md) |
| `tools/blender/weapons_tripo.py` | `public/assets/weapons/` | **no**, replaced by the steps below; `jian_v2.py` still imports its helpers |

Rin's W04 sword ships inside `src/rin04/Rin04.glb`. The jian uses `tools/blender/jian_v2.py` followed by `tools/blender/jian_v2_game.py`.

The sanctuary: `blender -b --python-exit-code 1 -P tools/blender/sanctuary.py`, then `gltf-transform meshopt work/sanctuary.glb public/assets/env/sanctuary.glb`.

## Pipeline inputs kept in `work/`

To slim a finished milestone folder (drop EXR, caches and frame sequences, keep `.blend`, GLB, ZIP, films and review sheets): `node tools/work-prune.mjs <folder>` lists what would go, `--apply` deletes it for good.

`work/` is scratch space outside git, but these are inputs. Do not delete them in a clean-up:

- `work/rin-kit04/game/`: Rin04's export and pack scripts and the source `.blend`
- `work/boss_fox/fox-rigged.glb`: the fox
- `work/weapons/`: the jian and the other weapon sources
- `work/kit/backup-flysword/`: the scabbard inside the jian file
- `work/kit/backup-cleanup-2/`: textures before WebP
- `work/scythe07/`, `work/scythe07b/`, with `assets/raw/kaede-redux/Scythe07b.blend`: the scythe at full detail
- `work/scythe-split/split.mjs`: cut the game's scythe out of Kaede's model (in git at `ba79aac`)
