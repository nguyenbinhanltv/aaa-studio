# Assets

Models live in `public/assets/`. Files of 5 MB or more are not committed (see below). `projects/studio-demo/catalog/assets.json` records the ID, type, location, size and SHA-256 of every file the build copies.

## Private Studio Demo character

Tạ Hồi Yến is a private, local VRM. Her [project entry](../../projects/studio-demo/content/characters/ta-hoi-yen.ts) pins the SHA-256 of the approved Charakuru export. The binary is not tracked or copied into the build. In Studio Demo, import the original `Xie-Huiyan-v2.vrm` through the project panel and save. A previous GLB import with identical bytes also works. The project editor accepts self-contained GLB and VRM up to 22 MiB. A reset removes the local reference until the project is restored or the file imported again.

### Xuyên Vũ

The [katana and scabbard](../../projects/studio-demo/content/weapons/xuyen-vu.ts) are generated in the project. The weapon stand (`w:xuyen-vu`) works without the VRM. With the model installed, open `?project=studio-demo&ws=character&item=ta-hoi-yen&equip=xuyen-vu` to inspect the [right-hand fit](../../projects/studio-demo/content/characters/ta-hoi-yen-fit.ts). The [animated export](animation.md) includes the sword.

Use Node 24 and run `node tools/studio/export-xuyen-vu.mjs <output-directory>` to produce separate self-contained GLBs. The exporter reopens both files and checks dimensions, sockets and sampled clearance in the sheathed position. Both origins coincide at the guard when sheathed. In metres, +Y runs from `Socket_Weapon_Base` to the blade end at Y = 1. The 32 cm hilt extends along −Y. Align `Socket_Hand_R` with the palm and use `Socket_Hand_L` as a support target. The static fit does not model the draw, collision during motion or combat range.

## What is in the release

`tools/test/docs.mjs` checks the clip and triangle counts in this table.

| File | Clips | Triangles | What it is |
|---|---:|---:|---|
| `public/assets/qingxiao-frostblade/qingxiao-frostblade.glb` | 46 (changing) | 336,540 | Qingxiao's body, drawn over the old rig |
| `public/assets/qingxiao/qingxiao.glb` | 47 | 34,431 | Qingxiao's old rig: runs hidden and keeps the fight logic. Each image is only one pixel |
| `public/assets/hiyuki/HIYUKI.glb` | 5 | 82,766 | HIYUKI, the user's VRM avatar made with Charakuru: Studio only, loaded when selected (`apps/studio/avatar.ts`) |
| `public/assets/hiyuki/katana.glb` | 0 | 22,883 | HIYUKI's katana, in the grip coordinate frame (origin where the right hand holds it, blade along -Z, sharp edge along +Y) |
| `public/assets/hiyuki/saya.glb` | 0 | 16,939 | Scabbard, same coordinate frame: both hang on the attachment bone `katana_hip.L` |
| `public/assets/xueli/xueli.vrm` | 0 | 109,121 | Tuyết Ly (VRM 1.0, MToon, 23 spring chains, expressions, katana on `weapon_R`): Studio only, loaded when selected (`apps/studio/xueli.ts`) |
| `public/assets/boss_fox/boss_fox.glb` | 7 | 28,300 | Suhsin |
| `public/assets/boss_fox/boss_fox_colossal.glb` | 3 | 15,536 | Giant Suhsin |
| `public/assets/dummy.glb` | 0 | 11,708 | Tacet Construct |
| `public/assets/env/sanctuary.glb` | 0 | 55,372 | 18 reusable pieces of the arena |
| `public/assets/vfx/vfx_meshes.glb` | 0 | 21,808 | Effect meshes |

Alongside them are the flipbooks in `public/assets/vfx/` (lossless WebP; the original PNGs are in `assets/raw/vfx/`, outside git and the build). There is no music. The fight's sound effects are synthesized in code (see [audio.md](audio.md)); the only audio file for this part is the CC0 foley bank `projects/studio-demo/content/audio/foley-bank.wav` ([license](../../LICENSES/foley.md)). HIYUKI's lines and pre-mixed tracks are WAV, MP3 and OGG in `projects/studio-demo/content/characters/hiyuki-*/` (see [the HIYUKI page](character/hiyuki.md)).

