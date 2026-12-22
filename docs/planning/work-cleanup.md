# Cleaning up Studio Demo's files in `work/` · plan

**Status: waiting for the user's approval, nothing has been deleted.** Measured on 2026-12-22 on the main checkout, with `origin/main` at `ec044a2` (after PR #11).

`work/` is outside Git and every worktree links to the same folder. It holds 56.2 GB in 76,837 files, almost all of it for [Studio Demo](../../projects/studio-demo/README.md): test builds of the demo, HIYUKI's moves, effects, sound, and what is left of characters the demo no longer has. Steps 1 and 2 free about half of it and remove only what a command can make again.

| Step | What goes | Frees | Can it be made again? | Needs |
|---|---|---:|---|---|
| 1 | Old builds of the demo | 17.8 GB | Yes, from Git | One approval |
| 2 | Captured frames, caches and raw video | 10.7 GB | Yes, by running the pipeline again | One approval |
| 3 | Superseded revisions and duplicates | up to 2.4 GB | Not all of it | A choice per row |
| 4 | Rin, removed from the demo | 13.3 GB | No | The user lifts the earlier "Giữ lại" (keep) decision |
| 5 | Loose logs, screenshots and probes | 0.2 GB | No, but nothing reads them | One approval |
| 6 | One home per pipeline, builds that clean up after themselves | – | – | A PR for each change |

After steps 1 and 2 `work/` is about 28 GB; after steps 1–5 about 12 GB. Drive D: has 514 GB free, so there is no hurry: a step that is not approved can wait.

## How the lists were made

Every entry was matched against the code and docs of `origin/main`, the two local branches that are not merged, and the scripts and notes inside `work/` itself. Every model of 5 MB or more in the builds was compared by SHA-256 with the copies outside `work/`. The search finds written paths; it cannot see a path a script puts together while running, or a page someone opens by hand. That is why each step lists its files again right before deleting.

## Step 1 · Old builds of the demo (17.8 GB)

Each gate builds the demo into its own folder and nothing removes it. The same few models are copied into almost every one: the Qingxiao sword 158 times, HIYUKI 128 times, Tuyết Ly 93 times, Rin 90 times. All models of 5 MB or more in this step also exist outside `work/`. No file on main reads any of these builds.

**141 top-level builds, 16.2 GB:**

- Numbered rounds: 7, 9, 9final, 9fix, 9map, 10, 10fix, 11, 12, 12fix, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22
- Rounds a–g: a2, a3, a4, a5, b1, b1-base, b2, b2-base, b3, b3-base, batch1, batch1-fix, batch3, f1, f2, f3-int, f3m, g6, g8, g8-base, g8-c1, g8-c2, g8-c3, g8-c4, g8-c5, g8-c6, g8-c7, g8-m, g9b, g9c, g9c-dbg, g9d
- Rounds l–w: l5, l6, l6-main, l7, l9, l9-base, layout20, main8, n1, n2, n3, p6-storage, p6-verify, pre8, r0, s0, sync1, v3probe, v4, v4-base, v5, v5-base, v6, v8, v9, w1, w2, w3, w4, w5, w5-base, w6, w7
- Studio v2: studio-acceptance, studio-base, studio-c2, studio-final, studio-final2, studio-g3, studio-g4, studio-g5, studio-g7-prep, studio-g9a, studio-gate, studio-l2-before, studio-l2c, studio-l2m, studio-l3a, studio-l3a-base, studio-l3b-base, studio-lab-old, studio-pp6, studio-v0, studio-v2-a1, studio-v2-a1-base, studio-v2-g6, studio-v2-l1, studio-v2-l3b, studio-v2-l3m, studio-v6
- Effects: vfx-v1, vfx-v2, vfx-v3
- Character workshop and docs: avatar-a0, avatar-a1, avatar-a2, avatar-a3, avatar-a3-base, avatar-a4, avatar-a5, avatar-a6, avatar-a7, avatar-a8, avatar-a9, docs-en, docs-en2, docs-en3, docs-refresh, testing-speed, vrm-3bugs
- Merges and other sessions: audit-rooms, build-hiyuki, codex-hoiyen-1797842755325, codex-merge-main-build, hiyuki-animation-pr, hiyuki-gait-build, integrate-four, yen-main, yen-pr

**15 builds inside pipeline folders, 1.6 GB.** Only the build goes; the folder around it stays:

| Folder | Builds |
|---|---|
| audio-plan | qa-1, qa-2 |
| hiyuki-katana | performance/dist-before-20261220-024706 |
| hiyuki-tuyet-mai | build, build-r0, studio-build |
| hiyuki-twin | studio-build, refine/studio-build, main-2272fd1/dist |
| hybrid | qa |
| ta-hoi-yen | build, arena-build |
| vfx-ref | hiyuki/studio-r1-build |
| xuyen-vu | build, fit-build |

The builds also hold test reports, screenshots and, in some of them, golden frames. They describe rounds that are already merged, and go with the build. The gate logs in `work/logs` stay.

**Not in this step:** f3-base, because [verification](../operations/verification.md) names it as the golden-image baseline. Remove it once a baseline of the current main is recorded there. Also independent, independent-check, independent-final, independent-latest and independent-main, which PR #11's session wrote on 2026-12-22; ask that session first.

`tools/work-prune.mjs` only slims folders down. Before this step it needs a mode that takes whole builds. That mode accepts exact names only, and refuses a folder that has no `index.html` and assets folder, contains a link, or changed in the last 24 hours.

## Step 2 · Frames, caches and raw video (10.7 GB)

`tools/work-prune.mjs` already does most of this (9.9 GB, 27,533 files). It takes image sequences (folders of 40 images or more), EXR, NumPy caches and Blender's `.blend1` backups. Films, GLB, `.blend`, scripts, data and any file whose name says final or approved stay. The rest, 0.9 GB, is uncompressed video (`.rgb`, `.raw`) in vfx-ref and twin-casts, which the tool does not take yet.

| Folder | Frees |
|---|---:|
| hiyuki-katana | 5.3 GB |
| hiyuki-allure | 3.0 GB |
| vfx-ref | 0.5 GB, and 0.9 GB of raw video |
| g6-capture-e | 0.4 GB |
| hiyuki-gait-motion, hiyuki-gait-lab, hiyuki-gait-preview | 0.3 GB |
| Nine others, 6 to 61 MB each | 0.3 GB |

List first, after step 1, so the builds are not counted twice:

```sh
node tools/work-prune.mjs work/hiyuki-katana work/hiyuki-allure work/vfx-ref work/g6-capture-e work/hiyuki-gait-motion work/hiyuki-gait-lab work/hiyuki-gait-preview work/hiyuki-lightning work/ta-hoi-yen work/hiyuki-combat-ref-v1 work/mocap work/hiyuki-water work/hiyuki-deepdive-v1 work/hiyuki-combat-ref-v2 work/hiyuki-research work/hiyuki-tuyet-mai --list prune-list.txt
```

Two things to know before approving:

- The still sequences of the approved HIYUKI performances go too. Their films and JSON stay. The [iai guide](../../projects/studio-demo/pipelines/hiyuki-iai/README.md) has the commands that render them again.
- vfx-ref/hiyuki/student10 loses its 682 MB of raw frames. `projects/studio-demo/pipelines/hiyuki-student10/measure.py` writes them again from the reference film, and must run before `publish.py`.

## Step 3 · Superseded revisions and duplicates (up to 2.4 GB)

Pick row by row.

| Item | Size | Why it can go | Suggestion |
|---|---:|---|---|
| echo13/Eclipse-VFX-SFX.zip | 870 MB | All 21 files in it are also in echo13/Kit (checked by CRC). `tools/studio/import-skills.mjs` reads Kit | Delete the ZIP |
| hiyuki-water/r1 | 832 MB | The pipeline reads r2 | Delete |
| hiyuki-lightning/r2, plan-r1, lt01 | 215 MB | The pipeline reads r3. The final folder stays | Delete |
| hiyuki-katana: prev1 to prev13 and four old `.blend` files (Crimson Oathblade, edge up, skill v1 and v2) | 202 MB | Older fits, kept for reference only | Delete |
| hiyuki-twin/main-2272fd1 | 160 MB | A copy of commit `2272fd1`, which is in Git | Delete after comparing it with the commit |
| hiyuki-combat-ref-v1, hiyuki-combat-ref-v2 | 109 MB after step 2 | Nothing on main reads them | Keep v2, delete v1 |

echo13/Alpha (832 MB) has the same six file names as Kit/Effects but different contents, and no script on main reads it. It stays until someone confirms it can be made again.

## Step 4 · Rin (13.3 GB)

Rin is removed for good, but her folders are protected twice: the [status](../overview/current-state.md) records the "Giữ lại" decision, and [assets](../production/assets.md) lists nine folders not to delete. The open question there was whether a pipeline still reads them. On main at `ec044a2` **no code does**; only that list names them.

