# Assets

Models live under `public/assets/`. Files of 5 MB or more are not committed (see below).

## Private Studio Demo character

Tạ Hồi Yến is a private, local VRM. Her [project entry](../../projects/studio-demo/content/characters/ta-hoi-yen.ts) pins the SHA-256 of the approved Charakuru export. The binary is not tracked or copied into the build. In Studio Demo, import the original `Xie-Huiyan-v2.vrm` through the project panel and save. A previous GLB import with identical bytes also works. The project editor accepts self-contained GLB and VRM up to 22 MiB. A reset removes the local reference until the project is restored or the file imported again.

### Xuyên Vũ

The [katana and scabbard](../../projects/studio-demo/content/weapons/xuyen-vu.ts) use vertex colours. The stand (`w:xuyen-vu`) needs no VRM. With the private model installed, open `?project=studio-demo&ws=character&item=ta-hoi-yen&equip=xuyen-vu` to inspect the [right-hand fit](../../projects/studio-demo/content/characters/ta-hoi-yen-fit.ts). Normal character links keep the T-pose.

Use Node 24 and run `node tools/studio/export-xuyen-vu.mjs <output-directory>` to produce separate self-contained GLBs. The exporter reopens both files and checks dimensions, sockets and sampled clearance in the sheathed position. Both origins coincide at the guard when sheathed. In metres, +Y runs from `Socket_Weapon_Base` to the blade end at Y = 1. The 32 cm hilt extends along −Y. Align `Socket_Hand_R` with the palm and use `Socket_Hand_L` as a support target. The static fit does not model the draw, collision during motion or combat range.

## What ships

`tools/test/docs.mjs` checks the clip and triangle counts in this table.

| File | Clips | Triangles | What |
|---|---:|---:|---|
| `public/assets/qingxiao-frostblade/qingxiao-frostblade.glb` | 46 (changing) | 336,540 | Qingxiao's body, drawn over the old rig |
| `public/assets/qingxiao/qingxiao.glb` | 47 | 34,431 | Qingxiao's old rig: runs hidden and holds the fight logic. Its images are one pixel each |
| `public/assets/hiyuki/HIYUKI.glb` | 5 | 82,766 | HIYUKI, the user's VRM avatar made with Charakuru: Studio only, loaded when chosen (`apps/studio/avatar.ts`) |
| `public/assets/hiyuki/katana.glb` | 0 | 22,883 | HIYUKI's katana, in grip space (origin at the right-hand grip, blade along -Z, edge along +Y) |
| `public/assets/hiyuki/saya.glb` | 0 | 16,939 | Its saya, in the same space: both hang on her socket bone `katana_hip.L` |
| `public/assets/xueli/xueli.vrm` | 0 | 109,121 | Tuyết Ly (VRM 1.0, MToon, 23 spring chains, expressions, katana on `weapon_R`): Studio only, loaded when chosen (`apps/studio/xueli.ts`) |
| `public/assets/boss_fox/boss_fox.glb` | 7 | 28,300 | Suhsin |
| `public/assets/boss_fox/boss_fox_colossal.glb` | 3 | 15,536 | Suhsin, colossal |
| `public/assets/dummy.glb` | 0 | 11,708 | Tacet Construct |
| `public/assets/env/sanctuary.glb` | 0 | 55,372 | 18 reusable pieces of the arena |
| `public/assets/vfx/vfx_meshes.glb` | 0 | 21,808 | Effect meshes |

Also included are the flipbooks in `public/assets/vfx/` (lossless WebP; their PNG sources are in `assets/raw/vfx/`, outside git and the build). There is no music and no audio file: every sound effect is synthesized in code (see [audio.md](./audio.md)).

## Models not in git

Since 2026-12-18 models of 5 MB or more are not committed (`.gitignore` lists them). A fresh clone lacks them; rebuild each from its pipeline. A copy of the version current on 2026-12-18 is in `assets/raw/shipped/` (the old rig there still has its images).

