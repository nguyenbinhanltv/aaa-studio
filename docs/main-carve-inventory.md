# `src/main.ts` carve inventory (Studio v2, G7 and G8 preparation)

What `src/main.ts` holds today, section by section, for the two loops that take it apart (`STUDIO_PLAN_V2.md`, "G7 · Tách `src/main.ts`, phần 1" and "G8 · … phần 2"). Measured on commit `258cd67` (main, 2026-12-19). This loop changed nothing under `src/`: the carve waits for a quiet window the user names (plan section 9, Q6).

Destinations come from the plan's G7 and G8 file lists. **None of the destination files exists yet**, so they are written without backticks; a short form "fight/x.ts" means src/studio/arenas/legacy-game-arena/fight/x.ts, "hud/hud.ts" and "qa.ts" the same folder. "G7.2" is G7 commit 2.

## 1. Commands

Every number below comes from one of these, run from the project root on `258cd67`:

```sh
wc -l src/main.ts                                   # 2067 src/main.ts
node tools/studio/main-inventory.mjs                # sections 2 to 6 of this document; exits 1 if the rows do not add up to wc -l
node tools/studio/main-inventory.mjs --statements   # the appendix: one row per top-level statement
node tools/studio/main-inventory.mjs --json         # the same as JSON
grep -c 'studio-[0-9]' src/main.ts                  # 33
grep -n 'studio-[0-9]' src/main.ts | awk -F: '($1>=197&&$1<=327)||($1>=1652&&$1<=2062){m++;next}{k++} END{print m, k}'   # 27 6
grep -c '\$(' src/main.ts                           # 41
grep -o '\$(["'"'"'][A-Za-z]*' src/main.ts | sort -u | wc -l   # 23
grep -c 'addEventListener' src/main.ts              # 6
grep -c 'S\.' src/main.ts                           # 323
```

`tools/studio/main-inventory.mjs` parses the file with the TypeScript compiler. Each top-level statement of `start()` (and each statement of the module) is one row and owns the comments and blank lines above it, so the 255 rows add up to the 2 067 lines. A row belongs to the section whose first statement is the last one matched above it. A section "reads" a name only when it uses the binding declared in another section: parameters and locals that shadow a top-level name (`a` in `press(a)`, `dash` in `view()`, `move` in `fire()`) are resolved as locals. Imports are left out of the cross-section tables.

## 2. Sections

`start()` is one async function from line 68 to line 2063 with 218 top-level statements; the rest is 67 lines of imports and module constants, the function's header line and closing brace, and the 4-line error tail.

| Id | Section | Lines | n | Statements | Owns | Destination |
|---|---|---|---|---|---|---|
| 0 | Imports and module constants | 1–67 | 67 | 0 | imports, `staged`, `V`, `clamp`, `turn`, `ARENA`, `FLOOR` | split among the new modules · G8 |
| 1 | Page flags and stage load | 69–128 | 60 | 14 | `devPage`, `withRin`, `renderer()`, `actors()`, `stringblade()`, `world()`, `effects()`, `havoc()`, `foxBoss()`, `impactKit()` | src/boot.ts · G8.7 |
| 2 | Fight state | 129–175 | 47 | 2 | `S` (the shape of `src/fightstate.ts`), `stopFor` | fight/runtime.ts · G8.6 |
| 3 | Cutscene director, scratch vectors | 176–196 | 21 | 4 | `director`, `cut`, `keyLight`, `pos`, `target`, `keys`, 12 scratch vectors | fight/fight.ts · G8.4 |
| 4 | Camera springs, trauma, telegraph | 197–221 | 25 | 10 | `frequencyRing()`, `recovery`, 10 springs, 3 recoils, `trauma`, `bufferLeft`, `warnLight`, `yaw`, `pitch` | src/core/camera-rig.ts · G7.2 |
| 5 | Input and motion variables | 222–261 | 40 | 9 | `hold`, `held`, `spin`, warp, `serial`, `cursor`, `moveScale`, `gaitP`, `walking`, gait, inspector state, `delayed`, `dragging`, `speed` | fight/flags.ts · G7.3 |
| 6 | Studio control and hooks | 262–327 | 66 | 13 | `focus`, `eye`, `gameView`, `query`, `studioPage`, `studio`, `devTools`, `studioCtl`, `unseen`, `studioBefore`, `studioTick`, `studioHold`, `studioHide` | fight/studio-ctl.ts · G7.1 |
| 7 | Boss cutscene host | 328–404 | 77 | 1 | `boss` and its host object | fight/fight.ts · G8.4 |
| 8 | Party, roster, swap, fills | 405–461 | 57 | 12 | `party`, `squad`, `showRoster`, `swap()`, `debugQ()`, `fill()`, five panel buttons | fight/runtime.ts · G8.6 |
| 9 | Reset, test mode, pause, opponent | 462–569 | 108 | 9 | `reset()`, `toggleTest()`, `help()`, `busy`, `cutscene()`, boss selector, `opponent()` | fight/runtime.ts · G8.6 |
| 10 | Anim Inspector and panel buttons | 570–693 | 124 | 11 | `inspect()`, `script()`, `preview()`, `[data-rate]`, `[data-clip]`, test, reset, theme and mute buttons | deleted · G6 |
| 11 | Display, flash limit, audio mix | 694–766 | 73 | 24 | `display`, `allowFlash()`, `stageScreen`, audio sliders, `combatAudio.subscribe`, help buttons | src/core/audio-ui.ts · G6 |
| 12 | Fight helpers and combat wiring | 767–854 | 88 | 16 | `distance()`, `aim()`, `begin()`, `close()`, `jolt()`, `screen()`, `combat()`, `spray()`, `across()`, `press()`, `flush()`, `bind()`, `nextAttack()` | fight/runtime.ts · G8.6 |
| 13 | Rin's moves | 855–1132 | 278 | 8 | `fire()`, `recallTick()`, `damage`, `jump()`, `summon()`, `skills()`, `step()` | fight/rin.ts · G8.5 |
| 14 | Keys and pointer | 1133–1234 | 102 | 12 | `uncaptured`, `control.on`, keydown, keyup, blur, pointer, wheel, `freeLook()` | fight/input.ts · G8.3 |
| 15 | Camera view() | 1235–1390 | 156 | 3 | `arm`, HUD flags, `clock`, `tall`, `view()` | src/core/camera-rig.ts · G8.4 |
| 16 | Loop and tick | 1391–1651 | 261 | 6 | `rate`, `last`, frame counters, `loop()`, `heroDt`, `tick()` | fight/runtime.ts · G8.6 |
| 17 | Warm-up | 1652–1743 | 92 | 55 | clip touch, `studioFill`, the `warm(true)` calls, HUD and overlay pass, eight look-around renders, GPU fence | src/core/warm.ts · G7.6 |
| 18 | QA hooks | 1744–1786 | 43 | 2 | `__qa`, `__qingQA` | qa.ts · G7.4 |
| 19 | Start, entrance, cutscene seek | 1787–1828 | 42 | 6 | first frame, `entrant`, `enterNow()`, `sceneStart()`, `sceneSeek()` | fight/studio-host.ts · G7.5 |
| 20 | Studio host | 1829–2062 | 234 | 1 | `import("./studio/studio")` and the `StudioHost` object | fight/studio-host.ts · G7.5 |
| 21 | start() frame and error tail | 68, 2063–2067 | 6 | 0 | `async function start() {`, its closing brace, `start().catch` | src/boot.ts · G8.7 |