| Folders | Size |
|---|---:|
| On the protected list: rin04-m04, rin04-m05, rin04-m08, rin04-m08a1, rin03-eclipse08G, rin-chain, rin-pure, rin-pose, rin-niji-material05 | 4.7 GB |
| Not on it: rin-kit04, rin04-eclipse-a03, rin04-m09, rin-express, rin04-weapon-rig04, rin-xiao-loop | 8.6 GB |

Three choices:

1. **Move all of it to `D:\claude-archive\rin-removed`** (suggested), as was done for Xiao, Tuyết Ly and Suhsin. It leaves `work/` but frees no space, because the archive is on the same drive.
2. **Slim it down in place** with `tools/work-prune.mjs`: about 3 GB, and the models and `.blend` files stay.
3. **Delete it.** This cannot be undone: tag `rin-before-removal` restores the code, not these sources.

The same decision covers the five GLB files at the top of `work/` that her old rig script used (blade-clean, blade-raw, dummy-raw, hero-clean, hero-raw; 8 MB).

rin-kit04 contains six links to other folders. Take the links out before moving or deleting it.

## Step 5 · Loose files and probes (0.2 GB)

- The logs, screenshots and one-off scripts at the top of `work/`, about 35 files.
- Leftovers of finished rounds: audit-rooms-scratch, b1-shots-after, b1-shots-before, batch2, batch4, g8-check, g9c-probe, golden-qa, l9-probe, n1-before, n2-look, stagekit-vrm, stagekit-vrm-animation, stagekit-vrm-sfx, studio-c2-shots, studio-d1, studio-l2-shots, studio-l2m-logs, studio-lab-probe, studio-pp5c, studio-pp7, studio-pp7-shots, studio-ui, vfx-workflow, vrm-c3, vrm-c4, w3-scratch, w5-aside, w6-shots.

## Kept

| Entries | Why |
|---|---|
| `work/hiyuki-katana`, `work/hiyuki-allure`, `work/hiyuki-twin`, `work/hiyuki-water`, `work/hiyuki-lightning`, `work/hiyuki-combat`, `work/hiyuki-tuyet-mai`, `work/hiyuki-katana-study`, `work/hiyuki-slash-study` | Inputs and outputs of the demo's HIYUKI pipelines; steps 1–3 only take parts of them. `tools/test/docs.mjs` also uses hiyuki-katana to tell whether pipeline data is present |
| `work/vfx-ref`, `work/twin-casts`, `work/vfx-loop`, vfx-frozen | Effect dossiers and pipelines; `tests/vfx-rooms-frozen.mjs` uses vfx-frozen |
| `work/audio-plan`, `work/audio-preview`, `work/hybrid`, `work/sfx-pilot`, `work/voice` | The demo's sound and voice. The user has not yet chosen on two sfx-pilot pages |
| `work/ta-hoi-yen`, xuyen-vu | Tạ Hồi Yến and her sword, except their builds |
| `work/weapons`, `work/kit`, sanctuary.glb, vistas | Protected or read by scripts |
| hiyuki-research, hiyuki-contact-*, hiyuki-gait-*, hiyuki-inertia-*, hiyuki-secondary-* | Evidence for the [animation research](animation-research.md), except the frames of step 2 |
| hiyuki-reel, hiyuki-deepdive-v1, umbra, emberfall, prism-study, anna-vfx-plan, Vesper-VFX-Studio.html | Finished films and studies; nobody has said they can go |
| `work/studio-demo`, `work/studio`, `work/logs`, cleanup, mocap, nabe-gravity, shader-study, x-research, `work/x1-webgpu`, vrm-c9 | In use, or not the demo's |

## Step 6 · Keep it from filling up again

1. **The gate cleans up after itself.** When every step passes, `tools/test/suite.sh` deletes the build and keeps the reports, the golden frames and the logs. A flag keeps the build when it is needed as a baseline.
2. **One home for the demo.** PR #11 already writes the demo's asset report to `work/studio-demo` and other projects' effect dossiers to a folder named after the project. Move the demo's pipelines there one at a time, a PR each, changing the scripts and the docs together. This finishes the "Organize `work/`" row of the [roadmap](../roadmap.md).

## Rules for every step

1. Delete only after the user approves that step, and only the names on its list. Follow "Before cleaning up a group of files" in [data and ownership](../operations/data.md).
2. Run it when no gate, build or other session is using `work/`. All worktrees share the folder.
3. Right before deleting, scan again: size, newest change, links and new references. Skip and report anything that changed.
4. Never follow a link. Take links out first.
5. Correct any doc that names a removed folder in the same PR.
6. Afterwards run `node tools/test/docs.mjs`, `node tools/test/layout.mjs` and `node tools/test/deadcode.mjs`, make one build, and record the space measured on the drive here.