| File | Rebuilt by |
|---|---|
| `public/assets/qingxiao-frostblade/qingxiao-frostblade.glb` | The Xiao pipeline in `work/xiao-kit/` and `work/xiao-rig/` (body from `work/xiao-frostblade-01/`) |
| `public/assets/qingxiao/qingxiao.glb` | `pipelines/blender/qingxiao.py` and the passes in [animation.md](./animation.md) |
| `public/assets/hiyuki/HIYUKI.glb` | Outside this repo, in `D:\METAGRIT\charakuru-avatar` (see below) |
| `public/assets/xueli/xueli.vrm` | `work/xueli/v01/16/coat_fit.py` writes `xueli-r11.vrm` there (see below) |

Earlier versions stay in git history up to commit `b61aad9`.

### HIYUKI

The avatar's source is the Charakuru character `c_6omuh0o7` (its source blend in the kit's data folder). The pipeline scripts are in `D:\METAGRIT\charakuru-avatar\tools\`; the editable result is `work-local/motion/motion-final.blend`, the outputs are in `export/`. Each step runs as `blender -b <in> --python <script> -- <args>`:

1. **retarget-clip.py**: four Tripo preset clips (`walk`, `idle`, `wave_goodbye_01`, `cheer`, retargeted by Tripo onto her auto-rig and sampled by **sample-clip.py**) onto the VRM rig, rest poses matched bone by bone (gives `motion.blend`).
2. **motion-finish.py**: hips lifted or lowered per frame so the lower sole touches the floor, then the rig's own VRM 1.0 spring settings (13 chains, 10 colliders) simulated at 48 Hz and keyed, so capes, hair and ribbons hang and swing without a VRM runtime (gives `motion-final.blend`). **motion-check.py** measures sole contact and joint bends.
3. **export-hiyuki.py**: `export/HIYUKI.glb` (MToon replaced by a plain material with the same texture, WebP textures, 26 face morph targets) and one VRMA per clip in `export/vrma/`. Copy the GLB to `public/assets/hiyuki/`.

The Studio draws her with a two-tone toon material made from the base colour texture, close to the MToon look in the kit.

Her katana and saya come from the Meshy Shadow Katana, split, scaled and fitted to her hand in `work/hiyuki-katana/` (its `NOTES.md` has every step). `work/hiyuki-katana/tools/fit-shadow.py` adds the socket bones `katana_grip.R` (right hand) and `katana_hip.L` (left hip) to `motion-final.blend` and saves `hiyuki-shadow.blend`; `work/hiyuki-katana/tools/export-katana.py` exports `katana.glb`, `saya.glb` and `HIYUKI.glb` (her export with the two socket bones) from that file. The two props are under 5 MB and committed.

### Tuyết Ly

An original character built in Blender from her concept (no Tripo, no Charakuru). Every step, its checks and its approvals are in `work/xueli/v01/` (`log.md`, and `16/ANIM-PLAN.md` for the animation). `work/xueli/v01/16/grip_fit.py` seats the katana in the closed right fist (`xueli-16-r1.blend`); `work/xueli/v01/16/sleeve_fit.py` adds three spring chains per sleeve for the hanging bag of each wide sleeve (`xueli-16-r2.blend`); the last step, `work/xueli/v01/16/coat_fit.py`, gives the long coat seven chains on its surface with weights blended smoothly round the body, and exports `xueli-r11.vrm`; copy it to `public/assets/xueli/xueli.vrm`.

Her eight clips are VRMA files under 300 KB each, committed in `public/assets/xueli/`. `work/xueli/v01/16/run_clip.sh <clip>` builds one from `work/xueli/v01/16/anim_gen.py` (keys, two-bone IK on every frame, Blender export) and checks it against three-vrm playback. `xueli_walk` and `xueli_run` loop in place: their feet move back at 1 m/s and 3 m/s, the speed the game (and the Studio, with "Tại chỗ" off) moves her root. Fourteen more, `xueli_hyk_<id>.vrma`, are HIYUKI's Combat v2 moves (`projects/studio-demo/content/effects/hiyuki-combat/kit.mjs`, all but IN and OUT) carried over at 60 Hz by `work/xueli/v01/16/combat/retarget.py`, run in Blender on `xueli-16-r1.blend` with `work/hiyuki-combat/Hiyuki.glb`; copy its outputs into `public/assets/xueli/`.

## Compression

`node tools/optimize-assets.mjs` turns colour textures into WebP; `--check` lists the state. It only touches files that have none yet, so run it after a pipeline exports a file again.

**Do not quantize positions or run gltfpack or `gltf-transform meshopt` on** the effect meshes. Their shaders read `position` in metres and the custom attributes `_CORE`, `_FINISH`, `_INKW` and `_INKC`. Those tools break them without any error. The animated models (`qingxiao`, the fox) and the sanctuary are packed with meshopt, and their loaders expect it.

To shrink such a model without changing a value: `node tools/glb-meshopt-lossless.mjs <in.glb> <out.glb>`. It packs geometry, morph targets and animation with no quantization, filter or reordering, and checks that every buffer view decodes to the bytes it had.

`gltf-transform webp` on a meshopt file writes the geometry back unpacked. `tools/glb-splice-images.py` puts the new images into the original file instead.

## Scripts that overwrite `public/`

These write into `public/assets/` as soon as they run, and some are older than the file that ships. Check `git status` afterwards, and restore with git.

| Script | Writes | Current? |
|---|---|---|
| `pipelines/blender/vfx_kit.py` | `public/assets/vfx/` | yes |
| `tools/bake_flipbooks.py`, then `node tools/optimize-assets.mjs vfx/` | PNG into `assets/raw/vfx/`, then the WebP into `public/assets/vfx/` | yes |
| `pipelines/blender/sanctuary.py` | `crowns.json` and the PNG maps; the model goes to `work/sanctuary.glb` | yes |
| `pipelines/blender/qingxiao.py` | event files unless `QX_OUT` is set | yes, see [animation.md](./animation.md) |
| `pipelines/blender/weapons_tripo.py` | the weapons folder under public/assets, which no longer exists | **no**: no weapon file ships any more; `jian.py` still imports its helpers |

Xiao's old jian file (qingxiao_jian.glb, in the weapons folder under public/assets) left the game on 2026-12-18: it was still downloaded but never drawn, since her swords are built in code (`projects/studio-demo/content/vfx/spirit-jian.ts`, `packages/animation/sword-rig.ts`). The file is in git before that day; `pipelines/blender/jian.py` and `pipelines/blender/jian_game.py` are what built it.

The sanctuary: `blender -b --python-exit-code 1 -P pipelines/blender/sanctuary.py`, then `gltf-transform meshopt work/sanctuary.glb public/assets/env/sanctuary.glb`.

## Pipeline inputs kept in `work/`

To slim a finished milestone folder (drop EXR, caches and frame sequences, keep `.blend`, GLB, ZIP, films and review sheets): `node tools/work-prune.mjs <folder>` lists what would go, `--apply` deletes it for good.

`work/` is scratch space outside git, but these are inputs. Do not delete them in a clean-up:

- The Python environment that `work/xiao-anim/ruler_x.py` runs in (its path is in that script)
- `work/boss_fox/fox-rigged.glb`: the fox
- `work/weapons/`: the jian and the other weapon sources
- `work/kit/backup-cleanup-2/`: textures before WebP
- The scythe left the project on 2026-12-18 and its sources outside git (the scythe07, scythe07b and scythe-split work folders and the kaede-redux raw folder) were deleted the same day at the user's word. The shipped file is in git before that day: `git show ed0f902:public/assets/weapons/scythe.glb`. The list of deleted files is `work/cleanup/lists/scythe-sources-2026-12-18.txt`.