## 3. Cross-section reads and writes

For each section, the top-level names it uses that another section declares (by section id), the names of another section it assigns to, and how many fields of the shared fight state `S` it reads and writes. A function that only calls another counts as a read of that function.

| Id | Reads from (section: names) | Writes into (section: names) | S fields read / written |
|---|---|---|---|
| 0 | — | — | 0 / 0 |
| 1 | — | — | 0 / 0 |
| 2 | — | — | 0 / 0 |
| 3 | 0: ARENA, FLOOR, V; 1: enemy, hero, scene | — | 0 / 0 |
| 4 | 1: scene | — | 0 / 0 |
| 5 | 2: S; 0: V | — | 2 / 0 |
| 6 | 0: V; 1: devPage, enemy, withRin; 3: cut, pos; 2: S | — | 3 / 3 |
| 7 | 1: camera, fx, hero, phantom, puppet, slump, vfx; 3: bladeDir, chestAt, director, facing, pos, target, tipNow; 6: gameView; 9: reset; 12: aim, begin, hit, jolt; 2: S, stopFor; 0: cos, sin; 5: moveScale, spin; 4: telegraph, warnLight | 5: held, spin | 7 / 18 |
| 8 | 1: camera, device, hero, jadeRig, kit, scene, vfx, withRin; 3: cut, pos, target; 2: S; 12: aim, begin, close, hit, jolt; 9: busy; 7: boss | 5: delayed, held, serial, spin, wasBusy | 9 / 16 |
| 9 | 8: party, squad; 2: S; 3: director, keys, pos, target; 7: boss; 1: enemy, fox, fx, hero, kit, phantom, vfx, withRin; 4: azimuth, boom, elevation, followX, followZ, fovKick, frame, kickX, kickY, pull, punch, shoulder, zoom; 0: PI; 6: query, studioCtl, studioPage | 4: bufferLeft, pitch, recovery, trauma, yaw; 5: dragging, held, hold, spin | 3 / 33 |
| 10 | 5: demo, inspecting, orbitAt; 0: PI, cos, sin; 3: move; 2: S; 9: busy, reset, toggleTest; 7: boss; 1: hero; 8: party, squad; 13: ability; 12: aim, begin, close | 5: autoChain, demo, dodgeTurn, inspecting, orbitAt, slowmo; 4: pitch, yaw | 4 / 7 |
| 11 | 0: V; 9: help | — | 0 / 0 |
| 12 | 3: a, b, bladeDir, facing, forward, impact, pos, target, tmp; 2: S, stopFor; 1: camera, fx, hurt, kit, knock, vfx; 0: V, cos, sin; 4: bufferLeft, fovKick, kickX, kickY, mode, phase, telegraph, trauma, warnLight; 7: boss; 8: party, squad; 9: busy, reset; 13: attempt | 5: cursor, moveScale, serial, spin; 4: bufferLeft, trauma | 9 / 9 |
| 13 | 2: S, stopFor; 0: PI, cos, exp, sin, staged, turn; 8: party, squad; 12: aim, begin, close, distance, hit, jolt, nextAttack, parried, warning; 9: busy; 7: boss; 1: fx, hero, imprint, kit, phantom, runPhase, spectre, vfx; 3: a, b, facing, forward, keys, move, pos, right, target, tmp; 5: cursor, dash, demo, gait, moveScale, serial, speed, spin, stride, walking, warpFrom, warpSerial, warpTime, wasBusy | 5: cursor, gaitP, speed, spin, stride, warpFrom, warpSerial, wasBusy | 17 / 13 |
| 14 | 6: devTools, studioPage; 3: cut, keys, move; 9: busy, help, reset, toggleTest; 7: boss; 2: S; 5: delayed, dragging, held, hold, inspecting, orbitAt, walking; 12: press, warning; 10: inspect; 8: party, squad, swap; 13: jump; 1: canvas; 0: clamp, exp; 4: pitch | 5: delayed, dragging, held, hold, orbitAt, walking; 4: pitch, yaw | 3 / 1 |
| 15 | 1: camera, canvas, enemy, headBone, height; 7: boss; 2: S; 5: dragging, follow, inspecting, orbit, orbitAt, speed; 3: chestAt, cut, director, forward, move, pos, right, target, tmp; 0: FLOOR, PI, clamp, cos, sin, smooth, turn; 12: distance; 4: azimuth, boom, elevation, followX, followZ, fovKick, frame, kickX, kickY, pitch, pull, punch, shoulder, trauma, yaw, zoom; 8: party, squad; 6: eye, focus, gameView, studioHold; 9: busy | 5: follow; 4: pitch, trauma, yaw | 5 / 0 |
| 16 | 15: view; 5: autoChain, demo, flashFrame, gaitP, held, hold, serial, slowmo, speed, spin, walking; 6: eye, focus, query, studioBefore, studioCtl, studioHide, studioTick, unseen; 14: look; 2: S; 1: animate, camera, canvas, chest, enemy, environment, expression, fox, fx, headBone, hero, hilt, jadeRig, kit, native, quality, render, tip, vfx, waves; 0: clamp, exp, smooth, staged; 4: fovKick, kickX, kickY, recovery, trauma; 3: a, bladeDir, chestAt, cut, forward, keyLight, keys, move, pos, right, target, tipNow, tipPrev; 8: party, showRoster, squad; 7: boss; 10: script; 9: busy; 12: defend, distance, flush, hit, press, warning; 13: melee, step, summon; 11: allowFlash, blurAtScreen, display, stageFlashOn, stageScreen | 4: recovery, trauma; 5: autoChain, flashFrame, held, hold, speed, wasBusy; 11: stageFlashOn | 29 / 20 |
| 17 | 1: animate, baking, camera, device, environment, fox, fx, hilt, kit, puppet, render, scene, vfx, warm, warmup; 4: telegraph; 6: studioPage; 8: party; 3: tipNow; 7: boss; 0: PI, cos, sin; 15: view | 16: last | 0 / 0 |
| 18 | 1: blend, camera, canvas, device, expression, fox, hero, jadeRig, render, scene; 8: fill, party, swap; 16: heroDt, tick; 10: preview; 2: S; 12: press; 5: gaitP, serial, slowmo, speed; 3: tipNow; 6: query; 9: opponent | 5: slowmo | 4 / 0 |
| 19 | 16: loop, tick; 1: canvas, fox, hero; 8: party, squad, swap; 2: S; 9: cutscene, reset, toggleTest; 6: studioCtl | 6: unseen | 1 / 1 |
| 20 | 6: studioCtl, studioPage; 1: camera, canvas, enemy, fox, fx, headBone, hero, jadeRig, kit, rewind, scene, snap, toriiStage, vfx, withRin; 3: move, pos, target, tipNow, tmp; 8: fill, party, squad, swap; 17: studioFill; 19: enterNow, sceneSeek, sceneStart; 10: preview; 2: S; 0: PI; 4: fovKick, kickX, kickY; 5: gait, slowmo; 9: busy, opponent, reset, toggleTest; 12: begin, press; 13: jump; 7: boss | 4: trauma; 15: clock; 5: slowmo; 19: entrant | 9 / 19 |
| 21 | — | — | 0 / 0 |

## 4. `let` bindings written outside their own section

These cannot move with the section that declares them unless every writer moves too or goes through an object.

