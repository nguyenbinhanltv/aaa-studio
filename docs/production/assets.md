# Assets

Models live in `public/assets/`. Files of 5 MB or more are not committed (see below). `projects/studio-demo/catalog/assets.json` records the ID, type, location, size and SHA-256 of every file the build copies.

## Private Studio Demo character

Tạ Hồi Yến is a private, local VRM. Her [project entry](../../projects/studio-demo/content/characters/ta-hoi-yen.ts) pins the SHA-256 of the approved Charakuru export. The binary is not tracked or copied into the build. In Studio Demo, import the original `Xie-Huiyan-v2.vrm` through the project panel and save. A previous GLB import with identical bytes also works. The project editor accepts self-contained GLB and VRM up to 22 MiB. A reset removes the local reference until the project is restored or the file imported again.

### Xuyên Vũ

The [katana and scabbard](../../projects/studio-demo/content/weapons/xuyen-vu.ts) are generated in the project. The weapon stand (`w:xuyen-vu`) works without the VRM. With the model installed, open `?project=studio-demo&ws=character&item=ta-hoi-yen&equip=xuyen-vu` to inspect the [right-hand fit](../../projects/studio-demo/content/characters/ta-hoi-yen-fit.ts). The [animated export](animation.md) includes the sword.

Use Node 24 and run `node projects/studio-demo/pipelines/ta-hoi-yen/export-xuyen-vu.mjs <output-directory>` to produce separate self-contained GLBs. The exporter reopens both files and checks dimensions, sockets and sampled clearance in the sheathed position. Both origins coincide at the guard when sheathed. In metres, +Y runs from `Socket_Weapon_Base` to the blade end at Y = 1. The 32 cm hilt extends along −Y. Align `Socket_Hand_R` with the palm and use `Socket_Hand_L` as a support target. The static fit does not model the draw, collision during motion or combat range.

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

Qingxiao's two GLBs, Tuyết Ly's VRM and clips, and Suhsin's two GLBs left the project on 2026-12-21; copies are in `D:\claude-archive\xiao-removed` and the committed files are at git tag `before-xiao-removal`. The fight's stand-in fighter is built in code (`projects/studio-demo/content/practice/stand-in.ts`) and has no model file.

## Models not in git

Models of 5 MB or more are not committed (`.gitignore` lists them). A fresh clone lacks them: rebuild each file from its pipeline. Copies of the 2026-12-18 versions are in `assets/raw/shipped/`.

| File | Rebuild with |
|---|---|
| `public/assets/hiyuki/HIYUKI.glb` | Outside this repo, in `D:\METAGRIT\charakuru-avatar` (see below) |

Earlier versions are still in git up to commit `b61aad9`. A new worktree does not have these files: copy them from the main folder before building or testing.

### HIYUKI

