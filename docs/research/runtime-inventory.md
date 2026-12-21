# src/main.ts carve inventory (Studio v2, G7 and G8)

What src/main.ts holds, section by section, for the two loops that take it apart (`docs/roadmap.md`, "G7 · Tách src/main.ts, phần 1" and "G8 · … phần 2"). Measured again on 2026-12-19 on commit `9d2761f`, the start of loop G7, before its first change to the file: G6 had taken it from 2 064 to 1 884 lines (the pause card, the Anim Inspector and the audio panel left). The first version of this document, measured on `258cd67` with 2 067 lines, is in git history.

Destinations come from the plan's G7 and G8 file lists. They are written without backticks, since most of the files do not exist yet; a short form "fight/x.ts" means apps/studio/arenas/legacy-game-arena/fight/x.ts, "hud/hud.ts" and "qa.ts" the same folder. "G7.2" is G7 commit 2.

## 1. Commands

Every number below comes from one of these, run from the project root on `9d2761f`:

```sh
git show 9d2761f:src/main.ts | wc -l                                   # 1884
node tools/studio/main-inventory.mjs --at 9d2761f                # sections 2 to 6 of this document; exits 1 if the rows do not add up to wc -l
node tools/studio/main-inventory.mjs --at 9d2761f --statements   # the appendix: one row per top-level statement
node tools/studio/main-inventory.mjs --at 9d2761f --json         # the same as JSON
git show 9d2761f:src/main.ts | grep -c 'studio-[0-9]'                  # 31
git show 9d2761f:src/main.ts | grep -n 'studio-[0-9]' | awk -F: '($1>=193&&$1<=311)||($1>=1473&&$1<=1879){m++;next}{k++} END{print m, k}'   # 26 5
git show 9d2761f:src/main.ts | grep -c '\$('                           # 29
git show 9d2761f:src/main.ts | grep -o '\$(["'"'"'][A-Za-z]*' | sort -u | wc -l   # 14
git show 9d2761f:src/main.ts | grep -c 'addEventListener'              # 5
git show 9d2761f:src/main.ts | grep -c 'S\.'                           # 309
```

`tools/studio/main-inventory.mjs` parses the file with the TypeScript compiler. Each top-level statement of `start()` (and each statement of the module) is one row and owns the comments and blank lines above it, so the 225 rows add up to the 1 884 lines. A row belongs to the section whose first statement is the last one matched above it; the anchors were moved to the file as G6 left it (section 1 now starts at `const query`, section 10 at `preview()`, section 11 at `stageFlashOn`). A section "reads" a name only when it uses the binding declared in another section: parameters and locals that shadow a top-level name (`a` in `press(a)`, `dash` and `heroDt` in `view()`, `hold` in `fire()`) are resolved as locals. Imports are left out of the cross-section tables.

## 2. Sections

`start()` is one async function from line 67 to line 1880 with 186 top-level statements; the rest is 66 lines of imports and module constants, the function's header line and closing brace, and the 4-line error tail.