| Name | Declared in | Written by | Read by |
|---|---|---|---|
| `recovery` | 4 | 9, 16 | 16 |
| `trauma` | 4 | 9, 12, 15, 16, 20 | 12, 15, 16 |
| `bufferLeft` | 4 | 9, 12 | 12 |
| `yaw` | 4 | 9, 10, 14, 15 | 15 |
| `pitch` | 4 | 9, 10, 14, 15 | 14, 15 |
| `hold` | 5 | 9, 14, 16 | 14, 16 |
| `held` | 5 | 7, 8, 9, 14, 16 | 14, 16 |
| `spin` | 5 | 7, 8, 9, 12, 13 | 7, 13, 16 |
| `warpSerial` | 5 | 13 | 13 |
| `warpFrom` | 5 | 13 | 13 |
| `flashFrame` | 5 | 16 | 16 |
| `serial` | 5 | 8, 12 | 13, 16, 18 |
| `cursor` | 5 | 12, 13 | 13 |
| `moveScale` | 5 | 12 | 7, 13 |
| `follow` | 5 | 15 | 15 |
| `stride` | 5 | 13 | 13 |
| `gaitP` | 5 | 13 | 16, 18 |
| `wasBusy` | 5 | 8, 13, 16 | 13 |
| `walking` | 5 | 14 | 13, 14, 16 |
| `inspecting` | 5 | 10 | 10, 14, 15 |
| `orbitAt` | 5 | 10, 14 | 10, 14, 15 |
| `slowmo` | 5 | 10, 18, 20 | 16, 18, 20 |
| `dodgeTurn` | 5 | 10 | — |
| `demo` | 5 | 10 | 10, 13, 16 |
| `autoChain` | 5 | 10, 16 | 16 |
| `delayed` | 5 | 8, 14 | 14 |
| `dragging` | 5 | 9, 14 | 14, 15 |
| `speed` | 5 | 13, 16 | 13, 15, 16, 18 |
| `unseen` | 6 | 19 | 16 |
| `stageFlashOn` | 11 | 16 | 16 |
| `clock` | 15 | 20 | — |
| `last` | 16 | 17 | — |
| `entrant` | 19 | 20 | — |

45 top-level `let` bindings, 33 written outside their section

## 5. Module ctx calls

The calls that hand state to the modules already split out of `start()`. "Names" counts top-level names passed (as arguments or object members); "By value" lists the `let` bindings among them, which would be copied once and go stale.

| Call | Line | Names | Members | By value |
|---|---|---|---|---|
| `actors()` | 113 | 2 | 0 | — |
| `stringblade()` | 115 | 7 | 0 | — |
| `world()` | 117 | 2 | 0 | — |
| `effects()` | 120 | 3 | 0 | — |
| `foxBoss()` | 124 | 3 | 0 | — |
| `impactKit()` | 128 | 3 | 0 | — |
| `bossCutsceneDirector()` | 329 | 15 | 26 | — |
| `team()` | 405 | 7 | 0 | — |
| `roster()` | 414 | 2 | 0 | — |
| `combat()` | 816 | 32 | 32 | — |
| `skills()` | 1014 | 24 | 24 | — |
| `freeLook()` | 1194 | 2 | 4 | — |
| `mount()` | 1833 | 12 | 35 | — |

## 6. Forward references across sections

| Name | Kind | Declared (line, section) | Used by (statement line, section) |
|---|---|---|---|
| `reset` | function | 462, 9 | 329, 7 |
| `aim` | function | 770, 12 | 329, 7 |
| `begin` | function | 776, 12 | 329, 7 |
| `jolt` | function | 798, 12 | 329, 7 |
| `hit` | const | 816, 12 | 329, 7 |
| `hit` | const | 816, 12 | 405, 8 |
| `jolt` | function | 798, 12 | 405, 8 |
| `busy` | const | 540, 9 | 415, 8 |
| `aim` | function | 770, 12 | 415, 8 |
| `begin` | function | 776, 12 | 415, 8 |
| `close` | function | 790, 12 | 415, 8 |
| `busy` | const | 540, 9 | 443, 8 |
| `ability` | const | 1014, 13 | 594, 10 |
| `aim` | function | 770, 12 | 594, 10 |
| `begin` | function | 776, 12 | 594, 10 |
| `close` | function | 790, 12 | 594, 10 |
| `attempt` | const | 1014, 13 | 838, 12 |
| `attempt` | const | 1014, 13 | 843, 12 |

18 forward references, 7 of them to a `const` or `let` (in the temporal dead zone until their line runs)

## 7. The riskiest couplings

Ranked by how likely a "rename only" commit changes behaviour without tsc noticing. Numbers are from the tables above.