The avatar's source is the Charakuru character `c_6omuh0o7` (the original blend file is in the kit's data folder). The pipeline scripts are in `D:\METAGRIT\charakuru-avatar\tools\`; the editable result is `work-local/motion/motion-final.blend`, and the output goes to `export/`. Each step runs as `blender -b <in> --python <script> -- <args>`:

1. **retarget-clip.py**: the four Tripo preset clips (`walk`, `idle`, `wave_goodbye_01`, `cheer`, retargeted by Tripo onto her auto-rig and sampled by **sample-clip.py**) are moved to the VRM rig, with the rest pose matched bone by bone (output `motion.blend`).
2. **motion-finish.py**: raises or lowers the hips per frame so the lower shoe sole touches the floor, then simulates the rig's own VRM 1.0 springs (13 chains, 10 colliders) at 48 Hz and keys them, so the cloak, hair and ribbons hang and sway without a VRM runtime (output `motion-final.blend`). **motion-check.py** measures shoe-sole contact and joint bend.
3. **export-hiyuki.py**: `export/HIYUKI.glb` (MToon replaced by a regular material with the same textures, WebP textures, 26 face morphs) and one VRMA per clip in `export/vrma/`. Copy the GLB into `public/assets/hiyuki/`.

The Studio draws her with a two-tone toon material taken from the original color texture, close to the MToon look in the kit.

The katana and scabbard come from the Shadow Katana the user made with Meshy ([record](../../LICENSES/user-models.md)), split, scaled down and fitted to her hand in `work/hiyuki-katana/` (`NOTES.md` records every step). `work/hiyuki-katana/tools/fit-shadow.py` adds the attachment bones `katana_grip.R` (right hand) and `katana_hip.L` (left hip) to `motion-final.blend` and saves `hiyuki-shadow.blend`; `work/hiyuki-katana/tools/export-katana.py` exports `katana.glb`, `saya.glb` and HIYUKI.glb (the version with the two attachment bones) from that file. The two props are under 5 MB, so they are committed.

The Iai clip `ue_katana_iai` is in HIYUKI.glb. Her other clips are compressed data in `projects/studio-demo/content/characters/hiyuki-*/`, built by the pipelines listed on [the HIYUKI page](character/hiyuki.md).




## Compression

`node projects/studio-demo/pipelines/flipbooks/optimize-assets.mjs` converts Studio Demo's color textures to WebP; `--check` lists the status. The command only touches files that have no WebP yet, so run it again after a pipeline exports a file again.

**Do not quantize positions, and do not run gltfpack or `gltf-transform meshopt`** on the effect meshes. Their shaders read `position` in meters and the custom attributes `_CORE`, `_FINISH`, `_INKW`, `_INKC`. Those tools break them without reporting an error. The arena is compressed with meshopt, and its loader needs that.

## A character built by scripts

`node pipelines/avatar/scripted/run.mjs <step> …` builds a workshop character from its pictures without a mesh service: head and body out of a recipe (JSON), compared with the pictures, exported, then parts, bones, springs and expressions up to the review VRM. The steps are listed at the top of that file; the skill `agent-built-character` tells an agent how to use them and what the recipe holds; `pipelines/avatar/scripted/example.json` is a whole recipe. It needs Blender 5.2 or newer; comparing the pictures also needs Python with Pillow and NumPy.

The head and the hands come from the kit's body (`packages/avatar/assets/donor/`), so the terms in `LICENSES/charakuru.md` hold for every character built this way.

## Levels of a finished character

After **Hoàn tất**, `node pipelines/avatar/lod.mjs <character folder>` makes the files for Three.js and a check table, whatever source the meshes came from (no service, a few seconds; Blender only shrinks the textures). They go to `work/lod/<sha256 of the VRM>/` in the character's folder, never to `public/`.

| File | Triangles | What it keeps |
|---|---|---|
| `lod0` (GLB) | up to 100,000 | the finished VRM, packed without changing a value |
| `lod1` (GLB) | 25,000–45,000 (35,000) | skeleton, springs, every shape and expression; textures up to 2048 px |
| `lod2` (GLB) | 10,000–20,000 (15,000) | skeleton, the longest third of the spring chains, the blink and mouth shapes; textures up to 1024 px. The other expression names stay and do nothing |

The JSON report beside them holds the table: triangles, bones, draw calls, largest texture, bytes, weights, expression names, spring chains, and the outline of each level against the full model from 8 cameras (98% for LOD1, 96% for LOD2). The command prints it and exits 1 when a row fails. The reduction only picks among the model's own vertices, so weights, UVs and shapes stay exact. The files use `EXT_meshopt_compression`: the loader needs `setMeshoptDecoder`.

The **LOD** tab in **Nhân vật** lists the levels of a finished character, and the stage switches between them by distance.

## Packing a model without loss

To shrink such a model without changing any value: `node tools/glb-meshopt-lossless.mjs <in.glb> <out.glb>`. The command compresses geometry, morph targets and animation with no quantization, no filtering and no reordering, and checks that every buffer view decompresses to the original bytes.

`gltf-transform webp` on a meshopt file writes the geometry back uncompressed. Use `tools/glb-splice-images.py` to put the new images into the original file.

## Scripts that overwrite `public/`

These scripts write to `public/assets/` as soon as they run, and some are older than the shipped files. Check `git status` after running them and restore with git.

| Script | Writes | Still used? |
|---|---|---|
| `projects/studio-demo/pipelines/blender/vfx_kit.py` | `public/assets/vfx/` | yes |
| `projects/studio-demo/pipelines/flipbooks/bake_flipbooks.py`, then `node projects/studio-demo/pipelines/flipbooks/optimize-assets.mjs vfx/` | PNG into `assets/raw/vfx/`, then WebP into `public/assets/vfx/` | yes |
| `projects/studio-demo/pipelines/blender/sanctuary.py` | `crowns.json` and the PNG images; the model is written to `work/sanctuary.glb` | yes |
| `pipelines/blender/weapons_tripo.py` | the weapons folder in public/assets, now gone | **no**: no weapon files ship anymore |


Arena: `blender -b --python-exit-code 1 -P projects/studio-demo/pipelines/blender/sanctuary.py`, then `gltf-transform meshopt work/sanctuary.glb public/assets/env/sanctuary.glb`.

## Pipeline inputs kept in `work/`

To slim down the folder of a finished milestone (drop EXR, caches, raw `.rgb` video and frame sequences, keep `.blend`, GLB, ZIP, movies and review sheets): `node tools/work-prune.mjs <thư mục>` (`<thư mục>` = the folder) lists what will be deleted, and `--apply` deletes it permanently.

`work/` is a workspace outside git, but the following items are inputs. Do not delete them when cleaning up:

- `work/weapons/`: the weapon sources
- The Xiao, Tuyết Ly and Suhsin folders (xiao-kit, xiao-rig, xiao-anim, xueli, boss_fox and the rest) left `work/` on 2026-12-21 for `D:\claude-archive\xiao-removed`.
- `work/kit/backup-cleanup-2/`: textures before the switch to WebP
- Rin's folders were deleted on 2026-12-22 at the user's word. See the [cleanup record](../planning/work-cleanup.md).
