# Studio loop log

One entry per loop of [STUDIO_PLAN.md](STUDIO_PLAN.md): goal, what changed, how it was verified, the numbers, and what is left. Newest last.

## Loop 0: audit and plan (2026-12-18)

- **Goal:** audit the repository and write the Studio plan.
- **Changed:** `STUDIO_PLAN.md`, this log.
- **Verified:** paths and counts in the plan come from the tree at `4832ff7` (line counts, GLB contents read by loop 1's tool, `grep` of hooks and handles).
- **Found:** another session is active in the tree (commits every few minutes on Xiao's files; an untracked `tests/fixtures/ref-sync.webm` written at 23:24; Codex running). Plan items that touch those files are deferred (plan §3, "Deferred on purpose").
- **Status:** passed.

## Loop 1: asset manifest and budgets

- **Goal:** one command that says what every model holds and whether it is inside its budget.
- **Changed:** `tools/studio/manifest.mjs` (no dependency: reads the glTF JSON chunk and PNG, JPEG, WebP and KTX2 headers), `tools/studio/budgets.json`, `tools/studio/manifest-test.mjs`, `npm run studio:assets`, two lines in `tools/test/suite.sh`, a row in `docs/testing.md`.
- **Verified:** `node tools/studio/manifest-test.mjs` builds a one-triangle GLB with a 3-joint skin, 2 blendshapes, a 2 s clip and a PNG, and checks every field and every kind of broken budget, then that the tool exits 1 on a broken budget and 0 on the project's own.
- **Numbers:** 11 models, 0 over budget, 0.25 s. Rin04: 32.6 MB, 151,728 triangles, 183 joints, 45 clips, 36 blendshapes. Xiao (Frostblade): 31.3 MB, 336,540 triangles, 160 joints, 46 clips, 25 blendshapes, textures up to 4096 px. The old Xiao rig is still 2.0 MB with 47 clips.
- **Debt:** the manifest is written to `work/` (not in git), so it holds no history; versions are the sha256 per file. Budgets for the two big models allow 4096 px textures only on Xiao.
- **Status:** passed.

## Loop 2: cost per move (VFX Studio)

- **Goal:** see what a move costs while it plays: frame time, draw calls, triangles, and whether anything compiles.
- **Changed:** `src/studio/perf.ts` (taps `scene.onAfterRender`, so `src/main.ts` is untouched), `src/studio/lab.css`, a "Hiệu năng" drawer with "▶ Đo tất cả" (plays every entry of the item in turn), "Xóa" and "Tải JSON"; `runFx` in `src/studio/studio.ts` now returns the move's record; `window.__studio.perf`. New test `tests/studio-lab.mjs` (port 14207).
- **Verified:** `npx tsc --noEmit`, `tools/test/deadcode.mjs`, `tools/test/docs.mjs`; `node tests/studio-lab.mjs work/studio-lab perf` on a build of the tree: every Rin and Xiao entry measured twice, each record has frames and draw calls, 0 programs linked on the second pass, the drawer shows 7 live numbers and the table. 114 s.
- **Numbers (headless, second pass):** frame p95 8.8–10.5 ms on every move. Draw calls 41–151, highest on the two Concerto entrances. Rin's dodge draws 1.02 M triangles (140 calls): its after-images redraw the 150 k-triangle body.
- **Found:**
  - On the first pass, moves link shader programs mid-move: Rin's dodge 13, chain 8, Echo Slam 2, entrance 2, Huyết nhật 1; Xiao's entrance 5, chain, E and Ephemeral 1 each. Xiao is in the game, so hers may be game hitches, unless the studio's own stage changes the light set. To check with `tools/test/probe-frame.mjs` in the game.
  - On the warm pass Xiao still has single frames of 34.8 ms (Ephemeral chain), 38.2 ms (entrance) and 33.9 ms (R). Rin has none over 10.8 ms.
- **Debt:** frame time is the interval between scene renders, so it includes everything in the frame; the per-move window ends on "nothing queued and no clip", which a looping effect after the clip would outlive.
- **Status:** passed.

## Loop 3: rig inspector (Character Workbench)

- **Goal:** look inside the subject's rig: skins, joints, blendshapes, sockets, and where each bone's weight lands.
- **Changed:** `src/studio/rig.ts`: skeleton overlay, sockets (hand, grip, weapon and socket bones, fingers left out), a bone weight heat map and a "dominant bone" segment view drawn by a second `SkinnedMesh` on the same skeleton (the game's materials are never swapped), and blendshape sliders whose values are held in `scene.onBeforeRender`, after the game has posed the frame. The tab bar was full, so the new tools share one "Lab" drawer with a row of sections (Hiệu năng, Rig). `choose()` resets the inspector. `window.__studio.rig`.
- **Verified:** type-check, dead code, docs; `node tests/studio-lab.mjs work/studio-lab` (perf and rig, 120 s): Rin's skeletons 183 and 84 joints and Xiao's 160, each equal to a skin in the asset manifest; Suhsin 115; all three overlays on, then off with 0 objects left; a blendshape held at 0.77 reads 0.77 after the game's frame. Screenshots in `work/studio-lab/shots/` (`rig-*.jpg`).
- **Found:** the first run listed Xiao's old 114-joint rig as visible: it is hidden with `layers.disableAll()` (`src/frostblade.ts`), not `.visible`. The inspector now skips meshes on no layer.
- **Numbers:** Rin: 35 skinned meshes, 36 blendshapes over 11 meshes, 6 sockets. Xiao: 78 skinned meshes, 25 blendshapes on `LFace`, 4 sockets.
- **Debt:** the heat map ignores custom vertex shaders (cloth or wind displacement in a body material), so a few panels of Rin's cloak show through. A held blendshape is let go when the item changes.
- **Status:** passed.

## Loop 4: motion lab (Animation Lab)

- **Goal:** measure foot-skate and root travel per clip, in batch, with a graph and a trail in the scene.
- **Changed:** `src/studio/motion.ts`, a "Chuyển động" section in the Lab drawer ("● Đo clip này", "▶ Quét tất cả", "Vết" for the root path and planted frames, "Xóa"), a foot-height graph (plant band, slides over 0.3 m/s marked), `timeline.still` getter in `src/studio/timeline.ts`, `rig.bones()`. `window.__studio.motion`.
- **Rule:** a foot is planted when its lower point (ankle or toe) is within 2.5 cm of its lowest in the clip, moves vertically under 0.3 m/s (the game's own foot-lock rule, `src/rin04/player.ts`) and is within 20 cm of the fighter's ground point. "Slide" is planted travel as drawn; "skate" takes out the speed both planted feet share (the median planted velocity, column "mang"), which is the travel a clip drawn in place leaves out. The first 0.2 s (the blend from the stance before) is left out of clips longer than 0.6 s; the scan returns to the idle stance before each clip.
- **Verified:** type-check, dead code; `node tests/studio-lab.mjs work/studio-lab motion` (161 s): feet found by name on both rigs; Rin 45 of 45 clips and Xiao 47 measured; idle slide and skate under 2 cm (Rin 0.6, Xiao 1.4); the run's speed shows, carried by its feet when drawn in place (Rin 3.0 m/s, Xiao 4.7 m/s) or by the root when the game moves her; the trail draws. Screenshots `work/studio-lab/shots/motion-*.jpg`.
- **Found:**
  - In a fresh Studio, Rin does not move when a clip is played from the list, even with "Tại chỗ" off (`Dash`, `Run`, `A1`, `DodgeBack` all stayed at the same point): her travel in `src/main.ts` (~line 1063) follows the fight's state, and forward travel is clamped to the distance to the target. After other moves have run, `Run` did travel (1.35 m in 0.45 s, seen in the final run of this test). `docs/studio.md` now says so. Left as is: the fix is in the fight loop other sessions are editing; the lab's "skate" works either way.
  - Highest skate (cm, left/right): Rin `RS` 16.9/64.7, `T01` 0.8/23.3, `StepL` and `StepR` ~14–19, `IN` 15.1/18.9; Xiao `Run_Start` 23.6/7.0, `Dodge_Right` and `Dodge_Back` ~21, `Stringblade_1` 19.9/11.7, `Turn_Pivot_180` 17.9. Clips with travel in the game (dodges, steps, run start and stop) are likely lower in play, where the game moves the root and Rin's foot lock runs; these numbers are a shortlist to check, not a verdict.
- **Debt:** the 20 cm floor check uses the fighter's ground point, so a clip that lifts the root (Xiao's flight) is judged against the lifted point. The median carry assumes one steady travel speed per clip.
- **Status:** passed.

## Loop 5: gameplay ticks on the timeline (Animation Lab)

- **Goal:** see the game's own timing rules on the scrub bar, beside the hit and swing marks: where the next move may start and how long each hit freezes the fight (plan C4).
- **Changed:** `src/studio/ticks.ts` (Rin: `next` and `stop`/`stops` from `src/rin04/kit.ts`, frames at 60 fps); `Clip.cancel` and `Clip.stops` with their marks in `src/studio/timeline.ts` (red bar under each hit for its stop, green post at the cancel point); 3 lines in `src/main.ts` where the studio host lists Xiao's clips (`cancel` is the gate `src/team.ts` applies, 0.64 by default, shown only on clips that hit or set their own; `stops` from `hitboxWindow[].hitstopMs`).
- **Verified:** type-check, dead code; `node tests/studio-lab.mjs work/studio-lab ticks` (25 s): every clip of both fighters picked; on each, one stop mark per hit mark; every Rin cancel post belongs to a kit move with `next` (14 such moves, read from the source). Screenshots `work/studio-lab/shots/ticks-*.jpg`.
- **Numbers:** Rin 13 clips with a cancel post, 55 hit-stops; Xiao 39 with a cancel post, 42 hit-stops.
- **Debt:** dodge invulnerability windows are not marked: Rin's are in code paths of `src/main.ts`, not data. Xiao's foot locks (`src/secondary.ts`) are not shown either.
- **Status:** passed.

## Loop 6: shader lab (VFX Studio)

- **Goal:** tune effect uniforms live, scrub an effect's life by its `uProgress`, and keep the values that work.
- **Changed:** `src/studio/shaderlab.ts`, a "Shader" section in the Lab drawer: "Quét" lists every `ShaderMaterial` under the scene (visible ones first, ● / ○, then the pooled hidden ones), named by its own name or the nearest named object; a slider per number uniform (0..1 for `uProgress`), a colour input per colour; a held value is written again in `scene.onBeforeRender`, after the game's own per-frame write; "↺" gives one back, "Trả hết" all. Presets in localStorage (`studio_shader_presets_v1`) and "Tải JSON". `window.__studio.shader`.
- **Verified:** type-check, dead code; `node tests/studio-lab.mjs work/studio-lab shader` (22 s): 2.6 s into Xiao's R, 302 shader materials, 21 visible, 22 with `uProgress`; `uProgress` of "Xiao · Thiên Sương Vạn Kiếm#4" held at 0.4321 reads 0.4321 after the game's frames; saved as a preset, released, loaded back to 0.4321; preset removed and nothing left held. Screenshot `work/studio-lab/shots/shader.jpg`.
- **Debt:** materials patched with `onBeforeCompile` (most of the built-in-material effects) keep their uniforms in closures and are not listed. Vector uniforms are listed but not editable. Preset keys depend on scene order when two materials share a name (`#2`, `#3`).
- **Status:** passed.

## Loop 7: replay check (VFX Studio)

- **Goal:** know whether a move looks the same every time, so a before/after comparison of an effect means something.
- **Changed:** `src/studio/replay.ts`: a fixed-step mode (each drawn frame moves the game exactly 1/60 s through the studio's existing per-frame hook, then holds still after N steps), a 320×180 capture of the canvas, and a pixel comparison (mean difference, share of pixels off by more than 8/255). The held frame is captured twice as a control: what moves in a held frame runs on real time and sets the noise floor. `window.__studio.replay.check(entry, frames)` plays the entry twice.
- **Verified:** type-check, dead code; `node tests/studio-lab.mjs work/studio-lab replay` (40 s): every control under 2 % changed, fixed steps off afterwards, Rin's E judged the same twice.
- **Numbers (45 steps in, share of pixels changed between two runs / noise floor):** Rin E 0.07 % / 0.05 %, Rin dodge 0.06 % / 0, Xiao R 0.4 % / 0, Xiao heavy 1.4 % / 0.5 %, Xiao E 5.4 % / 0.6 %, Rin F 52.9 % / 0.03 %.
- **Found:**
  - Rin's F (Khai Thực) does not start from the same state twice: the first run opens her 12 s eclipse, so the next run of any entry within 12 s starts inside it. `runFx` promises "every entry starts from the same stance", and `host.settle()` does not end the eclipse. Pairs after the first still differ on about 6 % of pixels.
  - Xiao's E differs on 5.4 % between runs and her held frames drift (0.6 %): some of her effects read a real-time clock or random numbers. Candidates for a seeded random or the game's scaled clock, so that slow motion, hit-stop and notes freeze them too.
- **Debt:** the camera is judged after 30 held frames of settling; a camera that has not settled shows up as difference. The capture reads the canvas after the frame is shown (`drawImage` of the WebGL canvas), which Chrome supports; other browsers may return a blank frame.
- **Status:** passed.

## Loop 8: integration

- **Goal:** open the whole fight from the Studio, document the Lab, and run the Studio's full tests on the final build.
- **Changed:** "Vào trận ↗" in the Cảnh pane (`data-act="battle"`): opens `/?studio` in a new tab, the full fight with Rin (boss answers, cutscenes, 1 and 2 swap), plan B3. `docs/studio.md`: the Lab section (Hiệu năng, Rig, Chuyển động, Shader), the cancel and hit-stop ticks, the button, and why Rin's list clips rarely travel. `docs/testing.md` and `tools/test/suite.sh` now run `tests/studio-lab.mjs`; its part `battle` checks the button.
- **Verified:** type-check, dead code (0 unused), `tools/test/docs.mjs` (0 wrong). The full gate (`tools/test/suite.sh`) on the final tree, `tests/studio.mjs` and `tests/cutscenes.mjs` included: see post-plan loop 4 for the last run. Part `battle`: the button opens `/?studio`.
- **Found on the way:** the first full run failed the motion lab's run check: Rin's `Run` showed no carry (drawn with travel) but moved 1.35 m in 0.45 s. The check now reads her speed as carry plus root travel; loop 4's entry is corrected. The second full run failed the replay check after the shader part: see post-plan loop 1.
- **Status:** passed.

## Post-plan loop 1: every entry starts clean

- **Proposed feature:** whatever ran before, a Studio entry starts from the same state: the fighter picked in the list is on stage, at home, the construct at full health, and a replay run starts from the same camera.
- **Rationale:** loop 7 found Rin's F differing on 52.9 % of pixels between two runs: the first run's 12 s eclipse (Toàn Thực) carried into the second, although `runFx` promises "every entry starts from the same stance". Loop 8's second full run then failed on Rin's E (4.9 % between runs) after the shader part. Screenshots showed Xiao still on stage with "Rin" chosen in the list: the shader part leaves her R playing, `team.handoff` refuses a swap during a `liberation` (`src/team.ts`), and the Studio's `pick()` swapped without ending the move. Every replay after that compared Xiao's E, not Rin's. A third run failed after the rig part (Rin's E 2.6 %, then 54 % in a full run): the Studio camera frames a box that grows with Rin's skill clips (1.68 m wide at rest, 3.4 m during E) and eases towards it, so the first run after a new item started from another framing than the second. The camera also eased by the wall clock whenever the game's own time stopped (hit-stop), as `src/main.ts` hands it `dt || studioDt`. The full suite's run still failed (Rin's E 55 %): diagnostic captures showed Rin at (−5.7, −10.8), below the floor, after the motion lab had played every clip with travel, and then the arena under a red sky with the skip hint: every move of every part had hit the construct, and at half health its phase-two cutscene took over the stage. The Studio refilled health only while the dummy was out (studio-5), so a user playing moves without the dummy meets the same cutscene.
- **Implementation:** `src/main.ts`, the Studio host only: `settle()` also ends Rin's eclipse, clusters, recall and dial (`S.eclipse`, `S.marks`, `S.recall`, `S.dial`, `rinMode.eclipse`); `pick()` returns the current fighter to idle before the swap; `settle()` also refills the construct's health and puts the fighter home (0, 0, 3.4, facing as a new fight) with the "Tại chỗ" anchor. `src/studio/studio.ts`: a replay run cuts the camera to its framing (`fresh()`), and while a run plays the camera eases by the fixed step (`replay.camera(dt)`). `tests/studio-lab.mjs` part `reset`: the pick during Xiao's R, the next entry after a dodge starting at home, Rin's F twice, and no cutscene on stage after every part.
- **Verification:** the whole `tests/studio-lab.mjs` (all nine parts in one page, 327 s) passes; in it Rin's E twice changes 0 % (was 55 %). Part `reset`: Rin picked 2.6 s into Xiao's R shows Rin's 183-joint skeleton. On a build without the `pick()` line the same part fails ("still on stage: 160", Xiao's). Rin's F twice: 0.02 % changed (was 52.9 %). After the shader part, Rin's E twice: 0.07 % (was 4.9 %); after the rig part, 0 % (was 2.6 %).
- **Auto-approved status:** passed.

## Post-plan loop 2: before and after (So sánh)

- **Proposed feature:** keep a move's pictures at fixed steps as a baseline. After a change (a shader preset, a clip, an effect's code), play it again and see baseline, now and the difference side by side.
- **Rationale:** the shader lab (loop 6) changes an effect live and the replay check (loop 7) shows a Rin move replays to within 0.1 %. Nothing kept the "before" to compare with. Effect reviews in this repository are judged against a fixed reference (`work/xiao-kit`, the 1:1 rule), and a baseline per move gives each change one.
- **Implementation:** `src/studio/compare.ts`, a "So sánh" section in the Lab drawer: a move picker, "Lưu mốc", "So với mốc", "Phát hai lần". Baselines live in IndexedDB (`studio-baselines`) as raw 320×180 pixels, keyed by item, move and steps. The grid shows baseline, now and difference (×4) at steps 15, 30, 45 and 60. Each capture starts after 1.5 s at rest. `replay.captureMany` holds the move at each step of one run. `window.__studio.compare`; `docs/studio.md`.
- **Verification:** part `compare`: Rin's E against its own baseline changes 0.05 % / 0.05 % / 0.05 % / 0.09 % at steps 15 / 30 / 45 / 60 (limit 2 %); with the arena backdrop 94.9–97.5 % (must exceed 20 %). Screenshot `work/studio-lab/shots/compare.jpg`. The first version started the second run inside the tail of the first (1.7 % at step 15), its picker did not follow script calls, and its runs inherited the camera (post-plan loop 1): all fixed.
- **Debt:** baselines stay in one browser, with no export to the repository yet.
- **Auto-approved status:** passed.