| Id | Section | Lines | n | Statements | Owns | Destination |
|---|---|---|---|---|---|---|
| 0 | Imports and module constants | 1–66 | 66 | 0 | imports, `staged`, `V`, `clamp`, `turn`, `ARENA`, `FLOOR` | split among the new modules · G8 |
| 1 | Page flags and stage load | 68–125 | 58 | 16 | `query`, `studioPage`, `withRin`, `audioUi()`, `renderer()`, `actors()`, `stringblade()`, `world()`, `effects()`, `havoc()`, `foxBoss()`, `impactKit()` | apps/studio/boot.ts · G8.7 |
| 2 | Fight state | 126–171 | 46 | 2 | `S` (the shape of `packages/runtime/fightstate.ts`), `stopFor` | fight/runtime.ts · G8.6 |
| 3 | Cutscene director, scratch vectors | 172–192 | 21 | 4 | `director`, `cut`, `keyLight`, `pos`, `target`, `keys`, 12 scratch vectors | fight/fight.ts · G8.4 |
| 4 | Camera springs, trauma, telegraph | 193–217 | 25 | 10 | `frequencyRing()`, `recovery`, 10 springs, 3 recoils, `trauma`, `bufferLeft`, `warnLight`, `yaw`, `pitch` | packages/core/camera-rig.ts · G7.2 |
| 5 | Input and motion variables | 218–254 | 37 | 9 | `hold`, `held`, `spin`, warp, `serial`, `cursor`, `moveScale`, `gaitP`, `walking`, gait, `slowmo`, `dodgeTurn`, `autoChain`, `delayed`, `dragging`, `speed` | fight/flags.ts · G7.3 |
| 6 | Studio control and hooks | 255–311 | 57 | 8 | `focus`, `eye`, `gameView`, `studioCtl`, `unseen`, `studioBefore`, `studioTick`, `studioHold`, `studioHide` | fight/studio-ctl.ts · G7.1 |
| 7 | Boss cutscene host | 312–388 | 77 | 1 | `boss` and its host object | fight/fight.ts · G8.4 |
| 8 | Party, roster, swap, fills | 389–445 | 57 | 12 | `party`, `squad`, `showRoster`, `swap()`, `debugQ()`, `fill()`, five panel buttons | fight/runtime.ts · G8.6 |
| 9 | Reset, test mode, opponent | 446–543 | 98 | 8 | `reset()`, `toggleTest()`, `busy`, `cutscene()`, boss selector, `opponent()` | fight/runtime.ts · G8.6 |
| 10 | Preview and panel buttons | 544–613 | 70 | 5 | `preview()`, the test, reset and theme buttons, `colors()` | fight/runtime.ts · G8.6 |
| 11 | Stage flash, screen layer, panel click | 614–623 | 10 | 4 | `stageFlashOn`, `stageScreen`, `blurAtScreen`, the panel's click sound | fight/runtime.ts · G8.6 |
| 12 | Fight helpers and combat wiring | 624–711 | 88 | 16 | `distance()`, `aim()`, `begin()`, `close()`, `jolt()`, `screen()`, `combat()`, `spray()`, `across()`, `press()`, `flush()`, `bind()`, `nextAttack()` | fight/runtime.ts · G8.6 |
| 13 | The removed hero's moves | 712–987 | 276 | 8 | `fire()`, `recallTick()`, `damage`, `jump()`, `summon()`, `skills()`, `step()` | fight module of the removed hero · G8.5 |
| 14 | Keys and pointer | 988–1075 | 88 | 11 | `uncaptured`, `control.on`, keydown, keyup, blur, pointer, wheel, `freeLook()` | fight/input.ts · G8.3 |
| 15 | Camera view() | 1076–1216 | 141 | 3 | `arm`, HUD flags, `clock`, `tall`, `view()` | packages/core/camera-rig.ts · G8.4 |
| 16 | Loop and tick | 1217–1472 | 256 | 6 | `rate`, `last`, frame counters, `loop()`, `heroDt`, `tick()` | fight/runtime.ts · G8.6 |
| 17 | Warm-up | 1473–1560 | 88 | 54 | clip touch, `studioLights`, the `warm(true)` calls, HUD and overlay pass, eight look-around renders, GPU fence | packages/core/warm.ts · G7.6 |
| 18 | QA hooks | 1561–1603 | 43 | 2 | `__qa`, `__qingQA` | qa.ts · G7.4 |
| 19 | Start, entrance, cutscene seek | 1604–1645 | 42 | 6 | first frame, `entrant`, `enterNow()`, `sceneStart()`, `sceneSeek()` | fight/studio-host.ts · G7.5 |
| 20 | Studio host | 1646–1879 | 234 | 1 | `import("./studio/studio")` and the `StudioHost` object | fight/studio-host.ts · G7.5 |
| 21 | start() frame and error tail | 67, 1880–1884 | 6 | 0 | `async function start() {`, its closing brace, `start().catch` | apps/studio/boot.ts · G8.7 |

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
| 6 | 0: V; 3: cut, pos; 2: S; 1: enemy | — | 3 / 3 |
| 7 | 1: camera, fx, hero, phantom, puppet, slump, vfx; 3: bladeDir, chestAt, director, facing, pos, target, tipNow; 6: gameView; 9: reset; 12: aim, begin, hit, jolt; 2: S, stopFor; 0: cos, sin; 5: moveScale, spin; 4: telegraph, warnLight | 5: held, spin | 7 / 18 |
| 8 | 1: camera, device, hero, jadeRig, kit, scene, vfx, withRin; 3: cut, pos, target; 2: S; 12: aim, begin, close, hit, jolt; 9: busy; 7: boss | 5: delayed, held, serial, spin, wasBusy | 8 / 16 |
| 9 | 8: party, squad; 2: S; 3: director, pos, target; 7: boss; 1: enemy, fox, fx, hero, kit, phantom, query, vfx, withRin; 4: azimuth, boom, elevation, followX, followZ, fovKick, frame, kickX, kickY, pull, punch, shoulder, zoom; 0: PI; 6: studioCtl | 4: bufferLeft, pitch, recovery, trauma, yaw; 5: held, hold, spin | 2 / 32 |
| 10 | 9: busy, reset, toggleTest; 7: boss; 8: party, squad; 2: S; 13: ability; 12: aim, begin, close | 5: autoChain, dodgeTurn | 3 / 7 |
| 11 | 0: V | — | 0 / 0 |
| 12 | 3: a, b, bladeDir, facing, forward, impact, pos, target, tmp; 2: S, stopFor; 1: camera, fx, hurt, kit, knock, vfx; 0: V, cos, sin; 4: bufferLeft, fovKick, kickX, kickY, mode, phase, telegraph, trauma, warnLight; 7: boss; 8: party, squad; 9: busy, reset; 13: attempt | 5: cursor, moveScale, serial, spin; 4: bufferLeft, trauma | 8 / 9 |
| 13 | 2: S, stopFor; 0: PI, cos, exp, sin, staged, turn; 8: party, squad; 12: aim, begin, close, distance, hit, jolt, nextAttack, parried, warning; 9: busy; 7: boss; 1: fx, hero, imprint, kit, phantom, runPhase, spectre, vfx; 3: a, b, facing, forward, keys, move, pos, right, target, tmp; 5: cursor, dash, gait, moveScale, serial, speed, spin, stride, walking, warpFrom, warpSerial, warpTime, wasBusy | 5: cursor, gaitP, speed, spin, stride, warpFrom, warpSerial, wasBusy | 16 / 13 |
| 14 | 1: canvas, studioPage; 3: cut, keys, move; 9: busy, reset, toggleTest; 7: boss; 2: S; 5: delayed, dragging, held, hold, walking; 12: press, warning; 8: party, squad, swap; 13: jump; 0: clamp; 4: pitch | 5: delayed, dragging, held, hold, walking; 4: pitch, yaw | 2 / 1 |
| 15 | 1: camera, canvas, enemy; 7: boss; 2: S; 5: follow, speed; 3: chestAt, cut, director, forward, pos, right, target; 0: FLOOR, PI, clamp, cos, sin, smooth, turn; 12: distance; 4: azimuth, boom, elevation, followX, followZ, fovKick, frame, kickX, kickY, pitch, pull, punch, shoulder, trauma, yaw, zoom; 8: party, squad; 6: eye, focus, gameView, studioHold; 9: busy | 5: follow; 4: pitch, trauma, yaw | 5 / 0 |
| 16 | 15: view; 5: autoChain, flashFrame, gaitP, held, hold, serial, slowmo, speed, spin, walking; 6: eye, focus, studioBefore, studioCtl, studioHide, studioTick, unseen; 14: look; 1: animate, audio, camera, canvas, chest, enemy, environment, expression, fox, fx, headBone, hero, hilt, jadeRig, kit, native, quality, query, render, tip, vfx, waves; 0: clamp, exp, smooth, staged; 2: S; 4: fovKick, kickX, kickY, recovery, trauma; 3: a, bladeDir, chestAt, cut, forward, keyLight, keys, move, pos, right, target, tipNow, tipPrev; 8: party, showRoster, squad; 7: boss; 9: busy; 12: defend, distance, flush, hit, press, warning; 13: melee, step, summon; 11: blurAtScreen, stageFlashOn, stageScreen | 4: recovery, trauma; 5: autoChain, flashFrame, held, hold, speed, wasBusy; 11: stageFlashOn | 28 / 20 |
| 17 | 1: animate, baking, camera, device, environment, fox, fx, hilt, kit, puppet, render, scene, studioPage, vfx, warm, warmup; 4: telegraph; 8: party; 3: tipNow; 7: boss; 0: PI, cos, sin; 15: view | 16: last | 0 / 0 |
| 18 | 1: blend, camera, canvas, device, expression, fox, hero, jadeRig, query, render, scene; 8: fill, party, swap; 16: heroDt, tick; 10: preview; 2: S; 12: press; 5: gaitP, serial, slowmo, speed; 3: tipNow; 9: opponent | 5: slowmo | 4 / 0 |
| 19 | 16: loop, tick; 1: canvas, fox, hero; 8: party, squad, swap; 2: S; 9: cutscene, reset, toggleTest; 6: studioCtl | 6: unseen | 1 / 1 |
| 20 | 1: camera, canvas, enemy, fox, fx, headBone, hero, jadeRig, kit, rewind, scene, snap, studioPage, toriiStage, vfx, withRin; 3: move, pos, target, tipNow, tmp; 8: fill, party, squad, swap; 17: studioLights; 19: enterNow, sceneSeek, sceneStart; 10: preview; 2: S; 0: PI; 6: studioCtl; 4: fovKick, kickX, kickY; 5: gait, slowmo; 9: busy, opponent, reset, toggleTest; 12: begin, press; 13: jump; 7: boss | 4: trauma; 15: clock; 5: slowmo; 19: entrant | 8 / 19 |
| 21 | — | — | 0 / 0 |

## 4. `let` bindings written outside their own section

These cannot move with the section that declares them unless every writer moves too or goes through an object.

| Name | Declared in | Written by | Read by |
|---|---|---|---|
| `recovery` | 4 | 9, 16 | 16 |
| `trauma` | 4 | 9, 12, 15, 16, 20 | 12, 15, 16 |
| `bufferLeft` | 4 | 9, 12 | 12 |
| `yaw` | 4 | 9, 14, 15 | 15 |
| `pitch` | 4 | 9, 14, 15 | 14, 15 |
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
| `slowmo` | 5 | 18, 20 | 16, 18, 20 |
| `dodgeTurn` | 5 | 10 | — |
| `autoChain` | 5 | 10, 16 | 16 |
| `delayed` | 5 | 8, 14 | 14 |
| `dragging` | 5 | 14 | 14 |
| `speed` | 5 | 13, 16 | 13, 15, 16, 18 |
| `unseen` | 6 | 19 | 16 |
| `stageFlashOn` | 11 | 16 | 16 |
| `clock` | 15 | 20 | — |
| `last` | 16 | 17 | — |
| `entrant` | 19 | 20 | — |

40 top-level `let` bindings, 30 written outside their section

## 5. Module ctx calls

The calls that hand state to the modules already split out of `start()`. "Names" counts top-level names passed (as arguments or object members); "By value" lists the `let` bindings among them, which would be copied once and go stale.

| Call | Line | Names | Members | By value |
|---|---|---|---|---|
| `actors()` | 110 | 2 | 0 | — |
| `stringblade()` | 112 | 7 | 0 | — |
| `world()` | 114 | 2 | 0 | — |
| `effects()` | 117 | 3 | 0 | — |
| `foxBoss()` | 121 | 3 | 0 | — |
| `impactKit()` | 125 | 3 | 0 | — |
| `bossCutsceneDirector()` | 313 | 15 | 26 | — |
| `team()` | 389 | 7 | 0 | — |
| `roster()` | 398 | 2 | 0 | — |
| `combat()` | 673 | 32 | 32 | — |
| `skills()` | 871 | 24 | 24 | — |
| `freeLook()` | 1035 | 2 | 4 | — |
| `mount()` | 1650 | 12 | 35 | — |

