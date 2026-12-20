# Testing

Tests open a finished build in headless Chrome, muted. They never need `dist/`: build aside and point them at it.

## The full gate

```sh
bash tools/test/locked.sh bash tools/test/suite.sh <name> [build|nobuild]
```

It checks the documents, type-checks, builds into `work/<name>`, runs every test below and then the Studio's interface baseline. It takes over ten minutes. The log is `work/logs/<name>.log`. It exits 1 and lists the parts if anything failed.

`npm test` runs only what needs no build: the type-check, the document check and `tests/combat-assets.mjs`.

`locked.sh` holds `work/.perf-lock`, so two sessions do not measure at the same time. Only the owner removes the lock.

## One test

`DIST` is the build to test (default `dist`):

```sh
npx vite build --outDir work/dist-mine --emptyOutDir
node tests/golden-eclipse.mjs
```

| Test | Covers |
|---|---|
| `tests/combat-assets.mjs` | Clip and event names, travel, hit windows, quaternion sides, effect meshes (no build needed) |
| `tests/no-game.mjs` | No game left (Studio v2 G6), port 14213, build folder required: `/` and `/studio` show the Studio; the old switches kit=classic, studio, intro, story=1 and story=0 open the same Studio and play no cutscene for 3 s; no `#controls`, `#rematch`, `details#inspector`, title heading or key footer; no request under `/assets/bgm/`; `#mute` in the top bar outside the HUD, muted, still shown while a cutscene item fades the HUD, and a click flips the saved mute; `?qa` loads no Studio code and keeps the old panel |
| `tests/team.mjs` | Qingxiao, swapping, music and sound loading. Reads the raw export `tools/blender/out/qingxiao-anim.glb` (written by `tools/blender/qingxiao.py`, not in git; a copy is in `assets/raw/shipped/`) |
| `tests/golden-eclipse.mjs` | Rin04 clips in the Studio (`/studio`), grip and gameplay actions on the `?qa` page, asset requests (the name is older than Rin04) |
| `tests/cinema.mjs` | The four boss sequences as Studio items (`s:intro`, `s:phase2`, `s:clash`, `s:victory`): played to the last frame, skipped, sought, left; and the fight opening none of them. Takes the build folder as its argument or `DIST` |
| `tests/studio.mjs` | The studio, about 5 minutes |
| `tests/studio-lab.mjs` | The studio's Lab drawer: cost per move, rig inspector, motion lab, cancel and hit-stop ticks, shader lab, replay check, the "Phòng tập" button (in and out), every entry starting clean, before/after baselines, the reference video held on the clip's frame and the measurements on the frame (ruler in character heights, coverage and lifetime against that video; fixture `tests/fixtures/studio-ref.webm`); about 10 minutes. Numbers in `<build>/studio-lab.json` |
| `tests/practice.mjs` | The Phòng tập (Studio v2 G5): outside captured control the fight keys change nothing (1 2 3 switch the arenas and come back, A1), M and C work and R replays the chosen clip or VFX row (L1); inside it R is the ultimate; entering with a slow, looped row leaves the fighter still and one click attacks; Esc after 5 s of fighting gives back the clip (1 frame) and `__studio.tip()` (0.06 m); against the Tacet chip Rin dodges the red flash perfectly, counters and parries the gold rings (from the old smoke test, G6); 0 model bytes and 0 programs on enter; the chunk under 8 KB and loaded only then; `?practice`. Takes the build folder as its argument or `DIST`; writes `<build>/practice.json` |
| `tests/vfx-job.mjs` | The VFX job endpoint (`tools/vite-studio-vfx.ts`, Studio v2 V6) on a preview server, port 14243, no browser: unknown tools, characters, moves and flags, `--out` outside `work/vfx-ref/`, a second job while one runs, `capture` under a held `work/.perf-lock` (409 within 1 s, nothing started), `measure` taking and giving back a lock of its own, `audit` and `compare --dry-run` run to the end with their log |
| `tests/vfx-library.mjs` | The card grid of the "Thư viện VFX" workspace (Studio v2 V4), port 14247, build folder required: the sha256 of every effect in `vendor/thumbs/thumbs.json` equals `vendor/00gamedevs/manifest.json`; opening the workspace builds 98 cards and asks for exactly one image (the atlas, 1.5 MB or less) and no effect file, with the stage still in view; "impact-frame" leaves 2 cards, the group `screen` 2, an accentless search finds Hỏa thần kiếm; picking `fireball` asks for its one file and the inspector shows the licence, page, sha256 prefix and both three versions, with no kit or dossier button; no "Đặt vào cảnh" for an effect outside `tools/studio/vfx-scene-ok.json`; `fireball` placed at Qingxiao's sword tip in `Stringblade_2` stays within 5 cm of `__studio.tip()` at three moments, its second loop links 0 programs and the scene keeps its visible lights; the frame-contract sample adds 2 draw calls at frame 44 and a live move reports the whole frame |
| `tools/studio/warm-audit.mjs` | The Phòng tập on a build: each of Qingxiao's 7 moves played once from rest on `/?practice&teamQA&item=qing`, then Rin's 9 moves on `/?practice&teamQA`, links no shader program (fails on any that does, with the shader's name) |
| `tests/studio-ui.mjs` | The Studio's interface as numbers (Studio v2 L0): region boxes at four window sizes, accessibility counts, DOM mutations and layouts per second while three moves play. Writes `<build>/studio-ui.json`. Part `keys` (L1): the `__studio` version 1 members against `tests/contracts/studio-api-v1.json`, every shown button naming a command (`data-cmd`), M and C from three focus places, one Tab round, Space on a focused button, `#reduceFlash`; writes `<build>/studio-ui-keys.json`. Part `tokens` (L2): the theme checks of `tests/lib/studio-ui-tokens.mjs`. Part `shell` (L4, `tests/lib/studio-ui-shell.mjs`): the docked shell at 1024x768, 1366x768, 1920x1080 and 2560x1080 (regions overlap by 0 px² and cover the window, sizes match the default table within 1 px, viewport 560x360 or more, no page scroll, no rail label cut, `__studio.safe` is the viewport less 12 px), two windows too small for every panel, the five workspaces (same `.st-item`, `.st-clip`, `.st-fx` counts, one Tab stop per tablist, `#mute` shown and working, also while the Phòng tập has the controls), the splitters (8 px a key, stops at the smallest and largest size, layout kept over a reload), F6, Ctrl+\\, Alt+1..5 and Esc, a note's picture cut to the viewport, the fight's HUD inside it, requests (none to the effect library or vendor files on `/` through four workspaces; none of those and no `studio-*` chunk on `?qa`; the counter is `requests()` in `tests/lib/studio-page.mjs`), and p95 frame time of every move of Rin and Qingxiao with every panel open against all hidden, A/B/A/B (recorded, not a gate); writes `<build>/studio-ui-shell.json`. Part `dock` (L5, `tests/lib/studio-ui-dock.mjs`): at 1366x768 with the dock at 200 px, Hiệu năng shows all 7 columns and Chuyển động all 5 with nothing to scroll sideways; the Hiệu năng panel scrolled 300 px keeps its header row on the top of the dock's content area; a click or Enter on a header sorts and sets `aria-sort`; every flagged row has an icon and a reason (one slow frame is forced); in Dòng thời gian with Rin's A1 the six lanes carry their names, the marks' table has as many rows as the scrub bar has ticks, Ctrl+→ visits every mark in order, a hit mark goes to frame 14, `.st-tl-hit` on the page stays 2; with the dock at 260 px each Compare picture is 160x90 or more, the row scrolls inside the dock, the page does not scroll and a picture opens large; writes `<build>/studio-ui-dock.json` |
| `tests/studio-kit.mjs` | The component kit (Studio v2 L3a, `src/studio/ui/`) on `/studio`, port 14244 (a base build, second argument, on 14245): the kit page is not requested before `__studio.ui.kit()`; with a base build the JS loaded first grows by at most 6 KB gzip; a keyboard check per component (button, field, select, slider, switch, checkbox, toggle group, tabs, tooltip, dialog, alert, sheet, menu, context menu, command, resizable, task bar with Dừng, one store write per frame); the L1 keymap leaves Space, the arrows and Esc inside `.ui-portal` to the component (L3b); axe-core finds no serious or critical problem. Writes `<build>/studio-kit.json` and `<build>/kit.png` |
| `tests/studio-workshops.mjs` | The test arenas and the four workshops (Studio v2 section 7), port 14271, build folder required. Part `arena` (A1): the lights by type and `renderer.info.programs` stay the same through the keys 1 2 3 1, the three weapons on the stand, the dark ground and the arena buttons; the fill light fades to each arena's level; 1 2 3 do nothing while typing or in the Phòng tập; the old names `studio` and `arena`; a cutscene in the old arena and back; draw calls of the empty grid (4 or fewer) and ink-wash stage (8 or fewer). `BASE=<build>` also compares `w:eclipse` on the stand with an older build (`changed` 0.02 or less). Part `qa` (A5, `tests/lib/studio-workshops-qa.mjs`): Rin's A1 on the dummy in fixed steps is shorter with hit-stop off by the sum of its stops in `src/studio/ticks.ts`, within one step; with shake 0 the camera's eye moves less than 1e-4 m in the half second after the first hit; the Perf HUD makes at most 40 mutation records and no childList record in 10 s of a looping move, and shows the draw calls and triangles of the frame it names; the same item chosen twice gives the same estimated `gpuBytes` (rin, qing, rin logged); P writes one PNG of the drawing buffer's size, not one colour; 60 fixed steps write 60 files numbered 1 to 60; two pictures of the held frame sample have one sha256; a QA bundle read on a new page gives back the state, hit-stop and shake, a version 2 bundle changes nothing; `/__studio/qa` answers 403 to another Origin, a cross-site fetch and a POST without `X-Studio`. Files go to a temporary `STUDIO_QA_DIR`; `git status` is the same after. Part `skill` (A4, `tests/lib/studio-workshops-skill.mjs`): every name of the shockwave table in `src/studio/vfx/layers.ts` is found in the scene; Qingxiao's R playing, each of its layers switched off and on links 0 shader programs and leaves the lights as they were, and on a held frame hiding the blade and its rig changes the picture and showing them gives it back; the sword rig's `uProgress` held at 0.5 reads 0.5 on 120 frames of the move with 0 childList records in the inspector; one seed twice is the same (within the replay part's rule), seeds 1 and 2 on Rin's E differ, the seed goes into the link and back through `restore()`; under the speed curve `[[0,1],[0.4,0.25],[0.6,1],[1,1]]` a fixed-step run takes exactly the frames worked out before and two runs give the same picture; "Lưu tệp", a reload and "Mở tệp" give back layers, gain, seed, curve, blade and held uniforms within 1e-6, a version 2 file is refused with its reason and changes nothing, undo takes the file back. Part `inspect` (A3): every clip of Rin and Qingxiao has its own `fps` (table in the log); one frame forward is 1/60 s on Rin's A1 and 1/30 s on a 30 fps clip; Rin's Walk on the spot stepped frame by frame: the foot-lock markers' planted stretches and largest slide equal `__studio.motion.locks()` of the same samples; 0 childList records in the panels while Walk plays with every marker on; the frame box written at most once per frame while the scrub bar is dragged; `Idle_Graceful` of `src/xiao-performance.glb` attaches to Qingxiao, `Fox_Idle_Float` of `boss_fox.glb` is refused with its missing bones; after `detach()` the clip on the bar and `__studio.tip()` (within 0.001 m) are as before; undo detaches. Writes `<build>/studio-workshops.json` and `arena-1.png`, `arena-2.png`, `arena-3.png`, `inspect-attach.png` |
| `tools/test/docs.mjs` | Paths, links, switches and counts named in the documents |
| `tools/test/deadcode.mjs` | Every file in `src/` is reached from `src/boot.ts`, and every export is used |
| `tools/studio/manifest.mjs` | Every model's bytes, triangles, joints, blendshapes, clips and textures, against `tools/studio/budgets.json`; writes `work/studio/asset-manifest.json` (`npm run studio:assets`). `tools/studio/manifest-test.mjs` checks the tool itself |
| `tools/studio/load-budget.mjs` | Bytes on the wire by type (gzipped text) and the file list each page fetches until it is ready (the Studio at `/` alone and with `?item=rin`, `?item=qing`, `?item=suhsin`), cold cache, port 14215; against the `load` block of `tools/studio/budgets.json`: a new file, a forbidden one (Rin's on `?item=qing`) or bytes over the budget fail. Takes the build folder (required). `--write` puts today's numbers in the block; `--timed [runs]` (not in the gate) gives seconds to first paint and to ready, unthrottled and at 50 Mbps, median of 3, in `<build>/load-budget.json`. `--page <url>` measures one page. Byte mode writes `<build>/load-bytes.json` |

Not in the gate: `tests/stress.mjs` (area skills on top of each other), `tests/vistas.mjs` (pictures of the arena).

## Reading frame times

- Nothing else may run: no game in a visible browser pane, no second test, no build. On a busy machine the frame-time checks fail at random.
- Before calling something a regression, run the old and the new build in turn, several times.
- Screenshots slow the page down. Leave `SCREENSHOTS` and `SHOTS` unset when timing.

## Probes

| Command | Tells you |
|---|---|
| `node tools/test/loadtime.mjs work/<name> [runs] [mbps]` | Cold load over a throttled link, and megabytes fetched |
| `node tools/test/probe-load.mjs work/<name>` | Failed requests and console errors while loading |
| `node tools/test/probe-frame.mjs [devUrl]` | Programs linked mid-fight (should be 0), texture uploads per frame |
| `node tools/test/profile.mjs [devUrl]` | CPU time per frame by file and function |
| `node tools/studio/golden.mjs work/<name> [--compare work/<old>]` | Golden frames for the loops that must not change behaviour (G7, G8, G10): every Studio move in fixed steps and two seek points per cutscene, written to `work/<name>/golden/`; with `--compare`, the share of changed pixels per frame, exit 1 above 2 % (or above twice the frame's own noise when the old build was compared with itself first; see `docs/main-carve-inventory.md` section 9). Run inside `tools/test/locked.sh`; not in the gate |
| `node tools/studio/main-inventory.mjs --at <commit> [--statements]` | The sections of src/main.ts as it was at that commit (G8 deleted it; as G7 left it: `--at a1ef1d3`), what each read and wrote from the others, and where the plan moved it (`docs/main-carve-inventory.md`) |
| `node tools/probe.mjs`, `node tools/trace.mjs` | Frame times per action; a Chrome trace of one key press. Both read `dist/` |

## URL switches

`/` is the Studio and `/studio` the same page (Studio v2 G6).

| Switch | Effect |
|---|---|
| `?practice` | Opens straight into the Phòng tập, the fight holding the keyboard and mouse |
| `?item=qing` | Opens on that item (`rin`, `qing`, `suhsin`, `s:intro`, `w:eclipse`, ...); on Qingxiao's own items the page loads nothing of Rin's |
| `?boss=fox` | Start on the fox |
| `?rate=0.2` | The fight in slow motion |
| `?qa` | The test hook that steps the frames (`tools/rig-qa.mjs`, the VFX skill's capture script): the bare fight with free keys and the old panel, no Studio code |
| `?teamQA` | State on `canvas.dataset` and handles such as `window.__qingQA` (`fill("forte")`, `opponent("tacet")`, ...), on the Studio (with `?practice` for keys) or with `?qa` |

Old switches still open the Studio and do nothing else, so scripts that pass story=0 (the VFX skill's capture), story=1, intro, studio or kit=classic keep working. Rin is on stage on every page but one opened on Qingxiao's own items.