## Post-plan loop 3: the game's warm-up, move by move

- **Proposed feature:** a gate that plays each of Qingxiao's moves once in the game and fails if any links a shader program.
- **Rationale:** loop 2 saw programs link on the Studio's first pass (Xiao's entrance 5, chain, E and Ephemeral 1 each). `docs/architecture.md` says nothing compiles mid-fight. Whether the game itself breaks that rule was unknown: `tools/test/probe-frame.mjs` needs a dev server and gives one total for a time window, not a verdict per move.
- **Implementation:** `tools/studio/warm-audit.mjs`: the build at `/?story=0` (Qingxiao alone, no Studio), headless and muted, `shaderSource` hooked before the page's scripts. It plays Stringblade 1–4, E, Q, the heavy, dodge, jump and R from rest, counts the programs each links with their shader names, and exits 1 on any. Added to `tools/test/suite.sh` and `docs/testing.md`.
- **Verification:** `node tools/studio/warm-audit.mjs work/studio-lab` (34 s): 7 moves, 0 programs each. The game keeps its rule for these moves, so the links loop 2 saw happen only in the Studio.
- **Debt:** Qingxiao's kit only: Rin's kit is not in the game at `/`, and the bosses are not played. Why the Studio linked programs the game does not: post-plan loop 4.
- **Auto-approved status:** passed.

