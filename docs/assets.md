# Assets

Everything the game loads is in `public/assets/`. Sources are outside git, in `assets/raw/`. `index.html` preloads the large models.

## What ships

`tools/test/docs.mjs` checks the clip and triangle counts in this table.

| File | Clips | Triangles | What |
|---|---:|---:|---|
| `public/assets/hero.glb` | 61 | 18,285 | The rig that plays all of Rin's clips. Its mesh shows only with `?rin=classic`, in the showcase and in afterimages |
| `public/assets/rin/base.glb` | 0 | 60,000 | Rin |
| `public/assets/rin/sovereign.glb` | 0 | 39,755 | Rin's Sovereign form, with its halo |
| `public/assets/qingxiao/qingxiao.glb` | 47 | 34,431 | Qingxiao |
| `public/assets/kaede/kaede.glb` | 20 | 59,427 | Kaede. Her textures are separate, listed in `materials.json` |
| `public/assets/boss_fox/boss_fox.glb` | 7 | 28,300 | Suhsin |
| `public/assets/boss_fox/boss_fox_colossal.glb` | 3 | 15,536 | Suhsin, colossal |
| `public/assets/dummy.glb` | 0 | 11,708 | Tacet Construct |
| `public/assets/cinematics.glb` | 5 | 0 | Camera and construct tracks |
| `public/assets/weapons/rin_katana.glb` | 0 | 17,000 | Katana and scabbard |
| `public/assets/weapons/rin_greatsword.glb` | 0 | 12,000 | Greatsword |
| `public/assets/weapons/rin_echo_blade.glb` | 0 | 1,789 | Rin's planted blades |
| `public/assets/weapons/qingxiao_jian.glb` | 0 | 12,212 | The jian, the small sword, an unused scabbard |
| `public/assets/blade.glb` | 0 | 2,922 | Rin's original sword |
| `public/assets/env/sanctuary.glb` | 0 | 55,372 | 18 reusable pieces of the arena |
| `public/assets/vfx/vfx_meshes.glb` | 0 | 21,808 | Effect meshes |

Also: `rin_greatsword_sheath.glb`, `rin_glass_sword.glb`, the flipbooks in `public/assets/vfx/`, four music tracks in `public/assets/bgm/`.

## Compression

`node tools/optimize-assets.mjs` turns colour textures into WebP; `--check` lists the state. It only touches files that have none yet, so run it after a pipeline exports a file again.

**Do not quantize positions or run gltfpack or `gltf-transform meshopt` on** Rin's bodies, the weapons or the effect meshes. Their shaders read `position` in metres and the custom attributes `_CORE` and `_FINISH`. Those tools break them without any error. The animated models (`hero`, `qingxiao`, `kaede`, the fox) and the sanctuary are packed with meshopt, and their loaders expect it.

`gltf-transform webp` on a meshopt file writes the geometry back unpacked. `tools/glb-splice-images.py` puts the new images into the original file instead.

## Scripts that overwrite `public/`

These write into `public/assets/` as soon as they run, and some are older than the file that ships. Check `git status` afterwards, and restore with git.

| Script | Writes | Current? |
|---|---|---|
| `tools/blender/cam_rig.py` | `cinematics.glb` | yes |
| `tools/blender/vfx_kit.py`, `tools/bake_flipbooks.py` | `public/assets/vfx/` | yes |
| `tools/blender/sanctuary.py` | `crowns.json` and the PNG maps; the model goes to `work/sanctuary.glb` | yes |
| `tools/blender/rin_clips.py`, `tools/blender/qingxiao.py` | event files, unless `RIN_OUT` / `QX_OUT` is set | yes, see [animation.md](animation.md) |
| `tools/blender/rin_forms.py` | `public/assets/rin/`, unless `--out` is given | bodies yes; its katana and greatsword are no longer used |
| `tools/blender/weapons.py`, `tools/blender/weapons_tripo.py` | `public/assets/weapons/` | **no**, replaced by the steps below |
| `tools/blender/kaede.py` | `kaede.glb` | **no**, see [animation.md](animation.md) |

Weapons as shipped: `tools/rin_weapons_up.mjs` (katana, greatsword), `tools/blender/rin_echo_blade.py` (echo blade, sheath), `tools/blender/jian_v2.py` then `tools/blender/jian_v2_game.py` (jian), `tools/blender/rin_glass_sword.py` (glass sword). They write aside.

The sanctuary: `blender -b --python-exit-code 1 -P tools/blender/sanctuary.py`, then `gltf-transform meshopt work/sanctuary.glb public/assets/env/sanctuary.glb`.

## Pipeline inputs kept in `work/`

`work/` is scratch space outside git, but these are inputs. Do not delete them in a clean-up:

- `work/hero-clean.glb`: Rin's clips
- `work/boss_fox/fox-rigged.glb`: the fox
- `work/weapons/`: the jian and the other weapon sources
- `work/kit/backup-rin-A1/`: katana and greatsword before merging, and the echo blade
- `work/kit/backup-flysword/`: the scabbard inside the jian file
- `work/kit/backup-cleanup-2/`: textures before WebP
- `work/rig07/`, `work/kaede08/`: Kaede's rig, clips and packing
- `work/studio/notes/`: the user's studio notes