1. **`tick()` order (section 16, G8.6).** Section 16 is `loop()` and `tick()`; `tick()` alone is lines 1422–1651 (230 lines). The section reads names from 15 other sections plus the module constants, reads 29 and writes 20 fields of `S`, and writes `let` bindings of sections 4, 5 and 11 (`trauma`, `recovery`, `held`, `hold`, `speed`, `wasBusy`, `autoChain`, `flashFrame`, `stageFlashOn`). The calls into `step()`, `flush()`, `boss.update()`, `summon()`, `animate()`, `view()`, `draw()` and `render()` happen in a fixed order inside one frame; the plan's rule stands: run `golden.mjs` right after G8.6, before anything else.
2. **Section 5's 23 `let` bindings becoming fields of `In`, `Mv` (G7.3).** All 23 are written outside section 5. Most written: `held` by 5 other sections (7, 8, 9, 14, 16), `spin` by 5 (7, 8, 9, 12, 13), `hold` and `wasBusy` by 3, `slowmo` by 3 (10, 18, 20). A closure that keeps reading a local copy after the move goes stale silently. The ctx objects themselves are safe: `combat()`, `skills()`, `bossCutsceneDirector()`, `team()` and `mount()` get 0 `let` bindings by value (section 5 table); they reach the state through `S`, functions and objects.
3. **Camera state split across G7.2 and G8.4.** `trauma` (section 4) is written by sections 9, 12, 15, 16 and 20; `yaw` and `pitch` by 9, 10, 14 and 15. `clock` (section 15, `view()`'s shake time) is written only by the Studio host's `settle()` (section 20, `trauma = clock = 0`), which is what makes a replay shake at the same phase every run. G7.2 moves `trauma`, `yaw`, `pitch` to src/core/camera-rig.ts while `view()` and `clock` stay in `src/main.ts` until G8.4: `settle()` must keep resetting both, through one object.
4. **Forward references (18, 7 of them to a `const`).** The boss host (line 329) and `team()` (line 405) close over `hit`, declared at line 816 by `combat()`; `swap()` and `debugQ()` over `busy` (line 540); `preview()` over `ability` and `press()`/`flush()` over `attempt` (line 1014, `skills()`). They work because the closures run after start-up. Split into modules, the construction order in fight/runtime.ts must keep `combat()` and `skills()` built before the first frame, and no module may read these at import time.
5. **Shared scratch vectors.** `a`, `b`, `tmp` (section 3) are used by sections 12, 13, 16 (`a`), 12, 13 (`b`) and 12, 13, 15, 20 (`tmp`) and passed into `combat()` (32 members) and `skills()` (24 members). A module that makes its own scratch vector is equivalent only where each use writes before it reads; check per function when G8.5 and G8.6 move them.
6. **Values the Studio and QA hooks read live.** `__qa.frame()` (section 18) reads `serial`, `gaitP`, `speed` (section 5) and `heroDt` (section 16) at call time; `__qingQA.setRate`, the host's `rate()` and the inspector all write `slowmo`, which `loop()` reads; `unseen` (section 6) is written only by `sceneSeek()` (section 19) and read by `tick()`; `last` (section 16) is written once by the warm-up (section 17) and `studioFill` (section 17) is read by the host (section 20). G7.1, G7.4, G7.5 and G7.6 each need these through an object or a getter, not a copied value.
7. **Page flags read everywhere.** `studioPage`, `devTools`, `query` (section 6) and `withRin` (section 1) are read by sections 6, 8, 9, 14, 16, 17, 18 and 20. G6 removes `studio`, `devTools` and their classes; `withRin` moves to src/core/items.ts in G9b.

What is safe: `S` is one object passed by reference (323 lines touch it), so the sections that read or write its fields can move without change; sections 0 to 2 read nothing from later sections.

## 8. Plan figures checked today

- `src/main.ts` is 2 067 lines (the plan, written earlier, says 2 145). G7's "at most 1 500 lines": the sections G7 moves (4, 5, 6, 17, 18, 19, 20) are 25 + 40 + 66 + 92 + 43 + 42 + 234 = 542 lines, which leaves 1 525 before the new import and call lines, and before G6 removes the Anim Inspector and audio panel (sections 10 and 11, 197 lines, of which `preview()`, lines 594–670, stays until G8.4). A projection, not a measurement.
- `grep -c 'studio-[0-9]' src/main.ts` is 33 (the plan says 34; G7's limit is 12); 27 of them are in the ranges G7 moves, 6 stay (lines 1166, 1317, 1406, 1424, 1469, 1606: the hook call sites).
- `__qa` has 16 keys (section 18), as the plan's `QaHandle` expects; `__qingQA` has 10.
- The `StudioHost` object passed to `mount()` has 35 members; the boss host object 26.
- G8's HUD work: 41 lines call `$(`, on 23 distinct ids (`hud` 9 times, `bars` 6); 6 `addEventListener` calls, all in section 14 except the panel click in section 11.

## 9. Golden frames around the carve

The plan asks for golden frames before G7, G8 and G10 (section 4, "Ảnh mốc cho vòng không đổi hành vi"). `tools/studio/golden.mjs` makes them on a build, headless and muted, at 1366x768:

- every VFX entry of Rin (10), Qingxiao (12), Suhsin (4) and the Tacet Construct (2), read from the rows of the VFX drawer, each played from rest through the Studio's own baseline capture (`__studio.compare.save`: `src/studio/compare.ts` over `src/studio/replay.ts`, Math.random seeded, 1/60 s a frame, held at steps 15, 30, 45, 60) and read back at 320x180 from the page's IndexedDB;
- each of the four cutscenes sought to 1/3 and 2/3 of its length, with the same seed, read back the same way after 30 frames.

That is 28 × 4 + 4 × 2 = 120 frames, written as lossless PNG to `work/<name>/golden/` with a golden.json index. With `--compare work/<old>` it reads the old frames before writing and reports per frame the share of pixels whose largest channel difference is above 8/255 (the metric of `replay.ts`), exiting 1 when one is above 0.02, the bar `tests/studio-lab.mjs` part `compare` sets for a move against its own baseline. A build compared with itself keeps what differed per frame in noise.json (the largest over every such run), and a later comparison against that build judges each frame on max(0.02, 2 × noise + 0.002), the rule of `tests/studio-lab.mjs` part `replay`.

Measured on a build of `258cd67` (`work/studio-g7-prep`), three runs in a row inside the lock, 116–119 s each:

| Run | Result |
|---|---|
| A, export | 120 frames, exit 0 |
| B, against A, flat 0.02 | 58 identical, 62 changed, worst 0.863; 28 above 0.02: all 16 Suhsin frames (0.037–0.264), the construct's `dodge` (0.022–0.050) and all 8 cutscene frames (0.088–0.863). Every Rin and Qingxiao frame at or below 0.0013 |
| C, against B, noise bar from B | 61 identical, 59 changed, worst 0.787; 4 above their bar: the construct's `parry` (0.055–0.065), which had matched in B |

After two self-comparisons noise.json marks 32 frames noisier than 0.02: Suhsin's 16, the construct's 8 and the 8 cutscene frames; the 88 Rin and Qingxiao frames stay at or below 0.0013. The noisy ones most likely come from state the Studio advances in real time between entries: boss entries skip the `settle()` that resets the fight and the camera's shake clock, and a cutscene's shake runs on `clock`, the time since the last `settle()`. A seek that starts each scene again did not change that. An earlier pair of runs also saw Rin `E` step 15 at 0.054 and Qingxiao `Q` at 0.029 once (the known replay flake, see the Qingxiao R entry in `STUDIO_LOOP_LOG.md`). So for G7 and G8, only the 88 character frames are a sharp check; the boss and cutscene frames catch only large changes until the Studio settles them too (a `src/` change, left for a later loop).

How G7 and G8 use it, inside `tools/test/locked.sh`:

```sh
node tools/studio/golden.mjs work/<before>                          # once, on the build before the commit
node tools/studio/golden.mjs work/<before> --compare work/<before>  # twice: records the noise floor in noise.json
node tools/studio/golden.mjs work/<after> --compare work/<before>   # after each commit; exit 1 = look at the frames named
```

## Appendix: one row per statement

Output of `node tools/studio/main-inventory.mjs --statements` on `258cd67`. "Sec." is the section id of section 2; the destination is the section's unless the statement declares a name the plan sends elsewhere (`jolt`, `begin`, `close`, `preview`, `fill`, `opponent`, …; the list is `DEST` in the script). The plan asks G7 commit 0 to log this table; it adds up to `wc -l src/main.ts`.

| Lines | n | Sec. | Statement | Destination |
|---|---|---|---|---|
| 1–1 | 1 | 0 | `import { freeLook } from './freelook';` | split among the new modules · G8 |
| 2–2 | 1 | 0 | `import { mode as control } from "./studio/arenas/mode";` | split among the new modules · G8 |
| 3–3 | 1 | 0 | `import { goldenGait,combo,eclipseCombo,contactPhase,takes,takeFor,mode as rinMode } from "` | split among the new modules · G8 |
| 4–4 | 1 | 0 | `import { KIT, RECALL, ECLIPSE, DIAL } from "./rin04/kit";` | split among the new modules · G8 |
| 5–5 | 1 | 0 | `import "./style.css";` | split among the new modules · G8 |
| 6–6 | 1 | 0 | `import {expressionClock} from "./portrait"` | split among the new modules · G8 |
| 7–7 | 1 | 0 | `import * as T from "three";` | split among the new modules · G8 |
| 8–8 | 1 | 0 | `import { impactKit } from "./impact";` | split among the new modules · G8 |
| 9–9 | 1 | 0 | `import {roster} from './roster'` | split among the new modules · G8 |
| 10–10 | 1 | 0 | `import {team} from './team'` | split among the new modules · G8 |
| 11–11 | 1 | 0 | `import {stringblade} from './stringblade'` | split among the new modules · G8 |
| 12–12 | 1 | 0 | `import { type FightState, type Action, BUFFER } from "./fightstate";` | split among the new modules · G8 |
| 13–13 | 1 | 0 | `const staged = new Set<Pose>(["Intro_Draw","Phase2_Brace","Clash_Finisher","Victory_Sheath` | split among the new modules · G8 |
| 14–14 | 1 | 0 | `import { skills } from "./skills";` | fight/runtime.ts · G8.6 |
| 15–15 | 1 | 0 | `import { combat } from "./combat";` | split among the new modules · G8 |
| 16–16 | 1 | 0 | `import { renderer } from "./render";` | split among the new modules · G8 |
| 17–27 | 11 | 0 | `import {` | split among the new modules · G8 |
| 28–28 | 1 | 0 | `import { havoc, SPARK, EMBER, INK } from "./havoc";` | split among the new modules · G8 |
| 29–29 | 1 | 0 | `import { world } from "./world";` | split among the new modules · G8 |
| 30–30 | 1 | 0 | `import { effects } from "./fx";` | split among the new modules · G8 |
| 31–31 | 1 | 0 | `import { theme, cycle } from "./theme";` | split among the new modules · G8 |
| 32–40 | 9 | 0 | `import {` | split among the new modules · G8 |
| 41–51 | 11 | 0 | `import {` | split among the new modules · G8 |
| 52–54 | 3 | 0 | `const V = T.Vector3,` | split among the new modules · G8 |
| 55–56 | 2 | 0 | `const clamp = T.MathUtils.clamp,` | split among the new modules · G8 |
| 57–57 | 1 | 0 | `import { Spring, Recoil } from "./motion";` | split among the new modules · G8 |
| 58–58 | 1 | 0 | `import { frequencyRing } from "./parry";` | split among the new modules · G8 |
| 59–59 | 1 | 0 | `import { disturb } from "./grove";` | split among the new modules · G8 |
| 60–60 | 1 | 0 | `import { cutsceneDirector, heroLights } from "./cutscene";` | split among the new modules · G8 |
| 61–61 | 1 | 0 | `import { bossCutsceneDirector, type SceneName } from "./boss";` | split among the new modules · G8 |
| 62–62 | 1 | 0 | `import { foxBoss, type BossKind } from "./foxboss";` | split among the new modules · G8 |
| 63–63 | 1 | 0 | `import { warmAudio } from "./sound";` | split among the new modules · G8 |
| 64–64 | 1 | 0 | `const turn = (a: number, b: number) => Math.atan2(sin(b - a), cos(b - a));` | split among the new modules · G8 |
| 65–67 | 3 | 0 | `const ARENA = 12.8,` | split among the new modules · G8 |
| 68–68 | 1 | 21 | `async function start() {` | src/boot.ts · G8.7 |
| 69–75 | 7 | 1 | `const devPage =` | src/boot.ts · G8.7 |
| 76–78 | 3 | 1 | `const withRin =` | src/boot.ts · G8.7 |
| 79–79 | 1 | 1 | `const baking = warmAudio();` | src/boot.ts · G8.7 |
| 80–90 | 11 | 1 | `const {` | src/boot.ts · G8.7 |
| 91–113 | 23 | 1 | `const {` | src/boot.ts · G8.7 |
| 114–114 | 1 | 1 | `const expression=expressionClock()` | src/boot.ts · G8.7 |
| 115–115 | 1 | 1 | `const jadeRig=await stringblade(scene,hero,model,blade,fabricGroup,clips,expression)` | src/boot.ts · G8.7 |
| 116–116 | 1 | 1 | `const preWorld = new Set(scene.children);` | src/boot.ts · G8.7 |
| 117–117 | 1 | 1 | `const environment = await world(scene, device, hero.position);` | src/boot.ts · G8.7 |
| 118–119 | 2 | 1 | `const toriiStage = scene.children.filter((o) => !preWorld.has(o));` | src/boot.ts · G8.7 |
| 120–120 | 1 | 1 | `const fx = effects(scene, hilt, tip);` | src/boot.ts · G8.7 |
| 121–121 | 1 | 1 | `const vfx = havoc(scene);` | src/boot.ts · G8.7 |
| 122–127 | 6 | 1 | `const fox = await foxBoss(scene, enemy, vfx).catch((e) => {` | src/boot.ts · G8.7 |
| 128–128 | 1 | 1 | `const kit = await impactKit(scene, distortion, camera);` | src/boot.ts · G8.7 |
| 129–174 | 46 | 2 | `const S: FightState = {` | fight/runtime.ts · G8.6 |
| 175–175 | 1 | 2 | `const stopFor = (name: string) => name === "Clash_Finisher" ? 0.14 : 0.07;` | fight/runtime.ts · G8.6 |
| 176–180 | 5 | 3 | `const director = cutsceneDirector({ floor: FLOOR, radius: ARENA }),` | fight/fight.ts · G8.4 |
| 181–181 | 1 | 3 | `await director.load("/assets/cinematics.glb");` | fight/fight.ts · G8.4 |
| 182–184 | 3 | 3 | `const pos = hero.position,` | fight/runtime.ts · G8.6 |
| 185–196 | 12 | 3 | `const right = new V(),` | fight/runtime.ts · G8.6 |
| 197–198 | 2 | 4 | `const { telegraph, phase, mode } = frequencyRing();` | fight/runtime.ts · G8.6 |
| 199–199 | 1 | 4 | `let recovery = 1;` | fight/runtime.ts · G8.6 |
| 200–209 | 10 | 4 | `const azimuth = new Spring(0.435),` | src/core/camera-rig.ts · G7.2 |
| 210–213 | 4 | 4 | `const kickX = new Recoil(820, 21),` | src/core/camera-rig.ts · G7.2 |
| 214–214 | 1 | 4 | `let trauma = 0;` | src/core/camera-rig.ts · G7.2 |
| 215–215 | 1 | 4 | `let bufferLeft = 0;` | fight/flags.ts · G7.3 |
| 216–216 | 1 | 4 | `scene.add(telegraph);` | src/core/camera-rig.ts · G7.2 |
| 217–217 | 1 | 4 | `const warnLight = new T.PointLight(0xff1421, 0, 5);` | fight/runtime.ts · G8.6 |
| 218–218 | 1 | 4 | `scene.add(warnLight);` | src/core/camera-rig.ts · G7.2 |
| 219–221 | 3 | 4 | `let yaw = 0.435,` | src/core/camera-rig.ts · G7.2 |
| 222–223 | 2 | 5 | `let hold = 0,` | fight/flags.ts · G7.3 |
| 224–225 | 2 | 5 | `let spin = 0;` | fight/flags.ts · G7.3 |
| 226–230 | 5 | 5 | `let warpSerial = -1,` | fight/flags.ts · G7.3 |
| 231–235 | 5 | 5 | `function warpTime() {` | fight/flags.ts · G7.3 |
| 236–236 | 1 | 5 | `let flashFrame = false;` | fight/flags.ts · G7.3 |
| 237–247 | 11 | 5 | `let serial = 0,` | fight/flags.ts · G7.3 |
| 248–251 | 4 | 5 | `const orbit = new Spring(3.05),` | fight/flags.ts · G7.3 |
| 252–258 | 7 | 5 | `let inspecting = false,` | deleted · G6 |
| 259–261 | 3 | 5 | `let delayed = false,` | fight/flags.ts · G7.3 |
| 262–265 | 4 | 6 | `const focus = new V(),` | src/core/camera-rig.ts · G8.4 |
| 266–267 | 2 | 6 | `const gameView = { eye, look: focus, fov: 52 };` | src/core/camera-rig.ts · G8.4 |
| 268–270 | 3 | 6 | `const query = new URLSearchParams(location.search);` | src/boot.ts · G8.7 |
| 271–275 | 5 | 6 | `const studioPage = /^\/studio(\/\|$)/.test(location.pathname),` | src/boot.ts · G8.7 |
| 276–276 | 1 | 6 | `document.documentElement.classList.toggle("studio", studio);` | fight/studio-ctl.ts · G7.1 |
| 277–277 | 1 | 6 | `document.documentElement.classList.toggle("solo", !withRin);` | fight/studio-ctl.ts · G7.1 |
| 278–278 | 1 | 6 | `document.documentElement.classList.toggle("dev-tools", devTools);` | fight/studio-ctl.ts · G7.1 |
| 279–302 | 24 | 6 | `const studioCtl = {` | fight/studio-ctl.ts · G7.1 |
| 303–304 | 2 | 6 | `let unseen = false;` | fight/studio-ctl.ts · G7.1 |
| 305–306 | 2 | 6 | `const studioBefore = (raw: number) => (studioCtl.each ? studioCtl.each(raw) : raw);` | fight/studio-ctl.ts · G7.1 |
| 307–310 | 4 | 6 | `const studioTick = (real: number) => {` | fight/studio-ctl.ts · G7.1 |
| 311–323 | 13 | 6 | `function studioHold(dt: number) {` | fight/studio-ctl.ts · G7.1 |
| 324–327 | 4 | 6 | `const studioHide = () => {` | fight/studio-ctl.ts · G7.1 |
| 328–404 | 77 | 7 | `const boss = bossCutsceneDirector(` | fight/fight.ts · G8.4 |
| 405–412 | 8 | 8 | `const party=team(scene,camera,hero,target,kit,vfx,jadeRig,` | fight/runtime.ts · G8.6 |
| 413–413 | 1 | 8 | `const squad=party.s` | hud/hud.ts · G8.2 |
| 414–414 | 1 | 8 | `const showRoster=roster(party,[withRin?jadeRig.portrait(device,0):null,jadeRig.portrait(de` | hud/hud.ts · G8.2 |
| 415–442 | 28 | 8 | `function swap(index: number) {` | fight/runtime.ts · G8.6 |
| 443–447 | 5 | 8 | `function debugQ(run:()=>void){` | fight/studio-host.ts · G7.5 |
| 448–449 | 2 | 8 | `type Fill = "qing" \| "forte" \| "fly" \| "intro" \| "energy";` | fight/runtime.ts · G8.6 |
| 450–456 | 7 | 8 | `function fill(what: Fill) {` | fight/studio-host.ts · G7.5 |
| 457–457 | 1 | 8 | `$('toQing').onclick=()=>fill("qing")` | fight/runtime.ts · G8.6 |
| 458–458 | 1 | 8 | `$('fillForte').onclick=()=>fill("forte")` | fight/runtime.ts · G8.6 |
| 459–459 | 1 | 8 | `$('fly').onclick=()=>fill("fly")` | fight/runtime.ts · G8.6 |
| 460–460 | 1 | 8 | `$('fillIntro').onclick=()=>fill("intro")` | fight/runtime.ts · G8.6 |
| 461–461 | 1 | 8 | `$('fillEnergy').onclick=()=>fill("energy")` | fight/runtime.ts · G8.6 |
| 462–520 | 59 | 9 | `function reset() {` | fight/runtime.ts · G8.6 |
| 521–521 | 1 | 9 | `reset();` | fight/runtime.ts · G8.6 |
| 522–528 | 7 | 9 | `function toggleTest() {` | fight/runtime.ts · G8.6 |
| 529–538 | 10 | 9 | `function help() {` | deleted · G6 |
| 539–540 | 2 | 9 | `const busy = () => boss.capturing();` | fight/runtime.ts · G8.6 |
| 541–543 | 3 | 9 | `function cutscene(name: SceneName) {` | fight/fight.ts · G8.4 |
| 544–550 | 7 | 9 | `for (const el of document.querySelectorAll<HTMLElement>("[data-boss]"))` | fight/runtime.ts · G8.6 |
| 551–551 | 1 | 9 | `if (fox && query.get("boss") === "fox") fox.select("fox");` | fight/runtime.ts · G8.6 |
| 552–569 | 18 | 9 | `function opponent(kind: "dummy" \| "tacet" \| "fox" \| null) {` | fight/studio-host.ts · G7.5 |
| 570–576 | 7 | 10 | `function inspect(on = !inspecting) {` | deleted · G6 |
| 577–593 | 17 | 10 | `function script(dt: number) {` | deleted · G6 |
| 594–670 | 77 | 10 | `function preview(kind: string) {` | fight/fight.ts · G8.4 |
| 671–671 | 1 | 10 | `$("inspect").onclick = () => inspect();` | deleted · G6 |
| 672–677 | 6 | 10 | `for (const el of document.querySelectorAll<HTMLElement>("[data-rate]"))` | deleted · G6 |
| 678–679 | 2 | 10 | `for (const el of document.querySelectorAll<HTMLElement>("[data-clip]"))` | deleted · G6 |
| 680–680 | 1 | 10 | `$("test").onclick = toggleTest;` | deleted · G6 |
| 681–684 | 4 | 10 | `$("reset").onclick = () => {` | deleted · G6 |
| 685–688 | 4 | 10 | `$("theme").onclick = () => {` | deleted · G6 |
| 689–689 | 1 | 10 | `colors();` | deleted · G6 |
| 690–693 | 4 | 10 | `$("mute").onclick = () => {` | deleted · G6 |
| 694–695 | 2 | 11 | `const DISPLAY_KEY = "vesper_display_v1";` | src/core/audio-ui.ts · G6 |
| 696–696 | 1 | 11 | `const display = { reduceFlash: false };` | src/core/audio-ui.ts · G6 |
| 697–699 | 3 | 11 | `try {` | src/core/audio-ui.ts · G6 |
| 700–700 | 1 | 11 | `const reduceBox = document.getElementById("reduceFlash") as HTMLInputElement \| null;` | src/core/audio-ui.ts · G6 |
| 701–707 | 7 | 11 | `if (reduceBox) {` | src/core/audio-ui.ts · G6 |
| 708–709 | 2 | 11 | `const flashTimes: number[] = [];` | src/core/audio-ui.ts · G6 |
| 710–710 | 1 | 11 | `let stageFlashOn = false;` | src/core/audio-ui.ts · G6 |
| 711–716 | 6 | 11 | `function allowFlash(now: number) {` | src/core/audio-ui.ts · G6 |
| 717–717 | 1 | 11 | `const stageScreen = { dim: 1, flash: [0, 0, 0] as [number, number, number], invert: 0, blu` | fight/runtime.ts · G8.6 |
| 718–718 | 1 | 11 | `const blurAtScreen = new V();` | fight/runtime.ts · G8.6 |
| 719–720 | 2 | 11 | `const volMaster = $("volMaster") as HTMLInputElement;` | src/core/audio-ui.ts · G6 |
| 721–721 | 1 | 11 | `const volSfx = $("volSfx") as HTMLInputElement;` | src/core/audio-ui.ts · G6 |
| 722–722 | 1 | 11 | `const volMasterVal = $("volMasterVal");` | src/core/audio-ui.ts · G6 |
| 723–723 | 1 | 11 | `const volSfxVal = $("volSfxVal");` | src/core/audio-ui.ts · G6 |
| 724–724 | 1 | 11 | `const audioMuteBtn = $("audioMuteBtn");` | src/core/audio-ui.ts · G6 |
| 725–725 | 1 | 11 | `const audioMeta = $("audioMeta");` | src/core/audio-ui.ts · G6 |
| 726–726 | 1 | 11 | `let lastAudioSummary = "";` | src/core/audio-ui.ts · G6 |
| 727–727 | 1 | 11 | `let lastAudioMuted = !muted;` | src/core/audio-ui.ts · G6 |
| 728–747 | 20 | 11 | `combatAudio.subscribe((st, info) => {` | src/core/audio-ui.ts · G6 |
| 748–751 | 4 | 11 | `volMaster.oninput = () => {` | src/core/audio-ui.ts · G6 |
| 752–755 | 4 | 11 | `volSfx.oninput = () => {` | src/core/audio-ui.ts · G6 |
| 756–759 | 4 | 11 | `audioMuteBtn.onclick = () => {` | src/core/audio-ui.ts · G6 |
| 760–765 | 6 | 11 | `$("panel").addEventListener("click", (e) => {` | src/core/audio-ui.ts · G6 |
| 766–766 | 1 | 11 | `$("controls").querySelector("button")!.onclick = $("help").onclick = help;` | src/core/audio-ui.ts · G6 |
| 767–769 | 3 | 12 | `function distance() {` | fight/runtime.ts · G8.6 |
| 770–774 | 5 | 12 | `function aim() {` | fight/runtime.ts · G8.6 |
| 775–788 | 14 | 12 | `function begin(name: Pose, scale = 1) {` | fight/rin.ts · G8.5 |
| 789–794 | 6 | 12 | `function close(name: Pose, stop: number, most: number) {` | fight/rin.ts · G8.5 |
| 795–796 | 2 | 12 | `const camRight = new V(),` | fight/runtime.ts · G8.6 |
| 797–804 | 8 | 12 | `function jolt(weight: number, sx = 0, sy = -1) {` | src/core/camera-rig.ts · G7.2 |
| 805–812 | 8 | 12 | `function screen(dir: T.Vector3, out: { x: number; y: number }) {` | fight/runtime.ts · G8.6 |
| 813–813 | 1 | 12 | `const push = { x: 0, y: 0 };` | fight/runtime.ts · G8.6 |
| 814–814 | 1 | 12 | `const warning = () => S.test && !S.broken && S.life > 0 && S.attackTime > 2.25;` | fight/runtime.ts · G8.6 |
| 815–816 | 2 | 12 | `const { hit, parried, defend } = combat({ S, boss, party, impact, target, fx, spray, kit, ` | fight/runtime.ts · G8.6 |
| 817–828 | 12 | 12 | `function spray(n: number, heavy = false) {` | fight/runtime.ts · G8.6 |
| 829–837 | 9 | 12 | `function across(turn: number, out = a) {` | fight/runtime.ts · G8.6 |
| 838–842 | 5 | 12 | `function press(a: Action) {` | fight/runtime.ts · G8.6 |
| 843–849 | 7 | 12 | `function flush(real: number) {` | fight/runtime.ts · G8.6 |
| 850–850 | 1 | 12 | `bind((k) => press(k));` | fight/runtime.ts · G8.6 |
| 851–854 | 4 | 12 | `function nextAttack() {` | fight/runtime.ts · G8.6 |
| 855–903 | 49 | 13 | `function fire(event: ClipEvent) {` | fight/rin.ts · G8.5 |
| 904–921 | 18 | 13 | `function recallTick() {` | fight/rin.ts · G8.5 |
| 922–930 | 9 | 13 | `const damage: Partial<Record<Pose, [damage: number, guard: number, range: number, hitStop:` | fight/rin.ts · G8.5 |
| 931–933 | 3 | 13 | `function jump() {` | fight/rin.ts · G8.5 |
| 934–934 | 1 | 13 | `const VIOLET="#7a3cff";` | fight/rin.ts · G8.5 |
| 935–1013 | 79 | 13 | `function summon(dt: number) {` | fight/rin.ts · G8.5 |
| 1014–1014 | 1 | 13 | `const { ability, melee, attempt } = skills({ S, warning, distance, aim, begin, close, fx, ` | fight/runtime.ts · G8.6 |
| 1015–1132 | 118 | 13 | `function step(dt: number) {` | fight/rin.ts · G8.5 |
| 1133–1135 | 3 | 14 | `const uncaptured = () => studioPage && !control.captured;` | fight/input.ts · G8.3 |
| 1136–1139 | 4 | 14 | `control.on(() => {` | fight/input.ts · G8.3 |
| 1140–1176 | 37 | 14 | `window.addEventListener("keydown", (e) => {` | fight/input.ts · G8.3 |
| 1177–1177 | 1 | 14 | `window.addEventListener("keyup", (e) => keys.delete(e.code));` | fight/input.ts · G8.3 |
| 1178–1181 | 4 | 14 | `window.addEventListener("blur", () => {` | fight/input.ts · G8.3 |
| 1182–1182 | 1 | 14 | `window.addEventListener("pointerdown", unlock, true);` | fight/input.ts · G8.3 |
| 1183–1183 | 1 | 14 | `canvas.oncontextmenu = (e) => e.preventDefault();` | fight/input.ts · G8.3 |
| 1184–1192 | 9 | 14 | `canvas.addEventListener(` | fight/input.ts · G8.3 |
| 1193–1203 | 11 | 14 | `const look = freeLook({` | fight/input.ts · G8.3 |
| 1204–1221 | 18 | 14 | `canvas.onpointerdown = (e) => {` | fight/input.ts · G8.3 |
| 1222–1228 | 7 | 14 | `canvas.onpointerup = (e) => {` | fight/input.ts · G8.3 |
| 1229–1234 | 6 | 14 | `canvas.onpointermove = (e) => {` | fight/input.ts · G8.3 |
| 1235–1242 | 8 | 15 | `let arm = 4.25,` | src/core/camera-rig.ts · G8.4 |
| 1243–1244 | 2 | 15 | `const tall = () => camera.aspect < 1;` | src/core/camera-rig.ts · G8.4 |
| 1245–1390 | 146 | 15 | `function view(dt: number, p: number, heroDt: number) {` | src/core/camera-rig.ts · G8.4 |
| 1391–1393 | 3 | 16 | `const rate = Number(new URLSearchParams(location.search).get("rate")) \|\| 1;` | fight/runtime.ts · G8.6 |
| 1394–1397 | 4 | 16 | `let last = performance.now(),` | fight/runtime.ts · G8.6 |
| 1398–1398 | 1 | 16 | `view(0, 0, 0);` | fight/runtime.ts · G8.6 |
| 1399–1418 | 20 | 16 | `function loop(now: number) {` | fight/runtime.ts · G8.6 |
| 1419–1421 | 3 | 16 | `let heroDt = 0;` | fight/flags.ts · G7.3 |
| 1422–1651 | 230 | 16 | `function tick(raw: number) {` | fight/runtime.ts · G8.6 |
| 1652–1653 | 2 | 17 | `Object.keys(takes).forEach((name,i)=>animate(.2,name as Pose,-2-i,.5,0,0,false));` | src/core/warm.ts · G7.6 |
| 1654–1655 | 2 | 17 | `for (let i = 0; i < 24; i++)` | src/core/warm.ts · G7.6 |
| 1656–1656 | 1 | 17 | `telegraph.visible = true;` | src/core/warm.ts · G7.6 |
| 1657–1659 | 3 | 17 | `const studioFill = studioPage ? new T.DirectionalLight(0xf4f6ff, 0) : null;` | src/core/warm.ts · G7.6 |
| 1660–1663 | 4 | 17 | `if (studioFill) {` | src/core/warm.ts · G7.6 |
| 1664–1664 | 1 | 17 | `party.warm(true)` | src/core/warm.ts · G7.6 |
| 1665–1665 | 1 | 17 | `kit.warm(true, hilt, tipNow);` | src/core/warm.ts · G7.6 |
| 1666–1666 | 1 | 17 | `warm(true);` | src/core/warm.ts · G7.6 |
| 1667–1667 | 1 | 17 | `fox?.warm(true);` | src/core/warm.ts · G7.6 |
| 1668–1668 | 1 | 17 | `vfx.warm(true);` | src/core/warm.ts · G7.6 |
| 1669–1669 | 1 | 17 | `fx.warm(true);` | src/core/warm.ts · G7.6 |
| 1670–1670 | 1 | 17 | `environment(0, 0, 4.25);` | src/core/warm.ts · G7.6 |
| 1671–1671 | 1 | 17 | `fx.update(0.04, camera, true);` | src/core/warm.ts · G7.6 |
| 1672–1672 | 1 | 17 | `await document.fonts.load("italic bold 28px Georgia", "1234567890");` | src/core/warm.ts · G7.6 |
| 1673–1673 | 1 | 17 | `await Promise.all([warmup(), baking]);` | src/core/warm.ts · G7.6 |
| 1674–1681 | 8 | 17 | `const settle = async (n: number) => {` | src/core/warm.ts · G7.6 |
| 1682–1682 | 1 | 17 | `$("hud").classList.add("cinematic");` | src/core/warm.ts · G7.6 |
| 1683–1686 | 4 | 17 | `boss.warm(true);` | src/core/warm.ts · G7.6 |
| 1687–1687 | 1 | 17 | `$("bars").classList.add("skippable");` | src/core/warm.ts · G7.6 |
| 1688–1688 | 1 | 17 | `$("bars").style.setProperty("--bars", "6vh");` | src/core/warm.ts · G7.6 |
| 1689–1689 | 1 | 17 | `puppet.dissolve = 0.5;` | src/core/warm.ts · G7.6 |
| 1690–1690 | 1 | 17 | `puppet.cracks = puppet.weight = 1;` | src/core/warm.ts · G7.6 |
| 1691–1691 | 1 | 17 | `animate(0, "Idle_Graceful", -1, 0, 0, 0, false);` | src/core/warm.ts · G7.6 |
| 1692–1692 | 1 | 17 | `environment(0, 0.3, 4.25, 0.6);` | src/core/warm.ts · G7.6 |
| 1693–1693 | 1 | 17 | `render(0, 0.3);` | src/core/warm.ts · G7.6 |
| 1694–1694 | 1 | 17 | `await settle(3);` | src/core/warm.ts · G7.6 |
| 1695–1695 | 1 | 17 | `$("hud").classList.replace("cinematic", "reveal");` | src/core/warm.ts · G7.6 |
| 1696–1696 | 1 | 17 | `await settle(3);` | src/core/warm.ts · G7.6 |
| 1697–1697 | 1 | 17 | `$("hud").classList.remove("reveal");` | src/core/warm.ts · G7.6 |
| 1698–1698 | 1 | 17 | `boss.warm(false);` | src/core/warm.ts · G7.6 |
| 1699–1699 | 1 | 17 | `$("bars").classList.remove("skippable");` | src/core/warm.ts · G7.6 |
| 1700–1700 | 1 | 17 | `$("bars").style.setProperty("--bars", "0vh");` | src/core/warm.ts · G7.6 |
| 1701–1701 | 1 | 17 | `boss.reset();` | src/core/warm.ts · G7.6 |
| 1702–1702 | 1 | 17 | `environment(0, 0, 4.25, 0);` | src/core/warm.ts · G7.6 |
| 1703–1703 | 1 | 17 | `fx.update(0.04, camera, true);` | src/core/warm.ts · G7.6 |
| 1704–1707 | 4 | 17 | `camera.fov = 80;` | src/core/warm.ts · G7.6 |
| 1708–1708 | 1 | 17 | `camera.updateProjectionMatrix();` | src/core/warm.ts · G7.6 |
| 1709–1720 | 12 | 17 | `for (let i = 0; i < 8; i++) {` | src/core/warm.ts · G7.6 |
| 1721–1721 | 1 | 17 | `view(0, 0, 0);` | src/core/warm.ts · G7.6 |
| 1722–1722 | 1 | 17 | `render(1, 1, 1, 1);` | src/core/warm.ts · G7.6 |
| 1723–1723 | 1 | 17 | `render(1, 1, 1);` | src/core/warm.ts · G7.6 |
| 1724–1724 | 1 | 17 | `await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));` | src/core/warm.ts · G7.6 |
| 1725–1725 | 1 | 17 | `telegraph.visible = false;` | src/core/warm.ts · G7.6 |
| 1726–1726 | 1 | 17 | `party.warm(false)` | src/core/warm.ts · G7.6 |
| 1727–1727 | 1 | 17 | `kit.warm(false, hilt, tipNow);` | src/core/warm.ts · G7.6 |
| 1728–1728 | 1 | 17 | `warm(false);` | src/core/warm.ts · G7.6 |
| 1729–1729 | 1 | 17 | `fox?.warm(false);` | src/core/warm.ts · G7.6 |
| 1730–1730 | 1 | 17 | `vfx.warm(false);` | src/core/warm.ts · G7.6 |
| 1731–1731 | 1 | 17 | `fx.warm(false);` | src/core/warm.ts · G7.6 |
| 1732–1732 | 1 | 17 | `render(0, 0);` | src/core/warm.ts · G7.6 |
| 1733–1735 | 3 | 17 | `const gl=device.getContext() as WebGL2RenderingContext;` | src/core/warm.ts · G7.6 |
| 1736–1736 | 1 | 17 | `const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);` | src/core/warm.ts · G7.6 |
| 1737–1741 | 5 | 17 | `if(fence){` | src/core/warm.ts · G7.6 |
| 1742–1742 | 1 | 17 | `last = performance.now();` | src/core/warm.ts · G7.6 |
| 1743–1743 | 1 | 17 | `$("loading").remove();` | src/core/warm.ts · G7.6 |
| 1744–1769 | 26 | 18 | `if (new URLSearchParams(location.search).has("qa")) {` | qa.ts · G7.4 |
| 1770–1786 | 17 | 18 | `if (query.has("teamQA")) {` | qa.ts · G7.4 |
| 1787–1787 | 1 | 19 | `requestAnimationFrame(loop);` | fight/studio-host.ts · G7.5 |
| 1788–1788 | 1 | 19 | `canvas.dataset.ready = "true";` | fight/studio-host.ts · G7.5 |
| 1789–1791 | 3 | 19 | `let entrant = -1;` | fight/studio-host.ts · G7.5 |
| 1792–1802 | 11 | 19 | `function enterNow() {` | fight/studio-host.ts · G7.5 |
| 1803–1813 | 11 | 19 | `function sceneStart(name: string) {` | fight/studio-host.ts · G7.5 |
| 1814–1828 | 15 | 19 | `function sceneSeek(name: string, t: number) {` | fight/studio-host.ts · G7.5 |
| 1829–2062 | 234 | 20 | `if (studioPage)` | fight/studio-host.ts · G7.5 |
| 2063–2063 | 1 | 21 | `}` | src/boot.ts · G8.7 |
| 2064–2067 | 4 | 21 | `start().catch((e) => {` | src/boot.ts · G8.7 |

255 rows (218 statements of start()), 2067 lines; wc -l: 2067