## Models not in git

Models of 5 MB or more are not committed (`.gitignore` lists them). A fresh clone lacks them: rebuild each file from its pipeline. Copies of the 2026-12-18 versions are in `assets/raw/shipped/` (the old rig there still has its images).

| File | Rebuild with |
|---|---|
| `public/assets/qingxiao-frostblade/qingxiao-frostblade.glb` | The Xiao pipeline in `work/xiao-kit/` and `work/xiao-rig/` (body from `work/xiao-frostblade-01/`) |
| `public/assets/qingxiao/qingxiao.glb` | `pipelines/blender/qingxiao.py` and the passes in [animation.md](animation.md) |
| `public/assets/hiyuki/HIYUKI.glb` | Outside this repo, in `D:\METAGRIT\charakuru-avatar` (see below) |
| `public/assets/xueli/xueli.vrm` | `work/xueli/v01/16/coat_fit.py` writes `xueli-r11.vrm` there (see below) |

Earlier versions are still in git up to commit `b61aad9`. A new worktree does not have these files: copy them from the main folder before building or testing.

### HIYUKI

The avatar's source is the Charakuru character `c_6omuh0o7` (the original blend file is in the kit's data folder). The pipeline scripts are in `D:\METAGRIT\charakuru-avatar\tools\`; the editable result is `work-local/motion/motion-final.blend`, and the output goes to `export/`. Each step runs as `blender -b <in> --python <script> -- <args>`:

1. **retarget-clip.py**: the four Tripo preset clips (`walk`, `idle`, `wave_goodbye_01`, `cheer`, retargeted by Tripo onto her auto-rig and sampled by **sample-clip.py**) are moved to the VRM rig, with the rest pose matched bone by bone (output `motion.blend`).
2. **motion-finish.py**: raises or lowers the hips per frame so the lower shoe sole touches the floor, then simulates the rig's own VRM 1.0 springs (13 chains, 10 colliders) at 48 Hz and keys them, so the cloak, hair and ribbons hang and sway without a VRM runtime (output `motion-final.blend`). **motion-check.py** measures shoe-sole contact and joint bend.
3. **export-hiyuki.py**: `export/HIYUKI.glb` (MToon replaced by a regular material with the same textures, WebP textures, 26 face morphs) and one VRMA per clip in `export/vrma/`. Copy the GLB into `public/assets/hiyuki/`.

The Studio draws her with a two-tone toon material taken from the original color texture, close to the MToon look in the kit.

The katana and scabbard come from Meshy's Shadow Katana, split, scaled down and fitted to her hand in `work/hiyuki-katana/` (`NOTES.md` records every step). `work/hiyuki-katana/tools/fit-shadow.py` adds the attachment bones `katana_grip.R` (right hand) and `katana_hip.L` (left hip) to `motion-final.blend` and saves `hiyuki-shadow.blend`; `work/hiyuki-katana/tools/export-katana.py` exports `katana.glb`, `saya.glb` and HIYUKI.glb (the version with the two attachment bones) from that file. The two props are under 5 MB, so they are committed.

The Iai clip `ue_katana_iai` is in HIYUKI.glb. Her other clips are compressed data in `projects/studio-demo/content/characters/hiyuki-*/`, built by the pipelines listed on [the HIYUKI page](character/hiyuki.md).

### Tuyết Ly

An original character built in Blender from a concept (no Tripo or Charakuru). Every step, check and approval is in `work/xueli/v01/` (`log.md`, and `16/ANIM-PLAN.md` for animation). `work/xueli/v01/16/grip_fit.py` places the katana in the right fist (`xueli-16-r1.blend`); `work/xueli/v01/16/sleeve_fit.py` adds three spring chains per sleeve for the hanging pocket of the wide sleeves (`xueli-16-r2.blend`); the last step, `work/xueli/v01/16/coat_fit.py`, gives the long coat seven chains on its surface with weights blended smoothly around the body, then exports `xueli-r11.vrm`; copy it to `public/assets/xueli/xueli.vrm`.

Her eight clips are VRMA files under 300 KB, committed in `public/assets/xueli/`. `work/xueli/v01/16/run_clip.sh <clip>` builds one clip from `work/xueli/v01/16/anim_gen.py` (keys, two-bone IK on every frame, export from Blender) and checks it against how three-vrm plays it. `xueli_walk` and `xueli_run` loop in place: the feet move back at 1 m/s and 3 m/s, the same speed her root moves (in the Studio with **Tại chỗ** (in place) off). The fourteen `xueli_hyk_<mã>.vrma` clips (`<mã>` = the move code) are HIYUKI's Combat moves (`projects/studio-demo/content/effects/hiyuki-combat/kit.mjs`, except IN and OUT), transferred at 60 Hz by `work/xueli/v01/16/combat/retarget.py`, run in Blender on `xueli-16-r1.blend` with `work/hiyuki-combat/Hiyuki.glb`; copy the output into `public/assets/xueli/`.

## Compression

`node tools/optimize-assets.mjs` converts color textures to WebP; `--check` lists the status. The command only touches files that have no WebP yet, so run it again after a pipeline exports a file again.

**Do not quantize positions, and do not run gltfpack or `gltf-transform meshopt`** on the effect meshes. Their shaders read `position` in meters and the custom attributes `_CORE`, `_FINISH`, `_INKW`, `_INKC`. Those tools break them without reporting an error. The animated models (`qingxiao`, Suhsin) and the arena are compressed with meshopt, and their loaders need that.

To shrink such a model without changing any value: `node tools/glb-meshopt-lossless.mjs <in.glb> <out.glb>`. The command compresses geometry, morph targets and animation with no quantization, no filtering and no reordering, and checks that every buffer view decompresses to the original bytes.

`gltf-transform webp` on a meshopt file writes the geometry back uncompressed. Use `tools/glb-splice-images.py` to put the new images into the original file.

## Scripts that overwrite `public/`

These scripts write to `public/assets/` as soon as they run, and some are older than the shipped files. Check `git status` after running them and restore with git.

| Script | Writes | Still used? |
|---|---|---|
| `pipelines/blender/vfx_kit.py` | `public/assets/vfx/` | yes |
| `tools/bake_flipbooks.py`, then `node tools/optimize-assets.mjs vfx/` | PNG into `assets/raw/vfx/`, then WebP into `public/assets/vfx/` | yes |
| `pipelines/blender/sanctuary.py` | `crowns.json` and the PNG images; the model is written to `work/sanctuary.glb` | yes |
| `pipelines/blender/qingxiao.py` | the event file, unless `QX_OUT` is set | yes, see [animation.md](animation.md) |
| `pipelines/blender/weapons_tripo.py` | the weapons folder in public/assets, now gone | **no**: no weapon files ship anymore; `pipelines/blender/jian.py` still uses its helper functions |

Xiao's sword is built in code (`projects/studio-demo/content/vfx/spirit-jian.ts`, `packages/animation/sword-rig.ts`). The old jian file (qingxiao_jian.glb) is still in git before 2026-12-18; `pipelines/blender/jian.py` and `pipelines/blender/jian_game.py` are the scripts that built it.

Arena: `blender -b --python-exit-code 1 -P pipelines/blender/sanctuary.py`, then `gltf-transform meshopt work/sanctuary.glb public/assets/env/sanctuary.glb`.

## Pipeline inputs kept in `work/`

To slim down the folder of a finished milestone (drop EXR, caches and frame sequences, keep `.blend`, GLB, ZIP, movies and review sheets): `node tools/work-prune.mjs <thư mục>` (`<thư mục>` = the folder) lists what will be deleted, and `--apply` deletes it permanently.

`work/` is a workspace outside git, but the following items are inputs. Do not delete them when cleaning up:

- The Python environment that `work/xiao-anim/ruler_x.py` runs in (the path is written in that script)
- `work/boss_fox/fox-rigged.glb`: Suhsin
- `work/weapons/`: source of the jian and the other weapons
- `work/kit/backup-cleanup-2/`: textures before the switch to WebP
- Rin's folders: `work/rin04-m04`, `work/rin04-m05`, `work/rin04-m08`, `work/rin04-m08a1`, `work/rin03-eclipse08G`, `work/rin-chain`, `work/rin-pure`, `work/rin-pose` and `work/rin-niji-material05` (locked). The user decided to keep them (2026-12-18), even after Rin was removed from the Studio.
