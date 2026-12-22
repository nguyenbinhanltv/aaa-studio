# Studio Demo's files in `work/` · cleanup and what is left

`work/` is outside Git and every worktree links to the same folder. It is where [Studio Demo](../../projects/studio-demo/README.md)'s builds, HIYUKI's moves, effects and sound are made. On 2026-12-22 the user approved the cleanup below, and Rin's folders were deleted at the user's word. It went from **56.2 GB in 76,837 files to 12.1 GB in 13,445 files**; free space on drive D: went from 514 to 558 GB. Nothing deleted here can be taken back from `work/`.

## What was deleted on 2026-12-22

| What | Size | How to get it back |
|---|---:|---|
| 156 old builds of the demo: 141 at the top of `work/`, 15 inside pipeline folders | 17.8 GB | Build the commit again |
| 27,540 captured frames, Blender backups, caches and `.rgb` video | 10.7 GB | Run the pipeline again. The films and the data stay. For HIYUKI's performances see the [iai guide](../../projects/studio-demo/pipelines/hiyuki-iai/README.md) |
| Superseded revisions: hiyuki-water r1; hiyuki-lightning r2, plan-r1 and lt01; hiyuki-katana prev1 to prev13 and four old `.blend` files; hiyuki-combat-ref-v1; a source copy in hiyuki-twin that matched commit `2272fd1`; the echo13 ZIP, whose files are all in echo13/Kit | 2.2 GB | Only the source copy (Git) and the ZIP (Kit) |
| Rin: 15 folders, and five models her old rig script used | 13.3 GB | No. Tag `rin-before-removal` has the code only |
| 35 loose logs, screenshots and scripts, and 29 leftovers of finished rounds | 0.1 GB | No |

The raw frames of vfx-ref/hiyuki/student10 went too: run `projects/studio-demo/pipelines/hiyuki-student10/measure.py` before `publish.py`.

## So it does not fill up again

- **The gate removes its build.** `tools/test/suite.sh` deletes the build once every step has passed and keeps the reports. `--keep` leaves it. See [testing](../development/testing.md).
- **Old builds by name.** `node tools/work-prune.mjs --builds <folder>...` lists whole builds, and `--apply` deletes them. It refuses anything outside `work/`, anything that is not a build and anything that contains a link. It skips folders changed in the last 24 hours unless `--force` is given.

## Still open

| Item | Size | Needed |
|---|---:|---|
| f3-base | 118 MB | Record a golden baseline of the current main in [verification](../operations/verification.md), then delete it |
| independent, independent-check, independent-final, independent-latest, independent-main | 257 MB | The session of PR #11 says it is done with them |
| echo13/Alpha | 832 MB | Someone confirms it can be made again. Its six films have the names of those in echo13/Kit but different contents, and no script reads it |
| One home for the demo | – | PR #11 already writes the demo's asset report to `work/studio-demo`. Move the demo's pipelines there one at a time, a PR each, changing the scripts and the docs together |

## Kept

| Entries | Why |
|---|---|
| `work/hiyuki-katana`, `work/hiyuki-allure`, `work/hiyuki-twin`, `work/hiyuki-water`, `work/hiyuki-lightning`, `work/hiyuki-combat`, `work/hiyuki-tuyet-mai`, `work/hiyuki-katana-study`, `work/hiyuki-slash-study`, hiyuki-combat-ref-v2 | Inputs and outputs of the demo's HIYUKI pipelines. `tools/test/docs.mjs` also uses hiyuki-katana to tell whether pipeline data is present |
| `work/vfx-ref`, `work/twin-casts`, `work/vfx-loop`, echo13/Kit, vfx-frozen | Effect dossiers and pipelines; `tests/vfx-rooms-frozen.mjs` uses vfx-frozen |
| `work/audio-plan`, `work/audio-preview`, `work/hybrid`, `work/sfx-pilot`, `work/voice` | The demo's sound and voice. The user has not yet chosen on two sfx-pilot pages |
| `work/ta-hoi-yen`, xuyen-vu | Tạ Hồi Yến and her sword |
| `work/weapons`, `work/kit`, sanctuary.glb, vistas | Inputs listed in [assets](../production/assets.md), or read by scripts |
| hiyuki-research, hiyuki-contact-*, hiyuki-gait-*, hiyuki-inertia-*, hiyuki-secondary-* | Evidence for the [animation research](animation-research.md) |
| hiyuki-reel, hiyuki-deepdive-v1, umbra, emberfall, prism-study, anna-vfx-plan, Vesper-VFX-Studio.html | Finished films and studies; nobody has said they can go |
| `work/studio-demo`, `work/studio`, `work/logs`, cleanup, mocap, nabe-gravity, shader-study, x-research, `work/x1-webgpu`, vrm-c9 | In use, or not the demo's |

## Rules for the next cleanup

1. The user approves an exact list. Follow "Before cleaning up a group of files" in [data and ownership](../operations/data.md).
2. Check that no gate, build or other session is using `work/`: all worktrees share it.
3. List again right before deleting and read the list, file types included. This time it showed that `.raw` files in hiyuki-tuyet-mai are sound samples, not video frames, so the tool does not take `.raw`.
4. Take links out first; never delete through one.
5. Correct any doc that names a removed folder in the same PR.