## Post-plan loop 4: nothing compiles in the Studio either

- **Proposed feature:** no move links a shader program the first time it is played in the Studio, as in the game.
- **Rationale:** loop 2 counted programs linked on the first pass of every move: Rin 26 (dodge 13, chain 8, Echo Slam 2, entrance 2, Huyết nhật 1), Xiao 8 (entrance 5, chain, E, Ephemeral 1 each), a hitch the first time a move is shown. Post-plan loop 3 showed the game itself links none for Xiao. Two causes, both found by tracing `shaderSource` on a dev server:
  - The Studio's backdrop added its fill light after the game's warm-up, and hid it with the arena. The light count is part of every lit program, so every lit material compiled again on its first use in the Studio. `docs/architecture.md` already says lights are faded, never added.
  - Rin04's effect stage (`src/rin04/vfx/stage.ts`) builds its pooled meshes (ribbon, thread, burst, disc, column) and its afterimages of Rin on first use, so the warm-up never saw them. This also holds in the game's fight with Rin (`/?studio`).
- **Implementation:** `src/main.ts` studio-10: on `/studio` only, the fill light is made before the warm-up at intensity 0 and handed to the Studio (`StudioHost.fill`); `src/studio/stage.ts` fades it (0.9 or 0) instead of adding or hiding it. `src/rin04/vfx/stage.ts`: one hidden instance of each pooled kind and one hidden afterimage exist from the start, so `warmup()` in `render.ts` (which compiles hidden objects) builds their programs; the rest reuse them. `tests/studio-lab.mjs` part `perf` now requires 0 programs on the first pass too.
- **Verification:** part `perf` on the same tree, before and after (the "before" build hides the light during the warm-up and toggles it, as the old code did): Rin 26 → 11 → 0 programs on the first pass, Xiao 8 → 0 (the two steps are the light, then Rin's pools). p95 unchanged (8.9 / 8.8 ms). A `shaderSource` trace over all of Rin's entries now records nothing. The full gate (`tools/test/suite.sh studio-final2`, 17 steps) passes on the final tree: in `studio-lab`, both fighters' 9 moves link 0 programs on the first pass and on the second, p95 at most 10.5 ms, max 12.2 ms, no frame over the slow mark, at most 150 draw calls; `warm-audit` 7 moves, 0 links; all nine lab parts in one page in 324 s.
- **Debt:** the game-side audit (`tools/studio/warm-audit.mjs`) plays Qingxiao only; Rin in `/?studio` is covered by the Studio's check, which runs the same effect code, not by a run of the fight itself. Rin's R and F need energy there, so a script must fill it first or it passes without playing them.
- **Auto-approved status:** passed.

## Post-plan loop 5: a move replays the same, Qingxiao's too

- **Proposed feature:** a move played twice in fixed steps gives the same pictures for both fighters, and a held frame stays still, so "Phát hai lần" and the baselines of "So sánh" point at a real change only.
- **Rationale:** loop 7 found Qingxiao's E and Heavy Stringblade differing between runs by 5.7 % and 9.4 % of pixels, with held frames changing by themselves by 0.45 % and 1.1 %; only Rin's E was required to match. Probes compared the frames of two runs (`window.__studio.compare` canvases), the clip time and camera at each hold, and every visible material's numbers. The clip times matched at every hold; what differed was where each run started from:
  - camera shake is a sine of `clock`, the time since the page opened (`src/main.ts` `view()`), so a hit shook the camera at a different phase each run (20.6 % at step 15 of Xiao's E);
  - Xiao's dash lines (`src/team.ts`) run on their own `t` (5.5 % at steps 30 to 60);
  - her idle loops on between entries and her moves are inertialized from the pose before, so each run blended in from another idle pose (18 % at step 15); Heavy ends in flight, so the next run blended from `Sword_Flight_Loop`;
  - her flight height bobs with `sin(3 * time)` on the party's own clock (`src/team.ts`), so Heavy put her at a different height each run;
  - her spectral swords and runes (`src/qingvfx.ts`) shimmer on a clock that only grew. Found last, by zeroing the scene's clock uniforms one at a time on a diagnostic build: Heavy differed by 0.07 % alone and by 0.47 % after the lab's other parts, which failed the gate;
  - after the rig part, which ends on Suhsin, Heavy still differed by 0.47 % in the gate (0 alone). Bisecting the lab's parts pointed at picking a boss: leaving one turned test mode off but left Suhsin the selected enemy, so every later fighter entry played against her, with her idle float and embers in the shot (a scene listing showed only `havoc`'s ember mesh newly visible).
  - the Studio camera eased on wall time while a run was held, and had not come to rest when the picture was taken.
- **Implementation:** the host's `settle()` (`src/main.ts`) ends the last hit's shake and starts its jitter at phase 0. Qingxiao's `settle()` (`src/team.ts`) zeroes the dash lines and her party clock and calls the new `restart(name)` of her avatar (`src/stringblade.ts`): her idle from its first frame, snapped. `clear()` in `src/qingvfx.ts` restarts its clock. Leaving a boss item (`boss(null)` in `src/main.ts`) selects the construct again, as when the Studio opened. `src/studio/replay.ts`: while a run is held the camera gets a whole second a frame, so its exponential ease is at rest before the picture. `tests/studio-lab.mjs` part `replay` now requires all six moves to be the same twice. Tried and left out, since they changed no measured number: seeding `Math.random` during a run and resetting the avatar's flight and sheen clocks. Zeroing every `time` / `clock` uniform in the scene at once is unsafe as well as blunt: zeroing one effect's clock in the middle of its life left it broken (29 % until reload).
- **Verification:** part `replay`, before → after: Xiao E 5.7 % → 0, Heavy 9.4 % → 0.01 %, Xiao R 0.4 % → 0, Rin E 0, Rin dodge 0.08 %, Rin F 0.01 %; every held frame 0 (was up to 1.1 %). "So sánh" with Xiao's E: 0 at steps 15, 30, 45 and 60 (was 18 %, 5.6 %, 5.5 %, 5.5 %). Removing the shake reset brings Xiao's E back to 20.6 % at step 15, and removing the hold step brings held frames back to 0.45 %. Other entries, checked with the same probe: Rin's jump and chain and Xiao's chain, flight and dodge are within 0.5 %. The full gate (`tools/test/suite.sh studio-pp5c`) passes; in it, after every other part of the lab, the six moves differ by at most 0.07 % (Rin's dodge) and Heavy by 0.01 %.
- **Debt:** five entries still differ twice: Rin's R (16 %) and Q (14 %), Xiao's Q (11 %), Rin's counter (1 to 6 %, varies) and Xiao's Ephemeral chain (4 to 5 %). Most of them play against the target or a camera of their own; seeding `Math.random` did not settle them. Baselines saved before this loop were taken with a camera still moving and differ once; save them again.
- **Auto-approved status:** passed.

## Post-plan loop 6: the Echo, the ults and the string on the target replay the same

- **Proposed feature:** the five entries loop 5 left differing (Rin's R, both Echo Slams, Rin's counter, Xiao's Ephemeral chain) give the same pictures twice too, so "Phát hai lần" and "So sánh" can be trusted on every move, the target ones included.
- **Rationale:** with loop 5's probes (frames of both runs side by side, then a dump of the fight state at the start of each run on a diagnostic build) each one came down to state left over from the entry before:
  - Rin's first R in a fight is the long Huyết Nhật and every later one the short take (`S.ults` in `src/skills.ts`), so the R entry showed the long take once per page, and its two runs were two different moves (16 %). The short take had no entry of its own;
  - the Echo's fissure angle and every spark and ember (`src/havoc.ts`, `src/fx.ts`) come from `Math.random`, and `havoc`'s glow clock only grew (Xiao's Q 11 %);
  - Rin stands through her Echo, in an idle that loops on between entries (her spear and the slam's place, 2.5 % at step 45);
  - the construct keeps its hover clock, the springs of its hands and its recoil from the last hit (`src/actors.ts`), so a string that hits it found it leaning differently (Ephemeral, 4 to 27 %, varying);
  - every counter hit added 15 Thực and wore the construct's stagger gauge down (`S.charge`, `S.vib`), so a few checks in the construct broke and slumped in the middle of the move (9 % on the third check).
- **Implementation:** `src/studio/replay.ts` seeds `Math.random` (Mulberry32) for the length of a run and puts the game's back after it, even when the run fails. `clear()` in `src/havoc.ts` restarts its clock. The host's `settle()` (`src/main.ts`) starts each entry as a fight's first: `S.ults` 0, the stagger gauge full, nothing broken, no Thực, no string under way, no flinch; Rin's idle from its first frame (`gait.reset`); and the construct at rest through the new `rewind()` of `src/actors.ts` (its clock from 0, hover and hands at the start of their cycle, no recoil, no rim flash). `press("R2")` casts Rin's R as a later one in a fight, and her list in `src/studio/fxlist.ts` gains "Huyết nhật · bản ngắn" (`Ultimate_Short`, the `Held_Burst` take), checked by `tests/studio.mjs`. `tests/studio-lab.mjs` part `replay` now requires eleven moves to be the same twice: Rin's E, dodge, F, Q, R and R2, Xiao's E, Heavy, R, Q and Ephemeral chain. Tried and left out, since they changed no measured number: zeroing the Echo's mist accumulator, letting go of Rin's planted feet, dropping the takes still fading in Rin's VFX stage, and rewinding the afterimage pool.
- **Verification:** before → after, two runs of 45 fixed steps: Rin's R 16 % → 0 (and the R entry now plays the long take every time), R2 0, Rin's Q 4.6 % → 0, Xiao's Q 11 % → 0, Ephemeral 4 to 27 % → 0.01 %, Rin's counter 5.6 / 0.1 / 9.1 % over three checks → 0.1 % from the second check on; Rin's E, chain, jump and R, and Xiao's E, R and dodge, 0. Ablations, each on its own build: without the seed both Echoes differ by 10 % and Ephemeral by 4 %; without `havoc`'s clock reset the Echoes differ by 8 to 9 %; without the idle restart Rin's Q differs by 6 %. The full gate (`tools/test/suite.sh studio-pp6`) passed every step but one expectation of mine in `tests/studio.mjs`, which named the take (`Held_Burst`) where the test reads the state (`Ultimate_Short`); corrected, that test passes on the gate's build (27 entries). In the gate the eleven moves differ by at most 0.1 % (Rin's dodge). Perf: no program linked on a first pass, p95 at most 10.5 ms; one frame of 25 to 32 ms on one of Xiao's entries, which the loop-5 build also shows on this machine today (29 ms).
- **Debt:** Rin's counter differs by 5.6 % on its first check in a page, unless a dodge has played before it (after E it still does). The fight state is the same at both runs' start, and neither Rin's blend planner, her VFX stage, her foot lock nor the afterimage pool explains it: something the dodge sets up once, outside `S`. The lab does not check the counter for that reason.
- **Auto-approved status:** passed.

## Plan C1: the reference video on the clip's frame (2026-12-19)

- **Goal:** compare a move with the original video (`xiao.mp4`) on the stage, frame for frame, for the 1:1 standard (plan C1, deferred in §3 until the folder went quiet; `tests/fixtures/ref-sync.webm` had sat unused for eight hours and no code read it).
- **Changed:** `src/studio/refvideo.ts`, the "Tham khảo" drawer: a local file opened as an object URL (never uploaded, never in a build, muted), beside the stage ("Cạnh", sized to the free rectangle) or over the whole frame ("Chồng", opacity, "Hiệu số" difference blend), or hidden. "Theo clip" holds the video on the frame of whatever plays with a clip time (timeline clips and VFX entries): held, stepped or scrubbed it seeks to the middle of the frame; playing it runs at the timeline's speed and is put back past 2 frames of drift. Free stepping and "Khớp frame này" set the offset in whole video frames; offset, FPS and the character's height in the video are kept per file name in localStorage. `tests/fixtures/studio-ref.webm` (12 KB, 30 fps, 4 s) shows its own frame number as eight bars.
- **Verified:** `tests/studio-lab.mjs` part `ref` reads the bars off the video: held frames 0, 7, 13, 29 show 0, 7, 13, 29; a timeline step steps it; +5 frames of offset show 12 at frame 7; three free steps and a match give an offset of 8; at ½ speed it plays at rate 0.5 within 0.02 to 0.09 frames; the side box stays inside the free rectangle, the overlay covers the window.
- **Status:** passed.

## Plan C2: measurements on the frame (2026-12-19)

- **Goal:** read sizes in character heights, coverage and lifetime in the Studio instead of running `work/xiao-kit/measure.py` on a capture (plan C2).
- **Changed:** `src/studio/measure.ts`, Lab section "Số đo", an overlay canvas over the stage: "Thước H" (ticks every 0.25 H to 2 H beside the subject; 1 H measured once per subject from its posed skin, Rin 1.78 m); "Đo đoạn" (drag: H and metres on the stage, video pixels and video H over the reference video, "Đặt làm 1 H của video"); "Độ phủ" (live percentages with measure.py's masks, read after the frame is composed); "▶ Đo chiêu" replays the move and reads it as measure.py does (coverage above its floor, in % and in H², white, gold, rise and fall frames at 60 fps, life), and the reference video at the same clip times when it follows, with measure.py's tolerances in a 1:1 column. The masks need the dark backdrop; the drawer says so and offers "Nền tối".
- **Verified:** part `measure`: Rin 1.78 m, 568 px a height; a line one height long reads "1,00 H · 1,78 m"; Rin's E reads 5.5 % coverage, 0.23 H², life 0.25 s over 248 frames, the fixture video 248 frames; a line on the video set as 1 H reads 1 H. The whole lab (11 parts) passed on the build (`work/studio-c2`); `tests/studio.mjs` passed on the C1 build (its first run failed one timing check that passed on the rerun; the replay part failed once in a full run and passed alone on this build and on HEAD alike, then passed in the full run).
- **Debt:** coverage in % compares only on the same framing; in H² it needs the video's height set. The ruler's height is the posed skin at selection, not a rest pose.
- **Status:** passed.

## Plan B2: the rest of Qingxiao's moves, and her R's beats (2026-12-19)

- **Changed:** three VFX entries played through the player's inputs: "Đánh trên không 1→3" (flight, then three attacks: MidAir 1, 2, 3), "Plunge" (Space in flight; the host's Space now goes to her as the keyboard does, `src/main.ts`), "Heaven's Reckoning" (Forte filled, F, then five attacks: the fifth asks for the finisher). Her R (`Billows_Beneath_Heaven`) shows four numbered violet beats on the timeline, read from the clip's effect cues, which the host now passes with every clip (`cues`): 1 the seal (first rune, 0.05 s), 2 the swords laid out (first volley, 1.02 s), 3 the dive (the last, heavy slash, 2.0 s), 4 the impact (2.15 s). `src/studio/ticks.ts`, `timeline.ts`, `fxlist.ts`.
- **Verified:** a probe on the build saw `Sword_Flight_Takeoff > Sword_Flight_Loop > MidAir_1 > MidAir_2 > MidAir_3`, `… > Plunge`, and `Heavy_Stringblade > Ephemeral_1…4 > Heavens_Reckoning`; `tests/studio.mjs` (30 entries) passed with the three added.
- **Not done:** a parry entry (it needs an enemy's gold attack in reach) and the departure (`Outro_Depart`, it needs a swap).
- **Status:** passed.

## Plan B1: Qingxiao's swords on the stand (2026-12-19)

- **Changed:** "Kiếm linh" (the rig's `Xiao spirit jian`, scale 3 × 2.62) and "Đại kiếm Thiên Sương" (the R's great sword, scale 1.47 × 10.3, named in `src/tsvk/heaven.ts`) on the weapon stand, copied from the game's scene by name, point up, on a copy of their shader material with gain 1 (the copy is disposed on the next pick). `src/studio/weapons.ts`. The user's decision of 2026-12-18 removed the old jian file from the list; these two are the code-built swords PLAN-4 B1 proposed after it.
- **Verified:** both stand visible (1.82 m and 10.65 m tall) and framed; `tests/studio.mjs` frames 12 items. Picking the jian links one shader program the first time (its rig had not drawn yet).
- **Status:** passed.

## Plan D1: no Rin on a Qingxiao page (2026-12-19)

- **Changed:** `src/main.ts` loads Rin on dev pages except `/studio?item=qing`, `w:jian`, `w:heaven`; the dev keys follow the dev page, not Rin. The host tells the Studio (`rin`); choosing an item that needs Rin opens the page again on it.
- **Verified:** part `load` of `tests/studio-lab.mjs`: no Rin file asked for, her E plays, choosing Rin brings `Rin04…glb` in. 108 MB on `/studio`, 56.5 MB on `?item=qing`.
- **Debt:** Qingxiao loads on every page; leaving her out would mean building the fight without her party.
- **Status:** passed.

## Plan D3: the Studio's hold on the fight in one place (2026-12-19)

- **Changed:** `src/main.ts`: twelve `studioX` variables became one object, `studioCtl`, documented field by field; the fight's frame calls `studioBefore(raw)`, `studioTick(real)`, `studioHold(dt)` and `studioHide()`, defined beside it, where it held four inline blocks. No behaviour change intended.
- **Verified:** the full gate (`tools/test/suite.sh`) on `work/studio-gate`: all passed. tsc, docs, deadcode clean.
- **Status:** passed.

## Studio v2 · P0: decisions, recovery points, coordination (2026-12-19)

- **Decisions:** the user answered "Theo đề xuất" to all seven questions of `STUDIO_PLAN_V2.md` section 9. Q1 keep the four cutscenes as Studio items, drop the story triggers. Q2 remove music, delete the four OGG files in `public/assets/bgm`. Q3 delete Suhsin phase two. Q4 lift the VFX library freeze on record. Q5 third-party effects in local builds only. Q6 the main.ts carve and file moves wait for quiet windows the user names: **no window named yet, so G7, G8 and G10 are blocked**. Q7 `frontend-design` and `Design` plugins, enabled by the user.
- **Recovery points:** tag `game-final` at `8da5ef6`; tag `vfx-library-frozen` at `28ceb0b`; models copied to `assets/raw/shipped/game-final-2026-12-19/` (ignored by `/assets/`), SHA-256 equal to the originals:
  - `Rin04.glb` 34 230 096 B `3ba28cfd…0751`
  - `qingxiao-frostblade.glb` 32 826 608 B `4f4cc814…ab03`
  - `qingxiao.glb` 2 132 312 B `fdcdfc8f…64d8`
  - `dist/` (built 2026-12-18 15:25) is the last game build; not rebuilt.
- **Scripts outside git that use switches G1, G5, G6 retire:** 25 lines `story=0`, 17 `teamQA`, 6 `kit=classic`, 4 `hp=`, 2 `vib=`, in 22 files of `work/kit/` (fly-*, qx*, swarm*, shots, modes, freelook, cleanup-load) and 4 of `work/rin-kit04/game/` (dbg, dbg2, film7, fit7). `story=0`, `teamQA`, `hp=`, `vib=` stay accepted (plan R6); `kit=classic` is already ignored and G1 removes its last test.
- **Files changed:** `SESSION-STATE.md` (rows Rin and Chế độ cũ superseded, row Studio v2, coordination note in section 3), this log.
- **Legacy debt:** unchanged; no code touched.
- **Verified:** `git rev-parse --short game-final` 8da5ef6; `vfx-library-frozen^{commit}` 28ceb0b; `sha256sum` of copies equals the originals; `git status --short public` empty; `git ls-files --eol SESSION-STATE.md` crlf; `node tools/test/docs.mjs` 0 wrong.
- **Status:** passed.

## Studio v2 · V0: the VFX library reopened on record, baselines (2026-12-19)

- **Files changed:** `.agents/skills/aaa-combat-vfx/references/archive-policy.md` (title "Studio and retained library"; reopened 2026-12-19 at the user's request, Q4; rooms move into the Studio's "Thư viện VFX" in loops V2 to V9; new drift check `git diff -M100% --name-status vfx-library-frozen HEAD -- …/assets/library` allows only `R100` and `D`), `SKILL.md` ("## Frozen Studio" becomes "## Studio and library"), `references/studio.md` (the "Frozen archive" line), `SESSION-STATE.md` (workflow is 22 steps 00–21; reopen recorded on the Studio v2 row).
- **Baselines** (gate `studio-v0`, build of `7ddecfa` plus no code change): `vite build` 5.65 s; full gate 963 s (15 commands, all passed); `studio-*.js` 94 352 B; `index-*.js` 698 501 B; `three-core-*.js` 246 602 B; `webgl-*.js` 331 189 B; `studio/00gamedevs.html` 35 620 474 B; JS loaded first by `index.html`: `index-*.js`, preloads `three-core-*.js`, `webgl-*.js`.
- **Legacy debt:** library files unchanged (`git diff --exit-code 28ceb0b -- …/assets/library` empty, 238 files); the offline pages stay until their rooms move.
- **Verified:** `python …/scripts/test_upgrade.py` 7 tests OK; `node …/scripts/test.mjs` all checks passed; `grep -c "Frozen Studio" …/SKILL.md` 0; `node tools/test/docs.mjs` 0 wrong; full gate green.
- **Status:** passed.

## Studio v2 · G1 and L0: old bookmarks out; shared test helper and the UI baseline (2026-12-19)

- **G1 files:** `tools/test/modes.mjs` deleted and its gate line removed; `tests/studio.mjs` loses the "Old bookmarks" block; `tests/stress.mjs` drops `&kit=classic`; `docs/testing.md`. The `?intro` switch in `src/main.ts` goes with the whole `story` constant in G3.
- **L0 files:** `tests/lib/studio-page.mjs` (`show`, `toggle`, `section`, `has`, `drawers`, `metrics`, `mutations`, `launch`, `buildDir`); `tests/studio.mjs` opens drawers through `show()` (0 `data-tab`/`data-lab` left); `tests/studio-lab.mjs` uses the helper except the two `[data-tab="Cảnh"]` clicks of part `battle` (G5); new `tests/studio-ui.mjs` (port 14261, needs a build dir, exits 2 with usage otherwise), added to the gate.
- **UI baseline** (`work/studio-v0/studio-ui.json`, two runs): DOM mutations per second, drawer closed / open: Rin E 36 / 64, Qingxiao R 38 / 58–66, clip A1 looped 763–766 / 792–798; layouts and style recalcs per second 0 in all six. Run to run within 10 % except Qingxiao R with the drawer open (12 %): not a hard gate yet. The A1 loop's ~770 mutations per second (the timeline readout and ticks rewritten every frame) is the number L3 and L5 must bring down.
- **Shell directions:** three static mock-ups in `work/studio-ui/mock/` (a, b, c at 1366 and 1920) sent to the user; the plan goes with A (fixed docked regions) unless the user picks another. Plugins (Q7): the user enables `frontend-design` and `Design`; none were enabled at the time of writing.
- **Verified:** `node tests/studio-ui.mjs` exits 2; `node tests/studio.mjs work/studio-v0` passed; `node tests/studio-lab.mjs work/studio-v0` all parts except one `replay` miss (Qingxiao R 1.8 %), which passed when rerun alone (known flake); `tests/stress.mjs` fails at `.skill:nth-child(4).ready` on the old version too (not in the gate; left as found).
- **Legacy debt:** `battle` still clicks the scene drawer; the stress test is broken before this loop.
- **Status:** passed.

## Studio v2 · G3: the story out; the four cutscenes stay as Studio items (2026-12-19)

- **Files changed:** `src/boss.ts` (728 to 488 lines: no damaged, broke, finisher, prompt, phase-two threshold, tempo or fight clock), `src/combat.ts` (no `story` in ctx; respawn after 2 s always), `src/skills.ts` (no finisher branches), `src/main.ts` (no `story`, `?hp`, `?vib`, `?intro`, cutscene dev keys B, Shift+2, Shift+3, 4, rematch, "F · FINISHER", `[data-scene]`, `canvas.dataset.phase`), `src/foxboss.ts` (one unused `phase` field), `index.html` (`details#scenes`, the victory stat row, `#rematch`), `tests/cutscenes.mjs` replaced by `tests/cinema.mjs` (port 14212) in the gate, `tests/smoke.mjs` (its intro block is a reset), `README.md`, `docs/architecture.md`, `docs/characters.md`, `docs/studio.md`, `docs/testing.md`, three stale facts in `SESSION-STATE.md`.
- **Verified (by the implementing agent, build `work/studio-g3`):** tsc clean; deadcode 0; `grep -cE 'boss\.(damaged|broke|finisher|prompt|tempo|phase)' src/*.ts` 0; `story|"hp"|"vib"` in main.ts 0; `cinema.mjs`, `team.mjs`, `smoke.mjs` passed; construct at 0 health: no cutscene, full again after 2.05 s; at half health nothing happens. The phase-two frame-time check in `cinema.mjs` failed twice (100–165 ms frames) and passed twice: busy machine, recorded only. Full gate: see the next entry.
- **Legacy debt:** `#scenes` rules left in `src/style.css` (G6 removes the shell CSS); `#title` and `#victory` stay because `boss.ts` looks them up.
- **Status:** passed.

## Studio v2 · G4: Suhsin's phase two out (2026-12-19)

- **Files changed:** deleted `src/foxchase.ts`, `src/crossing.ts`, `src/foxarena.ts`, `tests/maps.mjs`; `src/foxboss.ts` 1 567 to 920 lines (no chase, colossal, lockdown, arena, holding, tempo, eclipse, debug); `src/main.ts`, `src/world.ts` (no chase, cool, abyss; the fill light stays, fixed at frost colour and 0.24, so the light count is unchanged), `src/combat.ts` (`struck()` and the `fox`, `busy`, `facing` ctx fields only phase two used), `src/skills.ts` (`fox.window()`), `src/mapMaterials.ts` (`sentinels()`), `src/studio/words.ts`, `src/style.css`, `index.html` (all five `data-fox` buttons; `#foxDebug` keeps `#mapQuality`, `#mapBloom`), `tests/studio.mjs` (the loading-screen prompt check had nothing left to watch), `tests/team.mjs` (the three `data-fox` clicks), `docs/architecture.md`, `docs/testing.md`. `src/` is 2 932 lines shorter. Kept: `studioPose` and `window.__fox` (`studio`, `colossal`, `state()`).
- **Verified (implementing agent, build `work/studio-g4`):** tsc clean; deadcode 0; docs 0 wrong; `grep -rnE 'foxchase|foxarena|crossing|lawArena|foxChase' src` 0; studio-lab `rig replay` passed; warm-audit 7 moves 0 programs; `tests/studio.mjs` (every Suhsin entry, colossus framed) and `tests/team.mjs` passed with the two test fixes.
- **G3 gate note:** the full gate on `eccd0c4` failed only at `tests/golden-eclipse.mjs`, which runs a dev server on the source tree while this loop's agent was mid-edit (and Vite's dependency scan also tripped on another session's `work/xiao-frostblade-01/light-6/stage.js`). Rule from now on: no source edits while a gate runs.
- **Status:** passed; full gate below.
- **Full gate `studio-g4` (commit `9610ab8`, includes G3):** all 15 steps passed, `golden-eclipse` included.

## Studio v2 · G5: captured control and the practice room (2026-12-19)

- **Files changed:** new `src/studio/arenas/mode.ts`, `src/studio/arenas/arenas.css`, `src/studio/arenas/legacy-game-arena/fight/practice.ts` (dynamic chunk), `tests/practice.mjs` (port 14211, in the gate after studio-lab); `src/studio/studio.ts` ("Vào trận ↗" became "Phòng tập" `[data-act="practice"]`, `?practice`, `__studio.practice = { enter, leave, on }`, opponent chips), `src/main.ts` (fight keys gated where the Studio shell is mounted; `host.fill(what)`, `host.opponent(kind)`; the fill light renamed `fillLight`; `each` survives `host.view(null, each)`), `src/studio/camera.ts` (`detach()`/`attach()`), `src/studio/timeline.ts` (`setLoop`, `setStill`; key handler returns while captured), `src/studio/notes.ts`, `src/studio/guide.ts`, `src/studio/fxlist.ts` (`h.fill()` instead of DOM clicks), `tests/team.mjs` (no `#fillForte`/`#fly`/`#fillEnergy`/`#fillIntro`/`#toQing` clicks), `tests/studio-lab.mjs` (part `battle` checks the practice button via `show()`), `tools/studio/warm-audit.mjs` (Rin's 9 moves), `tools/test/suite.sh`, `docs/studio.md`, `docs/testing.md`.
- **Verified (implementing agent, build `work/studio-g5`):** tsc, deadcode 0, docs 0 wrong; `practice.mjs` passed: chunk 2 253 B JS + 805 B CSS, not requested before the first enter; enter loads 0 model bytes, links 0 programs; fighter drift 0 over 3 s, one click starts `Combo_1`; 5 s with Qingxiao then Esc gives the same clip (`Stringblade_1`), 0-frame offset, `tip()` and head 0 m off; outside capture `dataset.team` and `state()` unchanged; M toggles `muted`, C cycles 3 palettes; `#mute` visible and correct while captured. `studio.mjs`, `studio-lab battle reset replay`, `team.mjs`, `studio-ui.mjs` exit 0. warm-audit: Xiao 7/7, Rin 9/9 link 0 programs. Full gate: next entry.
- **Legacy debt:** `/?studio`, `?qa`, `?teamQA` pages keep the old free keys until G6; the fight HUD stays hidden on the bare backdrop.
- **Parallel work started:** two background agents in their own worktrees and branches: `studio-v2-vfx-foundation` (V1, data parts of V2 and V3) and `studio-v2-x1-webgpu` (X1). Merged into main only with the user's yes.
## Studio v2 · X1: WebGPU feasibility report (2026-12-19)

- **Files changed:** new `docs/webgpu-feasibility.md`; this log. No shipped code, no dependency, `package.json` unchanged. Prototype outside git in `work/x1-webgpu/` (`index.html`, `main.js`, `run.mjs`, a copy of Rin04.glb, `results.json`).
- **Finding:** stay on WebGL2. Rin on the neutral grid: `render()` CPU median 0.9–1.1 ms on `WebGLRenderer` against 1.5–1.7 ms on `WebGPURenderer` (WebGPU backend); GPU-synced throughput 0.51–0.66 against 0.56–0.81 ms per frame; `compileAsync` 31–115 against 421–466 ms (recorded only). With the plain warm-up the WebGPU backend links 1 pipeline in a move (`compileAsync` builds for the canvas, frames draw into an internal target); compiling into the private `_getFrameBufferTarget()` brings it to 0. A GLSL `ShaderMaterial` errors on both `WebGPURenderer` backends; `onBeforeCompile` is never called there. Inventory: 32 of 89 `src` files have custom GLSL (63 `ShaderMaterial` lines, 11 `onBeforeCompile`, 30 chunk patches); own library 175 / 28 / 45; the 98 vendor effects 801 / 465 / 310, three 0.187.0, not editable. Estimate: about 11 loops for the main view, about 20 with the own library; vendor effects stay WebGL. Headless Chrome 159.0.8154.59 gives a hardware WebGPU adapter (nvidia ampere, 22 features) with only `--mute-audio`.
- **Legacy debt:** unchanged; no code touched.
- **Verified:** every command of the report's section 2 rerun, same output; `bash tools/test/locked.sh node work/x1-webgpu/run.mjs 2` run three times with identical counts (timings recorded as ranges); `node tools/test/docs.mjs` 0 wrong (with the untracked GLBs and `assets/` linked into the worktree; without them it fails only on those pre-existing paths); `git diff --stat main...HEAD` only `docs/webgpu-feasibility.md` and `STUDIO_LOOP_LOG.md`. Full gate not run (research loop). Port 14297 server and headless Chrome closed by the script.
- **Status:** passed.
- **Full gate `studio-g5` (commit `44e1e21`):** all steps passed, `practice` included.

## Studio v2 · L3a: shadcn/ui-style component kit on plain DOM (2026-12-19)

- **Files changed:** new `src/studio/ui/` `dom.ts` (`h`, `keyed`, `uid`, `tabbables`, a layer stack so Esc and outside presses close only the top popup, `portal`), `store.ts` (`signal`, `computed`, `effect` batched into one rAF, `text` writes only when the string changes), `button.ts`, `field.ts`, `select.ts` (native), `slider.ts` (native range), `toggle.ts` (Switch, Checkbox, Toggle, Toggle Group), `tabs.ts`, `tooltip.ts`, `dialog.ts` (Dialog, Alert Dialog, Sheet; stacked layers make the rest `inert`), `menu.ts` (Dropdown, Context), `command.ts` (list only; `commands.ts`, `keymap.ts`, `api.ts` stay L1's), `bits.ts` (Badge, Card, Separator, Kbd, Skeleton, Scroll Area, Progress, line glyphs), `resizable.ts`, `tasks.ts`, `progress.ts`, `ui.css`, `kit.ts` + `kit.css` (the "Bộ thành phần" page in a `role=dialog` with a close button, its own chunk); `LICENSES/shadcn-ui.txt` (MIT; Radix, cmdk, react-resizable-panels behaviour only); `tests/studio-kit.mjs` (port 14244); one line in `src/studio/studio.ts` (`__studio.ui = { kit }`, CRLF kept), one line in `tools/test/suite.sh`, one line in `tests/lib/studio-page.mjs` (the helper used `__studio.ui` as "L1 is in"; it now checks `__studio.ui.show`). No React, Tailwind or Radix in `package.json`.
- **Tokens:** `ui.css` uses only shadcn names (`--background`, `--primary`, `--ring`, `--radius` …). A fallback copy of shadcn v4 "neutral" dark sits under `:where(:root)` (zero specificity), so L2's `src/studio/styles/tokens.css` wins after merge; drop the block once L2's file loads everywhere. `--radius` 0.5rem as the plan says (shadcn's default is 0.625rem); `--destructive-foreground` added because v4 has none. 0 hex colours.
- **Merge notes:** L1 must extend `ui` to `{ kit, show, list, … }` (same object). The Studio's three legacy capture key listeners (`studio.ts`, `timeline.ts`, `notes.ts`) take Esc, Space, ←/→ from the kit (measured: `legacyConflicts` space, arrows, escape); L1's keymap must leave keys alone when focus is inside `.ui-portal`. Until then `tests/studio-kit.mjs` stands in for that rule with a shim on listeners registered before `__studio`; remove the shim after L1. The portal stops keydown bubbling so the game's window listener (M, C, Space, digits) never sees kit keys. Toast queue (`toast.ts`) and `__studio.tasks` left for L3b.
- **Verified (build `work/studio-l3a`, base build of `989c05c` in `work/studio-l3a-base`):** `npx tsc --noEmit` clean; deadcode 123 files, 377 exports, 0 unused; docs 0 wrong (with `assets/` linked); `tests/studio-kit.mjs` passed twice: kit chunk 35 441 B JS + 21 219 B CSS, not requested before `kit()`; first-load JS 1 422 800 B against 1 422 660 B (+140 B); Tabs, Toggle Group, Slider, Menu (typeahead), Context menu (right click and Shift+F10), Command, Resizable (aria-valuenow 30 25 20 15 40 20), Dialog/Alert/Sheet (10 Tabs inside, focus back), Tooltip, task bar 1..12 and Stop in 223 ms, store 50 sets = 1 DOM write; axe-core 4.14.1 0 violations; picture `work/studio-l3a/kit.png`. `tests/studio.mjs`, `tests/studio-ui.mjs`, `tests/practice.mjs`, `tests/studio-lab.mjs` (all 12 parts) exit 0. DOM mutations per second, A/B/A/B base vs L3a (Rin E, Qingxiao R, A1 loop; then with the drawer): base 36 38 769 64 62 801 / 36 38 772 68 62 795; L3a 36 38 763 68 58 795 / 36 38 775 68 58 795: unchanged. Full gate not run (batch gate policy).
- **Legacy debt:** unchanged; no Studio code migrated (L3b).
- **Status:** passed.