## 6. Forward references across sections

| Name | Kind | Declared (line, section) | Used by (statement line, section) |
|---|---|---|---|
| `reset` | function | 446, 9 | 313, 7 |
| `aim` | function | 627, 12 | 313, 7 |
| `begin` | function | 633, 12 | 313, 7 |
| `jolt` | function | 655, 12 | 313, 7 |
| `hit` | const | 673, 12 | 313, 7 |
| `hit` | const | 673, 12 | 389, 8 |
| `jolt` | function | 655, 12 | 389, 8 |
| `busy` | const | 514, 9 | 399, 8 |
| `aim` | function | 627, 12 | 399, 8 |
| `begin` | function | 633, 12 | 399, 8 |
| `close` | function | 647, 12 | 399, 8 |
| `busy` | const | 514, 9 | 427, 8 |
| `ability` | const | 871, 13 | 544, 10 |
| `aim` | function | 627, 12 | 544, 10 |
| `begin` | function | 633, 12 | 544, 10 |
| `close` | function | 647, 12 | 544, 10 |
| `attempt` | const | 871, 13 | 695, 12 |
| `attempt` | const | 871, 13 | 700, 12 |

18 forward references, 7 of them to a `const` or `let` (in the temporal dead zone until their line runs)

## 7. The riskiest couplings

Ranked by how likely a "rename only" commit changes behaviour without tsc noticing. Numbers are from the tables above.

