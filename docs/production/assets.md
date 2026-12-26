# Models, motion and sound: files and tools

How the files of a project are kept, packed, measured and made, for any package. What a single package ships, and how its own files are built again, stands in the documents of that package.

A package keeps its public files in `projects/<id>/public/assets/` and what its code reads in `projects/<id>/content/`. `catalog/assets.json` of the package records the ID, type, location, size and SHA-256 of every file the build copies, and `catalog/sources.json` says where each came from and under what terms. The fields are in the [docs site](https://studio3d.alandev.io.vn/docs/contracts/sources).

## Models not in Git

Models of 5 MB or more are not committed (user, 2026-12-18). For each one:

- `.gitignore` names the file, so nobody adds it by accident. Do not force-add it.
- The package lists it in `optional` of its `catalog/sources.json`, so a checkout without it still passes.
- The documents of the package say how to build it again.

A clone and a new worktree do not have these files. Build them again from their pipeline, or copy them from a checkout that has them: `bash tools/studio/worktree.sh link` does that for a worktree. The Studio says "The file … is missing" when it needs one, and goes on without it. Today there is one, HIYUKI's model in Studio Demo; the steps are on her page among that project's documents.

A model that only one person may use is not a file of the package at all: import it in the panel **Assets**, and it stays in the local store. The project editor accepts self-contained GLB and VRM up to 90 MB.

## What Git may hold

This repository is public. What was pushed once can be read by anybody, also after it is deleted, so models and keys are kept out before the push:

- **A plain `git add` leaves them out.** `.gitignore` names the endings of models, scenes, archives and key files, `.npmrc` and `.env`.
- **`node tools/test/layout.mjs` looks through every file Git holds or has staged,** and through the commits of the branch that `origin/main` does not have: none of these endings, no key file, nothing of 5 MB or more and no Git LFS. It runs in the gate and on every pull request. GitHub looks at the files only, because its checkout has no `origin/main` to compare the commits with; the check says so there. Run it before the first push of a branch: on GitHub it comes too late to keep a file private.
- **The exceptions** are in `tools/test/tracked.mjs`, each with the page that records where the file comes from, and again in `.gitignore`. The check compares the two.

It sees names and sizes, not contents. A picture, a film or a text of a private character passes, and so does a model under a name that hides what it is.

The small models under `tests/fixtures` are made for the tests and hold nothing of anybody else: `tests/fixtures/avatar-fbx/assembled-part.fbx` and `tests/fixtures/avatar-fbx/rigged-cube.fbx` are boxes exported from Blender, `tests/fixtures/projects/harbour/public/assets/harbour/keeper.glb` and `tests/fixtures/projects/minimal/content/triangle.glb` are written by code.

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

## Packing a model

| The file | Pack it with |
|---|---|
| Effect meshes, faces with expressions, VRM | `node tools/glb-meshopt-lossless.mjs <in.glb> <out.glb>` |
| A GLB with clips | `npx -y @gltf-transform/cli meshopt <in.glb> <out.glb> --level medium` |
| An arena or props without a shader of their own | `npx -y @gltf-transform/cli meshopt <in.glb> <out.glb>` |

- **Without loss.** `glb-meshopt-lossless.mjs` compresses geometry, morph targets and animation with no quantization, no filtering and no reordering, and checks that every buffer view decompresses to the original bytes.
- **Do not quantize effect meshes, and do not run gltfpack or `gltf-transform meshopt` on them.** Their shaders read `position` in metres and what is stored on the vertices. Those tools break them without reporting an error.
- **Clips need `--level medium`.** The filter of the default level breaks rotation channels. See [Measuring motion](#measuring-motion).
- **A packed file needs a decoder.** The loader calls `setMeshoptDecoder`, or it cannot open the file.
- **Textures.** Colour textures become WebP; normal maps and data textures stay lossless. `gltf-transform webp` on a meshopt file writes the geometry back uncompressed: use `tools/glb-splice-images.py` to put the new images into the packed file.
- **A rig that is never drawn** needs no pictures: `node tools/glb-tiny-images.mjs <in.glb> <out.glb>` replaces each with one pixel (`--magenta` makes them dark pink, to check on screen).

Export to a folder under `work/`, look at the result, and only then copy it to the files that ship. A script that writes straight to a public folder overwrites them the moment it runs: check `git status` after it.

## Measuring motion

```sh
blender -b --python tools/audit/rigaudit.py -- <file.glb> <out.json>
python3 tools/audit/auditdiff.py before.json after.json plantedPct,slideSpeed,popDeg,lockedFrames
blender -b --python tools/audit/popcheck.py -- <file.glb> Clip,Clip
bash tools/audit/board.sh <file.glb> <out.jpg> "ClipA,ClipB" 8
node tools/glb-quats.mjs <file.glb>
```

- `rigaudit` reports for each clip: how long the lower foot stays still, how fast a foot on the floor slides, the largest rotation of one joint in one frame, locked knees and elbows, and the seam of the loop. `auditdiff` compares two of its reports.
- `popcheck` says where one joint turns more than 40 degrees in one frame. It looks for bones named as Mixamo and Tripo name them (`RightHand`, `Hips`, `Spine2`).
- `board.sh` draws a strip of frames for each clip. It is written for Blender on Windows; elsewhere call `tools/audit/glbsheet.py` and `tools/audit/boardrows.py` as it does.
- `glb-quats` counts the rotation keys on the wrong hemisphere.
- To step through a character's clips in the Studio: workspace **Hoạt ảnh** (animation) → the character, the **Soi clip** (inspect clip) tab in the **Thuộc tính** (properties) panel.

Rules learned so far:

- Keep rotation channels on the same quaternion hemisphere. Compare the count of `glb-quats` before and after a conversion: it must not grow.
- A foot lock is an offset that ramps up and then ramps down. Dropping the lock in one frame looks like a jerk.
- Scale clip starts, stops and turns by time, not by distance, or the feet slide.
- When you only change the pose, keep the length, hit timing, cancel windows and power of the move unchanged. A clip that was made longer and can be cancelled later hits harder, so that damage per second stays the same.
- Keep the before and after measurements in the header of the script that made the change.

## Sound

`packages/audio` holds what every project can use. The sounds, the recordings and the mixer belong to a project, which hands them to the Studio as a `SoundLibrary` (`packages/project-api/audio.ts`). A project without one has no workspace SFX library. The method, from a recording to its row in the project's list, is on the docs site under [Foley and sound effects](https://studio3d.alandev.io.vn/docs/pipeline/audio-foley).

| File | What it gives |
|---|---|
| `packages/audio/dsp.ts` | Generators and filters, envelopes, banks of decaying resonators for metal and stone (`modal`), `render` for one take in stereo at 48 kHz, `loudest` for the loudest 100 ms, `reverbIR` for one shared convolver |
| `packages/audio/foley.ts` | `contact`, a hit on a body, stone, ice or steel with its contact pulse and damping; `bladeAir`, a swing; `footstep`: step, slide or landing |
| `apps/studio/sfx/` | The Studio's panel: it lists, plays, stops and measures, and knows no project's sounds by name |

- **Layers.** Attack, body, tail, sub. The two channels differ, but the mono fold-down stays clean.
- **Level.** Balance sounds by their loudest 100 ms, not by their peak. A project's own level of a sound (the `cue-levels` part of its working document) multiplies in on every way it is played.
- **Timing.** Mix recordings and computed layers into one buffer before playback: a swing by its loudest point, a hit by its start.
- **Reverb.** One convolver for every effect. A sound sets how much it sends.
- **Checks.** Agents check by measurement; the user decides by ear. The Studio is silent during checks: see [AGENTS.md](../../AGENTS.md).

Voices are made on this computer and kept as WAV files. The [AivisSpeech bridge](../../pipelines/voice/aivis/README.md) lets an agent call the engine on the machine (port 10101) through three tools: `engine_status`, `list_voices`, `render_take`. Takes go to `work/voice/`, are not played on the speakers, and never overwrite older takes.

## Keeping `work/` small

`work/` is a workspace outside Git, and every worktree links to the same folder. Some of it cannot be made again: a pipeline that keeps its inputs there says so in its documents. Ask the user before you delete anything that a script did not list.

- **A finished milestone.** `node tools/work-prune.mjs <folder>` lists what would go: EXR, caches, raw `.rgb` video and frame sequences. `.blend`, GLB, ZIP, films and review sheets stay. `--apply` deletes it permanently.
- **Old builds by name.** `node tools/work-prune.mjs --builds <folder>...` lists whole builds, and `--apply` deletes them. It refuses anything outside `work/`, anything that is not a build and anything that contains a link, and it skips folders changed in the last 24 hours unless `--force` is given.
- **The gate removes its build.** `tools/test/suite.sh` deletes the build once every step has passed and keeps the reports. `--keep` leaves it.