1. **`tick()` order (section 16, G8.6).** Section 16 is `loop()` and `tick()`; `tick()` alone is lines 1247–1472 (226 lines). The section reads names from 14 other sections plus the module constants, reads 28 and writes 20 fields of `S`, and writes `let` bindings of sections 4, 5 and 11 (`trauma`, `recovery`, `held`, `hold`, `speed`, `wasBusy`, `autoChain`, `flashFrame`, `stageFlashOn`). The calls into `step()`, `flush()`, `boss.update()`, `summon()`, `animate()`, `view()`, `draw()` and `render()` happen in a fixed order inside one frame; the plan's rule stands: run `golden.mjs` right after G8.6, before anything else.
2. **Section 5's 20 `let` bindings becoming fields of `In`, `Mv` (G7.3).** All 20 are written outside section 5. Most written: `held` by 5 other sections (7, 8, 9, 14, 16), `spin` by 5 (7, 8, 9, 12, 13), `hold` and `wasBusy` by 3, `slowmo` by 2 (18, 20). A closure that keeps reading a local copy after the move goes stale silently. The ctx objects themselves are safe: `combat()`, `skills()`, `bossCutsceneDirector()`, `team()` and `mount()` get 0 `let` bindings by value (section 5 table); they reach the state through `S`, functions and objects. Three names are shadowed by a local and must not be renamed there: `hold` in `fire()` (a hit's stop time), `heroDt` and `dash` in `view()`.
3. **Camera state split across G7.2 and G8.4.** `trauma` (section 4) is written by sections 9, 12, 15, 16 and 20; `yaw` and `pitch` by 9, 14 and 15. `clock` (section 15, `view()`'s shake time) is written only by the Studio host's `settle()` (section 20, `trauma = clock = 0`), which is what makes a replay shake at the same phase every run. G7.2 moves `trauma`, `yaw`, `pitch` to packages/core/camera-rig.ts while `view()` stays in src/main.ts until G8.4: `settle()` must keep resetting both, through one object.
4. **Forward references (18, 7 of them to a `const`).** The boss host (line 313) and `team()` (line 389) close over `hit`, declared at line 673 by `combat()`; `swap()` and `debugQ()` over `busy` (line 514); `preview()` over `ability` and `press()`/`flush()` over `attempt` (line 871, `skills()`). They work because the closures run after start-up. Split into modules, the construction order in fight/runtime.ts must keep `combat()` and `skills()` built before the first frame, and no module may read these at import time.
5. **Shared scratch vectors.** `a`, `b`, `tmp` (section 3) are used by sections 12, 13, 16 (`a`), 12, 13 (`b`) and 12, 13, 20 (`tmp`) and passed into `combat()` (32 members) and `skills()` (24 members). A module that makes its own scratch vector is equivalent only where each use writes before it reads; check per function when G7.5, G8.5 and G8.6 move them.
6. **Values the Studio and QA hooks read live.** `__qa.frame()` (section 18) reads `serial`, `gaitP`, `speed` (section 5) and `heroDt` (section 16) at call time; `__qingQA.setRate` and the host's `rate()` write `slowmo`, which `loop()` reads; `unseen` (section 6) is written only by `sceneSeek()` (section 19) and read by `tick()`; `last` (section 16) is written once by the warm-up (section 17) and `studioLights` (section 17) is read by the host (section 20). G7.1, G7.4, G7.5 and G7.6 each need these through an object or a getter, not a copied value.
7. **Page flags read everywhere.** `studioPage`, `query` and `withRin` (section 1) are read by sections 8, 9, 14, 16, 17, 18 and 20. `withRin` moves to projects/studio-demo/content/items.ts in G9b.

What is safe: `S` is one object passed by reference (309 lines touch it), so the sections that read or write its fields can move without change; sections 0 to 2 read nothing from later sections.

## 8. Plan figures checked today

- src/main.ts is 1 884 lines (the plan, written earlier, says 2 145). G7's "at most 1 500 lines": the sections G7 moves (4, 5, 6, 17, 18, 19, 20) are 25 + 37 + 57 + 88 + 43 + 42 + 234 = 526 lines, and `jolt()`, `debugQ()`, `Fill`, `fill()` and `opponent()` in sections 8, 9 and 12 another 40, which leaves about 1 320 before the new import and call lines. A projection, not a measurement.
- `git show 9d2761f:src/main.ts | grep -c 'studio-[0-9]'` is 31 (the plan says 34; G7's limit is 12); 26 of them are in the ranges G7 moves, 5 stay (lines 1143, 1232, 1249, 1294, 1427: the hook call sites).
- `__qa` has 16 keys (section 18), as the plan's `QaHandle` expects; `__qingQA` has 10.
- The `StudioHost` object passed to `mount()` has 35 members; the boss host object 26.
- G8's HUD work: 29 lines call `$(`, on 14 distinct ids (`hud` 8 times, `bars` 6); 5 `addEventListener` calls, all in section 14 except the panel click in section 11.

## 9. Golden frames around the carve

The plan asks for golden frames before G7, G8 and G10 (section 4, "Ảnh mốc cho vòng không đổi hành vi"). `tools/studio/golden.mjs` makes them on a build, headless and muted, at 1366x768:

- every VFX entry of the removed hero (10), Qingxiao (12), Suhsin (4) and the Tacet Construct (2), read from the rows of the VFX drawer, each played from rest through the Studio's own baseline capture (`__studio.compare.save`: `apps/studio/compare.ts` over `apps/studio/replay.ts`, Math.random seeded, 1/60 s a frame, held at steps 15, 30, 45, 60) and read back at 320x180 from the page's IndexedDB;
- each of the four cutscenes sought to 1/3 and 2/3 of its length, with the same seed, read back the same way after 30 frames.

That is 28 × 4 + 4 × 2 = 120 frames, written as lossless PNG to `work/<name>/golden/` with a golden.json index. With `--compare work/<old>` it reads the old frames before writing and reports per frame the share of pixels whose largest channel difference is above 8/255 (the metric of `replay.ts`), exiting 1 when one is above 0.02, the bar `tests/studio-lab.mjs` part `compare` sets for a move against its own baseline. A build compared with itself keeps what differed per frame in noise.json (the largest over every such run), and a later comparison against that build judges each frame on max(0.02, 2 × noise + 0.002), the rule of `tests/studio-lab.mjs` part `replay`.

Measured on a build of `258cd67` (`work/studio-g7-prep`, on the Windows machine, before G6), three runs in a row inside the lock, 116–119 s each:

| Run | Result |
|---|---|
| A, export | 120 frames, exit 0 |
| B, against A, flat 0.02 | 58 identical, 62 changed, worst 0.863; 28 above 0.02: all 16 Suhsin frames (0.037–0.264), the construct's `dodge` (0.022–0.050) and all 8 cutscene frames (0.088–0.863). Every frame of the two heroes at or below 0.0013 |
| C, against B, noise bar from B | 61 identical, 59 changed, worst 0.787; 4 above their bar: the construct's `parry` (0.055–0.065), which had matched in B |

After two self-comparisons noise.json marks 32 frames noisier than 0.02: Suhsin's 16, the construct's 8 and the 8 cutscene frames; the 88 frames of the two heroes stay at or below 0.0013. The noisy ones most likely come from state the Studio advances in real time between entries: boss entries skip the `settle()` that resets the fight and the camera's shake clock, and a cutscene's shake runs on `clock`, the time since the last `settle()`. A seek that starts each scene again did not change that. An earlier pair of runs also saw the removed hero's `E` step 15 at 0.054 and Qingxiao `Q` at 0.029 once (the known replay flake, see the Qingxiao R entry in `docs/operations/verification.md`). So for G7 and G8, only the 88 character frames are a sharp check; the boss and cutscene frames catch only large changes until the Studio settles them too (a `src/` change, left for a later loop).

How G7 and G8 use it, inside `tools/test/locked.sh`:

```sh
node tools/studio/golden.mjs work/<before>                          # once, on the build before the commit
node tools/studio/golden.mjs work/<before> --compare work/<before>  # twice: records the noise floor in noise.json
node tools/studio/golden.mjs work/<after> --compare work/<before>   # after each commit; exit 1 = look at the frames named
```

## 10. After G7

Sections 1 to 8 and the appendix describe the file as G7 found it. Measured again on `a1ef1d3`, the last of G7's six commits (2026-12-19, macOS):

```sh
git show a1ef1d3:src/main.ts | wc -l                       # 1353 (1 884 before)
node tools/studio/main-inventory.mjs --at a1ef1d3    # 153 rows add up to 1 353; 110 top-level statements of start() (186 before)
git show a1ef1d3:src/main.ts | grep -c 'studio-[0-9]'      # 6 (31 before): the four hook calls, the draw guard, the mount
git show a1ef1d3:src/main.ts | grep -c '\$('               # 22, on 14 ids
git show a1ef1d3:src/main.ts | grep -c 'addEventListener'  # 5
git show a1ef1d3:src/main.ts | grep -c 'S\.'               # 265
```

| Commit | Out of src/main.ts | Now in | Lines there | src/main.ts after |
|---|---|---|---|---|
| G7.1 `d18b5dd` | `studioCtl`, `unseen` (now its field), the four hooks | `apps/studio/arenas/legacy-game-arena/fight/studio-ctl.ts` | 73 | 1 838 |
| G7.2 `13b0c25` | 10 springs, 3 recoils, `trauma`, `yaw`, `pitch`, `clock`, `jolt()`, the camera's part of `reset()` as `rest()` | `packages/core/camera-rig.ts` | 58 | 1 800 |
| G7.3 `2dc3d49` | 9 key variables and 14 motion variables, as fields of `In` and `Mv` | `apps/studio/arenas/legacy-game-arena/fight/flags.ts` | 52 | 1 773 |
| G7.4 `c1dd3ee` | the `__qa` and `__qingQA` objects, behind `QaHandle` (16 keys) and `TeamQaHandle` (10) | `apps/studio/arenas/legacy-game-arena/qa.ts` | 109 | 1 737 |
| G7.5 `3129346` | `debugQ()`, `fill()`, `opponent()`, `entrant`, `enterNow()`, `sceneStart()`, `sceneSeek()`, the `StudioHost` object | `apps/studio/arenas/legacy-game-arena/fight/studio-host.ts` | 382 | 1 436 |
| G7.6 `a1ef1d3` | the warm-up, from the clip touch to the GPU fence | `packages/core/warm.ts` | 141 | 1 353 |

Still in src/main.ts although the first inventory listed them with what moved: `gait`, `dash` and `warpTime()` (two constants and a function, not variables; they go with `step()` in G8.5) and `view()` (G8.4). `warmObject(root)`, which the plan lists for G7.6, was not written: nothing calls it before G9c, and an unused export fails `tools/test/deadcode.mjs`.

The sections of the file as it stands (the tool's anchors were moved to it; section 5 went whole, and what is left of 4, 6 and 17 to 20 is the call that builds or uses the module G7 made). 12 top-level `let` bindings are left (40 before), 3 of them written outside their own section: `recovery` (by `reset()` and `tick()`), `stageFlashOn` (by `tick()`), `last` (after the warm-up).

| Id | Section | Lines | n | Statements | Owns | Destination |
|---|---|---|---|---|---|---|
| 0 | Imports and module constants | 1–67 | 67 | 0 | imports, `staged`, `V`, `clamp`, `turn`, `ARENA`, `FLOOR` | split among the new modules · G8 |
| 1 | Page flags and stage load | 69–126 | 58 | 16 | `query`, `studioPage`, `withRin`, `audioUi()`, `renderer()`, `actors()`, `stringblade()`, `world()`, `effects()`, `havoc()`, `foxBoss()`, `impactKit()` | apps/studio/boot.ts · G8.7 |
| 2 | Fight state | 127–172 | 46 | 2 | `S` (the shape of `packages/runtime/fightstate.ts`), `stopFor` | fight/runtime.ts · G8.6 |
| 3 | Cutscene director, scratch vectors | 173–192 | 20 | 4 | `director`, `cut`, `keyLight`, `pos`, `target`, 12 scratch vectors | fight/fight.ts · G8.4 |
| 4 | Parry ring, camera rig, warning light, gait | 193–214 | 22 | 8 | `frequencyRing()`, `recovery`, `rig` (`cameraRig()`) and its springs by name, `warnLight`, `warpTime()`, `gait`, `dash` | fight/runtime.ts · G8.6 |
| 6 | Camera focus, Studio control | 215–224 | 10 | 3 | `focus`, `eye`, `gameView`, the `studioControl()` call (`studioCtl` and the four hooks) | fight/runtime.ts · G8.6 |
| 7 | Boss cutscene host | 225–301 | 77 | 1 | `boss` and its host object | fight/fight.ts · G8.4 |
| 8 | Party, roster, swap, fills | 302–344 | 43 | 9 | `party`, `squad`, `showRoster`, `swap()`, five panel buttons | fight/runtime.ts · G8.6 |
| 9 | Reset, test mode | 345–410 | 66 | 7 | `reset()`, `toggleTest()`, `busy`, `cutscene()`, boss selector | fight/runtime.ts · G8.6 |
| 10 | Preview and panel buttons | 411–480 | 70 | 5 | `preview()`, the test, reset and theme buttons, `colors()` | fight/runtime.ts · G8.6 |
| 11 | Stage flash, screen layer, panel click | 481–490 | 10 | 4 | `stageFlashOn`, `stageScreen`, `blurAtScreen`, the panel's click sound | fight/runtime.ts · G8.6 |
| 12 | Fight helpers and combat wiring | 491–570 | 80 | 15 | `distance()`, `aim()`, `begin()`, `close()`, `screen()`, `combat()`, `spray()`, `across()`, `press()`, `flush()`, `bind()`, `nextAttack()` | fight/runtime.ts · G8.6 |
| 13 | The removed hero's moves | 571–846 | 276 | 8 | `fire()`, `recallTick()`, `damage`, `jump()`, `summon()`, `skills()`, `step()` | fight module of the removed hero · G8.5 |
| 14 | Keys and pointer | 847–934 | 88 | 11 | `uncaptured`, `control.on`, keydown, keyup, blur, pointer, wheel, `freeLook()` | fight/input.ts · G8.3 |
| 15 | Camera view() | 935–1073 | 139 | 3 | `arm`, HUD flags, `clock`, `tall`, `view()` | packages/core/camera-rig.ts · G8.4 |
| 16 | Loop and tick | 1074–1328 | 255 | 5 | `rate`, `last`, frame counters, `loop()`, `tick()` | fight/runtime.ts · G8.6 |
| 17 | Studio host and warm-up: the calls | 1329–1336 | 8 | 4 | `studioHost()` (`fill`, `opponent`, `mountStudio`), `warmUp()` (`studioLights`), the clock's first reading, the loading screen's removal | apps/studio/boot.ts · G8.7 |
| 18 | QA hooks: the calls | 1337–1344 | 8 | 2 | `exposeQa()` on `?qa` (and the return that ends the bare fight's start), `exposeTeamQa()` on `?teamQA` | apps/studio/boot.ts · G8.7 |
| 19 | Start | 1345–1346 | 2 | 2 | the first frame, the ready flag | fight/runtime.ts · G8.6 |
| 20 | Studio mount | 1347–1348 | 2 | 1 | `mountStudio(studioLights)` | apps/studio/boot.ts · G8.7 |
| 21 | start() frame and error tail | 68, 1349–1353 | 6 | 0 | `async function start() {`, its closing brace, `start().catch` | apps/studio/boot.ts · G8.7 |

### What the golden frames can and cannot show (macOS)

The base build (`9d2761f`, `work/g7-base`) compared with its own frames, four full runs inside the lock (about 150 s each; the first against the export, the second against the first, the last two against the second, which is the reference every commit was compared with):

| Frames | The four runs |
|---|---|
| The two heroes, 88 | worst 0.0012; none above 0.02 |
| Suhsin `claw`, 4 | at or below 0.011 in three runs; 0.14 to 0.25 in the fourth |
| Suhsin `dash`, `summon`, `spirit`, 12 | 0.02 to 0.14 every run |
| Construct `parry`, 4 | 0.046–0.058, 0.029–0.038, 0.030–0.038, 0.059–0.069: never the same picture as the run before (commit 1's run matched the reference at 0.0003–0.0006, every later commit's sat at 0.030–0.038) |
| Construct `dodge`, 4 | 0.0008–0.0012 once, 0.03 to 0.09 in the other three |
| Cutscenes, 8 | 0.01 to 0.84 |

Played alone (`--only suhsin,tacet`, three runs; `--only` with the four cutscenes, five runs), the same build differs from its own full-run frames by 0.83 to 0.97 on `claw`, 0.10 to 0.12 on the construct and 0.18 to 0.81 on the cutscenes, and by the same amount to three decimals each time. So a boss or cutscene frame depends on what the page played before it, and on the count of real frames between two entries; with the same history it repeats. Only a full run is comparable with a full run, and for G8 only the 88 character frames are a sharp check. Of 12 full comparisons made in G7 (the 6 commits, 2 of them run twice, and 4 of the base with itself), one put two character frames above the bar: Qingxiao `concerto` at steps 15 and 30 (0.085, 0.040) after commit 5; the same build run again gave 0.0008, and commit 6, which holds commit 5's code, 0. Commit 2's two runs both had `claw` at 0.14 to 0.59, as the base's fourth run did.

## 11. After G8

G8 (2026-12-20, Windows) deleted src/main.ts and src/ui.ts, and src/roster.ts with them. Each commit kept the statements in their order; the files below are where the sections of section 10 now are. Old file names are written without backticks.

| Commit | Out of src/main.ts | Now in | src/main.ts after |
|---|---|---|---|
| G8.1 `8afb4e7` | `$`, `notice()`, `colors()` (from src/ui.ts); `Key`, `cooldowns` | `packages/core/dom.ts`; `packages/runtime/fightstate.ts` | 1 347 |
| G8.2 `338e1ab` | src/ui.ts and src/roster.ts whole: the ability row, the gauges, the target's mark and lock, the party's cards | `apps/studio/arenas/legacy-game-arena/hud/hud.ts` (`hud()` returns `draw`, `roster`) | 1 346 |
| G8.3 `e65050d` | section 14, the keys, the pointer and free-look, with G5's captured check removed | `fight/input.ts` (`attach()`, `detach()`, called by `fight/practice.ts`; `?qa` attaches at start) | 1 262 |
| G8.4 `cab622c` | section 15, `view()`; its HUD lines; section 7, the boss host; `cutscene()`, `preview()` | `packages/core/camera-rig.ts` (`fightView()`); `hud/hud.ts` (`letterbox()`); `fight/fight.ts` (`bossHost()`, `previews()`) | 988 |
| G8.5 `cbc4241` | section 13, the removed hero's moves; `begin()`, `close()`, `warpTime()`, `gait`, `dash`, `staged` | a fight module of its own, deleted with that hero in R0 (2026-12-20) | 665 |
| G8.6 `b620fe2` | sections 2 to 12 and 16 to 19: the fight's state and wiring, `reset()`, `swap()`, `toggleTest()`, `loop()`, `tick()`; the opening state; `screen()`, `spray()`, `across()` | `fight/runtime.ts` (`practiceRoom()`, a `PracticeRoom`); `fightState()` in `packages/runtime/fightstate.ts`; `aimHelpers()` in `fight/fight.ts` | 64 |
| G8.7 | what was left, sections 1, 20 and 21: the stage load and the start-up tail | `apps/studio/boot.ts` (the page's entry, `index.html`) | deleted |

Short forms "fight/x.ts" and "hud/hud.ts" are in `apps/studio/arenas/legacy-game-arena/`. `tools/studio/main-inventory.mjs` now needs `--at <commit>` (the file as G7 left it: `--at a1ef1d3`).

## Appendix: one row per statement

Output of `node tools/studio/main-inventory.mjs --at a1ef1d3 --statements` on `9d2761f`. "Sec." is the section id of section 2; the destination is the section's unless the statement declares a name the plan sends elsewhere (`jolt`, `begin`, `close`, `preview`, `fill`, `opponent`, …; the lists are `DEST` and `DEST_CODE` in the script). The plan asks G7 commit 0 to log this table; it adds up to `git show a1ef1d3:src/main.ts | wc -l`.

| Lines | n | Sec. | Statement | Destination |
|---|---|---|---|---|
| 1–1 | 1 | 0 | `import { freeLook } from './freelook';` | split among the new modules · G8 |
| 2–2 | 1 | 0 | `import { mode as control } from "./studio/arenas/mode";` | split among the new modules · G8 |
| 3–3 | 1 | 0 | `import { goldenGait,combo,eclipseCombo,contactPhase,takes,takeFor,mode as rinMode } from "` | split among the new modules · G8 |
| 4–4 | 1 | 0 | `import { KIT, RECALL, ECLIPSE, DIAL } from` the removed hero's kit module | split among the new modules · G8 |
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
| 32–39 | 8 | 0 | `import {` | split among the new modules · G8 |
| 40–48 | 9 | 0 | `import {` | split among the new modules · G8 |
| 49–51 | 3 | 0 | `const V = T.Vector3,` | split among the new modules · G8 |
| 52–53 | 2 | 0 | `const clamp = T.MathUtils.clamp,` | split among the new modules · G8 |
| 54–54 | 1 | 0 | `import { Spring, Recoil } from "./motion";` | split among the new modules · G8 |
| 55–55 | 1 | 0 | `import { frequencyRing } from "./parry";` | split among the new modules · G8 |
| 56–56 | 1 | 0 | `import { disturb } from "./grove";` | split among the new modules · G8 |
| 57–57 | 1 | 0 | `import { cutsceneDirector, heroLights } from "./cutscene";` | split among the new modules · G8 |
| 58–58 | 1 | 0 | `import { bossCutsceneDirector, type SceneName } from "./boss";` | split among the new modules · G8 |
| 59–59 | 1 | 0 | `import { foxBoss, type BossKind } from "./foxboss";` | split among the new modules · G8 |
| 60–60 | 1 | 0 | `import { warmAudio } from "./sound";` | split among the new modules · G8 |
| 61–61 | 1 | 0 | `import { lightRig } from "./core/lights";` | split among the new modules · G8 |
| 62–62 | 1 | 0 | `import { audioUi } from "./core/audio-ui";` | split among the new modules · G8 |
| 63–63 | 1 | 0 | `const turn = (a: number, b: number) => Math.atan2(sin(b - a), cos(b - a));` | split among the new modules · G8 |
| 64–66 | 3 | 0 | `const ARENA = 12.8,` | split among the new modules · G8 |
| 67–67 | 1 | 21 | `async function start() {` | apps/studio/boot.ts · G8.7 |
| 68–72 | 5 | 1 | `const query = new URLSearchParams(location.search);` | apps/studio/boot.ts · G8.7 |
| 73–73 | 1 | 1 | `const studioPage = !query.has("qa");` | apps/studio/boot.ts · G8.7 |
| 74–74 | 1 | 1 | `const withRin = !["qing", "w:jian", "w:heaven"].includes(query.get("item") ?? "");` | apps/studio/boot.ts · G8.7 |
| 75–76 | 2 | 1 | `const audio = audioUi();` | apps/studio/boot.ts · G8.7 |
| 77–77 | 1 | 1 | `const baking = warmAudio();` | apps/studio/boot.ts · G8.7 |
| 78–88 | 11 | 1 | `const {` | apps/studio/boot.ts · G8.7 |
| 89–110 | 22 | 1 | `const {` | apps/studio/boot.ts · G8.7 |
| 111–111 | 1 | 1 | `const expression=expressionClock()` | apps/studio/boot.ts · G8.7 |
| 112–112 | 1 | 1 | `const jadeRig=await stringblade(scene,hero,model,blade,fabricGroup,clips,expression)` | apps/studio/boot.ts · G8.7 |
| 113–113 | 1 | 1 | `const preWorld = new Set(scene.children);` | apps/studio/boot.ts · G8.7 |
| 114–114 | 1 | 1 | `const environment = await world(scene, device, hero.position);` | apps/studio/boot.ts · G8.7 |
| 115–116 | 2 | 1 | `const toriiStage = scene.children.filter((o) => !preWorld.has(o));` | apps/studio/boot.ts · G8.7 |
| 117–117 | 1 | 1 | `const fx = effects(scene, hilt, tip);` | apps/studio/boot.ts · G8.7 |
| 118–118 | 1 | 1 | `const vfx = havoc(scene);` | apps/studio/boot.ts · G8.7 |
| 119–124 | 6 | 1 | `const fox = await foxBoss(scene, enemy, vfx).catch((e) => {` | apps/studio/boot.ts · G8.7 |
| 125–125 | 1 | 1 | `const kit = await impactKit(scene, distortion, camera);` | apps/studio/boot.ts · G8.7 |
| 126–170 | 45 | 2 | `const S: FightState = {` | fight/runtime.ts · G8.6 |
| 171–171 | 1 | 2 | `const stopFor = (name: string) => name === "Clash_Finisher" ? 0.14 : 0.07;` | fight/runtime.ts · G8.6 |
| 172–176 | 5 | 3 | `const director = cutsceneDirector({ floor: FLOOR, radius: ARENA }),` | fight/fight.ts · G8.4 |
| 177–177 | 1 | 3 | `await director.load("/assets/cinematics.glb");` | fight/fight.ts · G8.4 |
| 178–180 | 3 | 3 | `const pos = hero.position,` | fight/runtime.ts · G8.6 |
| 181–192 | 12 | 3 | `const right = new V(),` | fight/runtime.ts · G8.6 |
| 193–194 | 2 | 4 | `const { telegraph, phase, mode } = frequencyRing();` | fight/runtime.ts · G8.6 |
| 195–195 | 1 | 4 | `let recovery = 1;` | fight/runtime.ts · G8.6 |
| 196–205 | 10 | 4 | `const azimuth = new Spring(0.435),` | packages/core/camera-rig.ts · G7.2 |
| 206–209 | 4 | 4 | `const kickX = new Recoil(820, 21),` | packages/core/camera-rig.ts · G7.2 |
| 210–210 | 1 | 4 | `let trauma = 0;` | packages/core/camera-rig.ts · G7.2 |
| 211–211 | 1 | 4 | `let bufferLeft = 0;` | fight/flags.ts · G7.3 |
| 212–212 | 1 | 4 | `scene.add(telegraph);` | fight/runtime.ts · G8.6 |
| 213–213 | 1 | 4 | `const warnLight = new T.PointLight(0xff1421, 0, 5);` | fight/runtime.ts · G8.6 |
| 214–214 | 1 | 4 | `scene.add(warnLight);` | fight/runtime.ts · G8.6 |
| 215–217 | 3 | 4 | `let yaw = 0.435,` | packages/core/camera-rig.ts · G7.2 |
| 218–219 | 2 | 5 | `let hold = 0,` | fight/flags.ts · G7.3 |
| 220–221 | 2 | 5 | `let spin = 0;` | fight/flags.ts · G7.3 |
| 222–226 | 5 | 5 | `let warpSerial = -1,` | fight/flags.ts · G7.3 |
| 227–231 | 5 | 5 | `function warpTime() {` | fight/flags.ts · G7.3 |
| 232–232 | 1 | 5 | `let flashFrame = false;` | fight/flags.ts · G7.3 |
| 233–243 | 11 | 5 | `let serial = 0,` | fight/flags.ts · G7.3 |
| 244–246 | 3 | 5 | `const gait=goldenGait(),` | fight/flags.ts · G7.3 |
| 247–251 | 5 | 5 | `let slowmo = 1,` | fight/flags.ts · G7.3 |
| 252–254 | 3 | 5 | `let delayed = false,` | fight/flags.ts · G7.3 |
| 255–258 | 4 | 6 | `const focus = new V(),` | packages/core/camera-rig.ts · G8.4 |
| 259–260 | 2 | 6 | `const gameView = { eye, look: focus, fov: 52 };` | packages/core/camera-rig.ts · G8.4 |
| 261–286 | 26 | 6 | `const studioCtl = {` | fight/studio-ctl.ts · G7.1 |
| 287–288 | 2 | 6 | `let unseen = false;` | fight/studio-ctl.ts · G7.1 |
| 289–290 | 2 | 6 | `const studioBefore = (raw: number) => (studioCtl.each ? studioCtl.each(raw) : raw);` | fight/studio-ctl.ts · G7.1 |
| 291–294 | 4 | 6 | `const studioTick = (real: number) => {` | fight/studio-ctl.ts · G7.1 |
| 295–307 | 13 | 6 | `function studioHold(dt: number) {` | fight/studio-ctl.ts · G7.1 |
| 308–311 | 4 | 6 | `const studioHide = () => {` | fight/studio-ctl.ts · G7.1 |
| 312–388 | 77 | 7 | `const boss = bossCutsceneDirector(` | fight/fight.ts · G8.4 |
| 389–396 | 8 | 8 | `const party=team(scene,camera,hero,target,kit,vfx,jadeRig,` | fight/runtime.ts · G8.6 |
| 397–397 | 1 | 8 | `const squad=party.s` | hud/hud.ts · G8.2 |
| 398–398 | 1 | 8 | `const showRoster=roster(party,[withRin?jadeRig.portrait(device,0):null,jadeRig.portrait(de` | hud/hud.ts · G8.2 |
| 399–426 | 28 | 8 | `function swap(index: number) {` | fight/runtime.ts · G8.6 |
| 427–431 | 5 | 8 | `function debugQ(run:()=>void){` | fight/studio-host.ts · G7.5 |
| 432–433 | 2 | 8 | `type Fill = "qing" \| "forte" \| "fly" \| "intro" \| "energy";` | fight/studio-host.ts · G7.5 |
| 434–440 | 7 | 8 | `function fill(what: Fill) {` | fight/studio-host.ts · G7.5 |
| 441–441 | 1 | 8 | `$('toQing').onclick=()=>fill("qing")` | fight/runtime.ts · G8.6 |
| 442–442 | 1 | 8 | `$('fillForte').onclick=()=>fill("forte")` | fight/runtime.ts · G8.6 |
| 443–443 | 1 | 8 | `$('fly').onclick=()=>fill("fly")` | fight/runtime.ts · G8.6 |
| 444–444 | 1 | 8 | `$('fillIntro').onclick=()=>fill("intro")` | fight/runtime.ts · G8.6 |
| 445–445 | 1 | 8 | `$('fillEnergy').onclick=()=>fill("energy")` | fight/runtime.ts · G8.6 |
| 446–504 | 59 | 9 | `function reset() {` | fight/runtime.ts · G8.6 |
| 505–505 | 1 | 9 | `reset();` | fight/runtime.ts · G8.6 |
| 506–512 | 7 | 9 | `function toggleTest() {` | fight/runtime.ts · G8.6 |
| 513–514 | 2 | 9 | `const busy = () => boss.capturing();` | fight/runtime.ts · G8.6 |
| 515–517 | 3 | 9 | `function cutscene(name: SceneName) {` | fight/fight.ts · G8.4 |
| 518–524 | 7 | 9 | `for (const el of document.querySelectorAll<HTMLElement>("[data-boss]"))` | fight/runtime.ts · G8.6 |
| 525–525 | 1 | 9 | `if (fox && query.get("boss") === "fox") fox.select("fox");` | fight/runtime.ts · G8.6 |
| 526–543 | 18 | 9 | `function opponent(kind: "dummy" \| "tacet" \| "fox" \| null) {` | fight/studio-host.ts · G7.5 |
| 544–603 | 60 | 10 | `function preview(kind: string) {` | fight/fight.ts · G8.4 |
| 604–604 | 1 | 10 | `$("test").onclick = toggleTest;` | fight/runtime.ts · G8.6 |
| 605–608 | 4 | 10 | `$("reset").onclick = () => {` | fight/runtime.ts · G8.6 |
| 609–612 | 4 | 10 | `$("theme").onclick = () => {` | fight/runtime.ts · G8.6 |
| 613–613 | 1 | 10 | `colors();` | fight/runtime.ts · G8.6 |
| 614–615 | 2 | 11 | `let stageFlashOn = false;` | fight/runtime.ts · G8.6 |
| 616–616 | 1 | 11 | `const stageScreen = { dim: 1, flash: [0, 0, 0] as [number, number, number], invert: 0, blu` | fight/runtime.ts · G8.6 |
| 617–617 | 1 | 11 | `const blurAtScreen = new V();` | fight/runtime.ts · G8.6 |
| 618–623 | 6 | 11 | `$("panel").addEventListener("click", (e) => {` | fight/runtime.ts · G8.6 |
| 624–626 | 3 | 12 | `function distance() {` | fight/runtime.ts · G8.6 |
| 627–631 | 5 | 12 | `function aim() {` | fight/runtime.ts · G8.6 |
| 632–645 | 14 | 12 | `function begin(name: Pose, scale = 1) {` | fight module of the removed hero · G8.5 |
| 646–651 | 6 | 12 | `function close(name: Pose, stop: number, most: number) {` | fight module of the removed hero · G8.5 |
| 652–653 | 2 | 12 | `const camRight = new V(),` | fight/runtime.ts · G8.6 |
| 654–661 | 8 | 12 | `function jolt(weight: number, sx = 0, sy = -1) {` | packages/core/camera-rig.ts · G7.2 |
| 662–669 | 8 | 12 | `function screen(dir: T.Vector3, out: { x: number; y: number }) {` | fight/runtime.ts · G8.6 |
| 670–670 | 1 | 12 | `const push = { x: 0, y: 0 };` | fight/runtime.ts · G8.6 |
| 671–671 | 1 | 12 | `const warning = () => S.test && !S.broken && S.life > 0 && S.attackTime > 2.25;` | fight/runtime.ts · G8.6 |
| 672–673 | 2 | 12 | `const { hit, parried, defend } = combat({ S, boss, party, impact, target, fx, spray, kit, ` | fight/runtime.ts · G8.6 |
| 674–685 | 12 | 12 | `function spray(n: number, heavy = false) {` | fight/runtime.ts · G8.6 |
| 686–694 | 9 | 12 | `function across(turn: number, out = a) {` | fight/runtime.ts · G8.6 |
| 695–699 | 5 | 12 | `function press(a: Action) {` | fight/runtime.ts · G8.6 |
| 700–706 | 7 | 12 | `function flush(real: number) {` | fight/runtime.ts · G8.6 |
| 707–707 | 1 | 12 | `bind((k) => press(k));` | fight/runtime.ts · G8.6 |
| 708–711 | 4 | 12 | `function nextAttack() {` | fight/runtime.ts · G8.6 |
| 712–760 | 49 | 13 | `function fire(event: ClipEvent) {` | fight module of the removed hero · G8.5 |
| 761–778 | 18 | 13 | `function recallTick() {` | fight module of the removed hero · G8.5 |
| 779–787 | 9 | 13 | `const damage: Partial<Record<Pose, [damage: number, guard: number, range: number, hitStop:` | fight module of the removed hero · G8.5 |
| 788–790 | 3 | 13 | `function jump() {` | fight module of the removed hero · G8.5 |
| 791–791 | 1 | 13 | `const VIOLET="#7a3cff";` | fight module of the removed hero · G8.5 |
| 792–870 | 79 | 13 | `function summon(dt: number) {` | fight module of the removed hero · G8.5 |
| 871–871 | 1 | 13 | `const { ability, melee, attempt } = skills({ S, warning, distance, aim, begin, close, fx, ` | fight/runtime.ts · G8.6 |
| 872–987 | 116 | 13 | `function step(dt: number) {` | fight module of the removed hero · G8.5 |
| 988–991 | 4 | 14 | `const uncaptured = () => studioPage && !control.captured;` | fight/input.ts · G8.3 |
| 992–995 | 4 | 14 | `control.on(() => {` | fight/input.ts · G8.3 |
| 996–1026 | 31 | 14 | `window.addEventListener("keydown", (e) => {` | fight/input.ts · G8.3 |
| 1027–1027 | 1 | 14 | `window.addEventListener("keyup", (e) => keys.delete(e.code));` | fight/input.ts · G8.3 |
| 1028–1031 | 4 | 14 | `window.addEventListener("blur", () => {` | fight/input.ts · G8.3 |
| 1032–1032 | 1 | 14 | `window.addEventListener("pointerdown", unlock, true);` | fight/input.ts · G8.3 |
| 1033–1033 | 1 | 14 | `canvas.oncontextmenu = (e) => e.preventDefault();` | fight/input.ts · G8.3 |
| 1034–1044 | 11 | 14 | `const look = freeLook({` | fight/input.ts · G8.3 |
| 1045–1062 | 18 | 14 | `canvas.onpointerdown = (e) => {` | fight/input.ts · G8.3 |
| 1063–1069 | 7 | 14 | `canvas.onpointerup = (e) => {` | fight/input.ts · G8.3 |
| 1070–1075 | 6 | 14 | `canvas.onpointermove = (e) => {` | fight/input.ts · G8.3 |
| 1076–1083 | 8 | 15 | `let arm = 4.25,` | packages/core/camera-rig.ts · G8.4 |
| 1084–1085 | 2 | 15 | `const tall = () => camera.aspect < 1;` | packages/core/camera-rig.ts · G8.4 |
| 1086–1216 | 131 | 15 | `function view(dt: number, p: number, heroDt: number) {` | packages/core/camera-rig.ts · G8.4 |
| 1217–1219 | 3 | 16 | `const rate = Number(new URLSearchParams(location.search).get("rate")) \|\| 1;` | fight/runtime.ts · G8.6 |
| 1220–1223 | 4 | 16 | `let last = performance.now(),` | fight/runtime.ts · G8.6 |
| 1224–1224 | 1 | 16 | `view(0, 0, 0);` | fight/runtime.ts · G8.6 |
| 1225–1243 | 19 | 16 | `function loop(now: number) {` | fight/runtime.ts · G8.6 |
| 1244–1246 | 3 | 16 | `let heroDt = 0;` | fight/flags.ts · G7.3 |
| 1247–1472 | 226 | 16 | `function tick(raw: number) {` | fight/runtime.ts · G8.6 |
| 1473–1474 | 2 | 17 | `Object.keys(takes).forEach((name,i)=>animate(.2,name as Pose,-2-i,.5,0,0,false));` | packages/core/warm.ts · G7.6 |
| 1475–1476 | 2 | 17 | `for (let i = 0; i < 24; i++)` | packages/core/warm.ts · G7.6 |
| 1477–1477 | 1 | 17 | `telegraph.visible = true;` | packages/core/warm.ts · G7.6 |
| 1478–1480 | 3 | 17 | `const studioLights = studioPage ? lightRig(scene) : null;` | packages/core/warm.ts · G7.6 |
| 1481–1481 | 1 | 17 | `party.warm(true)` | packages/core/warm.ts · G7.6 |
| 1482–1482 | 1 | 17 | `kit.warm(true, hilt, tipNow);` | packages/core/warm.ts · G7.6 |
| 1483–1483 | 1 | 17 | `warm(true);` | packages/core/warm.ts · G7.6 |
| 1484–1484 | 1 | 17 | `fox?.warm(true);` | packages/core/warm.ts · G7.6 |
| 1485–1485 | 1 | 17 | `vfx.warm(true);` | packages/core/warm.ts · G7.6 |
| 1486–1486 | 1 | 17 | `fx.warm(true);` | packages/core/warm.ts · G7.6 |
| 1487–1487 | 1 | 17 | `environment(0, 0, 4.25);` | packages/core/warm.ts · G7.6 |
| 1488–1488 | 1 | 17 | `fx.update(0.04, camera, true);` | packages/core/warm.ts · G7.6 |
| 1489–1489 | 1 | 17 | `await document.fonts.load("italic bold 28px Georgia", "1234567890");` | packages/core/warm.ts · G7.6 |
| 1490–1490 | 1 | 17 | `await Promise.all([warmup(), baking]);` | packages/core/warm.ts · G7.6 |
| 1491–1498 | 8 | 17 | `const settle = async (n: number) => {` | packages/core/warm.ts · G7.6 |
| 1499–1499 | 1 | 17 | `$("hud").classList.add("cinematic");` | packages/core/warm.ts · G7.6 |
| 1500–1503 | 4 | 17 | `boss.warm(true);` | packages/core/warm.ts · G7.6 |
| 1504–1504 | 1 | 17 | `$("bars").classList.add("skippable");` | packages/core/warm.ts · G7.6 |
| 1505–1505 | 1 | 17 | `$("bars").style.setProperty("--bars", "6vh");` | packages/core/warm.ts · G7.6 |
| 1506–1506 | 1 | 17 | `puppet.dissolve = 0.5;` | packages/core/warm.ts · G7.6 |
| 1507–1507 | 1 | 17 | `puppet.cracks = puppet.weight = 1;` | packages/core/warm.ts · G7.6 |
| 1508–1508 | 1 | 17 | `animate(0, "Idle_Graceful", -1, 0, 0, 0, false);` | packages/core/warm.ts · G7.6 |
| 1509–1509 | 1 | 17 | `environment(0, 0.3, 4.25, 0.6);` | packages/core/warm.ts · G7.6 |
| 1510–1510 | 1 | 17 | `render(0, 0.3);` | packages/core/warm.ts · G7.6 |
| 1511–1511 | 1 | 17 | `await settle(3);` | packages/core/warm.ts · G7.6 |
| 1512–1512 | 1 | 17 | `$("hud").classList.replace("cinematic", "reveal");` | packages/core/warm.ts · G7.6 |
| 1513–1513 | 1 | 17 | `await settle(3);` | packages/core/warm.ts · G7.6 |
| 1514–1514 | 1 | 17 | `$("hud").classList.remove("reveal");` | packages/core/warm.ts · G7.6 |
| 1515–1515 | 1 | 17 | `boss.warm(false);` | packages/core/warm.ts · G7.6 |
| 1516–1516 | 1 | 17 | `$("bars").classList.remove("skippable");` | packages/core/warm.ts · G7.6 |
| 1517–1517 | 1 | 17 | `$("bars").style.setProperty("--bars", "0vh");` | packages/core/warm.ts · G7.6 |
| 1518–1518 | 1 | 17 | `boss.reset();` | packages/core/warm.ts · G7.6 |
| 1519–1519 | 1 | 17 | `environment(0, 0, 4.25, 0);` | packages/core/warm.ts · G7.6 |
| 1520–1520 | 1 | 17 | `fx.update(0.04, camera, true);` | packages/core/warm.ts · G7.6 |
| 1521–1524 | 4 | 17 | `camera.fov = 80;` | packages/core/warm.ts · G7.6 |
| 1525–1525 | 1 | 17 | `camera.updateProjectionMatrix();` | packages/core/warm.ts · G7.6 |
| 1526–1537 | 12 | 17 | `for (let i = 0; i < 8; i++) {` | packages/core/warm.ts · G7.6 |
| 1538–1538 | 1 | 17 | `view(0, 0, 0);` | packages/core/warm.ts · G7.6 |
| 1539–1539 | 1 | 17 | `render(1, 1, 1, 1);` | packages/core/warm.ts · G7.6 |
| 1540–1540 | 1 | 17 | `render(1, 1, 1);` | packages/core/warm.ts · G7.6 |
| 1541–1541 | 1 | 17 | `await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));` | packages/core/warm.ts · G7.6 |
| 1542–1542 | 1 | 17 | `telegraph.visible = false;` | packages/core/warm.ts · G7.6 |
| 1543–1543 | 1 | 17 | `party.warm(false)` | packages/core/warm.ts · G7.6 |
| 1544–1544 | 1 | 17 | `kit.warm(false, hilt, tipNow);` | packages/core/warm.ts · G7.6 |
| 1545–1545 | 1 | 17 | `warm(false);` | packages/core/warm.ts · G7.6 |
| 1546–1546 | 1 | 17 | `fox?.warm(false);` | packages/core/warm.ts · G7.6 |
| 1547–1547 | 1 | 17 | `vfx.warm(false);` | packages/core/warm.ts · G7.6 |
| 1548–1548 | 1 | 17 | `fx.warm(false);` | packages/core/warm.ts · G7.6 |
| 1549–1549 | 1 | 17 | `render(0, 0);` | packages/core/warm.ts · G7.6 |
| 1550–1552 | 3 | 17 | `const gl=device.getContext() as WebGL2RenderingContext;` | packages/core/warm.ts · G7.6 |
| 1553–1553 | 1 | 17 | `const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);` | packages/core/warm.ts · G7.6 |
| 1554–1558 | 5 | 17 | `if(fence){` | packages/core/warm.ts · G7.6 |
| 1559–1559 | 1 | 17 | `last = performance.now();` | fight/runtime.ts · G8.6 |
| 1560–1560 | 1 | 17 | `$("loading").remove();` | apps/studio/boot.ts · G8.7 |
| 1561–1586 | 26 | 18 | `if (new URLSearchParams(location.search).has("qa")) {` | qa.ts · G7.4 |
| 1587–1603 | 17 | 18 | `if (query.has("teamQA")) {` | qa.ts · G7.4 |
| 1604–1604 | 1 | 19 | `requestAnimationFrame(loop);` | fight/runtime.ts · G8.6 |
| 1605–1605 | 1 | 19 | `canvas.dataset.ready = "true";` | fight/runtime.ts · G8.6 |
| 1606–1608 | 3 | 19 | `let entrant = -1;` | fight/studio-host.ts · G7.5 |
| 1609–1619 | 11 | 19 | `function enterNow() {` | fight/studio-host.ts · G7.5 |
| 1620–1630 | 11 | 19 | `function sceneStart(name: string) {` | fight/studio-host.ts · G7.5 |
| 1631–1645 | 15 | 19 | `function sceneSeek(name: string, t: number) {` | fight/studio-host.ts · G7.5 |
| 1646–1879 | 234 | 20 | `if (studioPage)` | fight/studio-host.ts · G7.5 |
| 1880–1880 | 1 | 21 | `}` | apps/studio/boot.ts · G8.7 |
| 1881–1884 | 4 | 21 | `start().catch((e) => {` | apps/studio/boot.ts · G8.7 |

225 rows (186 statements of start()), 1884 lines; wc -l: 1884
