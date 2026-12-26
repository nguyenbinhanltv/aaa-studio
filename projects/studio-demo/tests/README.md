# The tests of Studio Demo

What is only about this project: its fight, its figures, its moves, its sounds. The Studio's own tests run on harbour and are on [Testing the Studio](../../../docs/development/testing.md), with the gate, the queue for browser tests and how to read frame times.

Two folders, two rules:

- **`tests/*.mjs` run in Node alone**: no build, no browser, and green or skipped in words when HIYUKI's model is not there. `node tools/test/projects.mjs --only studio-demo` runs them all, and so does the release of the project's own repository.
- **`tests/browser/*.mjs` need a build or a browser.** Each stands on a line of its own in `tools/test/suite.sh`, or is run by hand. They are headless and muted; `projects/studio-demo/tests/lib/page.mjs` serves the build for them.

A test here may import the shared helpers of the repository's `tests/lib/`, and nothing of `apps/`: what it needs from there comes through a helper there (`package-files.mjs`, `agent-marks.mjs`).

## In Node

| Test | What it checks |
|---|---|
| `boundary.mjs` | The layers of the project: nothing in `runtime/` or `content/` reaches `studio/`, names a Studio command or a Studio control; the HIYUKI combat take table and the fight state run with no DOM |
| `boundary-render-hooks.mjs` | No file of the project sets a render callback of a scene, which belong to the Studio's registry (`apps/studio/renderhooks.ts`); the four files whose own objects have one are listed, and a listed file that no longer has one fails |
| `clip-words.mjs` | Every clip, part and move name in HIYUKI's motion data has its English |
| `fighter-contract.mjs` | One fighter contract (`PracticeFighter`, `packages/project-api/practice.ts`), through Vite's module loader: the stand-in is a `PracticeFighter` (its walk and run speeds, clip names, flinch and refusals from `stand-in.data.ts`); the Phòng tập's fighters are exactly the folders of `projects/studio-demo/content/practice/fighters` (a `data.ts` and a `fighter.ts`), listed from their data and named nowhere else; Tạ Hồi Yến's module strikes 900, 1100 and 1800 (3800) with her data's shred, hit-stop and heavy third cut, sounds each cut's own row on its swing marker, and dashes and flinches by her data's numbers; Tacet Construct's name, life, strike, break and hurt volume and the fighters' health are written only in their data files, and a hit never depends on `Math.random()`; nothing reads `party`; through the real key and mouse handlers every key does with both fighters what it did before the action map, and no map takes a key of the fight's own; a fixture fighter (`projects/studio-demo/tests/fixtures/fighters/ban-thu`) added to a temporary copy of the project type-checks, is listed, answers its own action on its own key, holds its guard and shows in the sound library, with nothing else edited |
| `sound-registry.mjs` | The sound registry (`projects/studio-demo/content/audio/registry.ts`), the audio modules bundled for Node over a recording AudioContext: keys, recipes, Foley maps, files and uses hold; the sounds a fighter's moves and actions name are slots of the table; nothing else lists sounds; one appended row is baked, played, catalogued and offered a level; a project level reaches every play path |
| `effects-catalog.mjs` | The move layers and the tuned fields the project declares (`studio/effects/catalog.ts`) keep their ids and labels: presets people saved name them |
| `combat-assets.mjs` | Effect meshes and flipbook atlases are readable, with the right format and size |
| `huyet-hoa.mjs` | The Huyết Hoa VFX module: 10 presets, unknown ids refused, finite draw data, pool not exceeded |
| `audio-clock.mjs`, `audio-foley.mjs` | The clip scheduler against an exact device clock (pause, seek, speed, loop, stall) and the PCM mixer with its loader (the bank there, late, missing, broken). No audio device |
| `hiyuki-contacts.mjs` | HIYUKI's moves: fingers on the hilt, wrist, planted foot, neck edge, sword tip. Skipped without her model, which is not in Git |

## In a browser, in the gate

Each takes the build as its first argument, then the parts to run; without one it runs them all.

| Test | Parts | What it checks |
|---|---|---|
| `practice.mjs` | | **Phòng tập** (Practice room): fight keys work only while holding control, R replays the selected clip, Esc gives back the clip and the sword tip; inside it the stand-in fighter walks, runs, brings out the Echo on Q and refuses every other move key with a notice; 0 model bytes and 0 shaders on entry; chunk under 8 KB, loaded only on entry. The marked fighter card and the figure on stage agree, one **Vào trận** shows, T, the bar, the card and the saved choice name the same opponent, the bars show on the shared stage in a fight, and the HUD has no English words. With `AAA_HOI_YEN_VRM` also Tạ Hồi Yến: the three hits, dash travel, misses, cancellation, recovery, return to a paused clip and handing the controls back to the stand-in on another item |
| `start.mjs` | `steps`, `game`, `address`, `qa` | The loading screen runs through the warm-up and counts the megabytes of the cast, nothing of the old game shows under it, and a missing figure of the fight is an error screen that names the file. Without `?item` the fight waits. Outside the Phòng tập there is no HUD, no panel and no word of the old game, and the **Cảnh** layer holds no control of the fight. `?practice` opens the Phòng tập; `?qa` is the bare fight without the Studio's code |
| `items.mjs` | `models`, `missing`, `avatar`, `room` | Each figure on stage as its files have it (triangles, joints, the largest texture), the sword with its sheath, everything framed whole; the words for Tạ Hồi Yến's missing file, said once; a model dropped on the Phòng tập refused in words. `avatar` puts the private `Xie-Huiyan-v2.vrm` that `AAA_HOI_YEN_VRM` names into a store of the test's own: 26 morphs, the sword in hand, the seven clips |
| `moves.mjs` | `strikes`, `layers`, `probe`, `takes` | Each entry of the Tacet Construct plays its strike, slowly and again and again too, with one hit on the bar. Each layer of a strike goes off and on again with no shader program linked and the lights the same. The stand-in fighter has no attack, so there is no hit-stop and no shake to measure. HIYUKI's takes: the hits of a chain, the speed curve, two seeds, **Phát lại** |
| `arenas.mjs` | `keys`, `draws`, `hud` | The three arenas by 1 2 3 and by their row: on the construct no light changes and no shader program is linked; the empty grid draws in 4 calls or fewer, **Sân thủy mặc** (ink-wash stage) in 8; the fight's health bar shows in the old arena alone |
| `lab.mjs` | `load`, `shader`, `compare`, `clips` | A page loads only the set its item needs, and the fight loads behind the cover from a HIYUKI page: its strikes then link no program and allocate no texture. The Shader tab opens on the material of a held move. A take in **So sánh**, with the speed curve. HIYUKI's walk and jog, and the coverage of a move under a dark sky of its own |
| `hiyuki-faults.mjs` | | The motion check on HIYUKI's clips: 47 places in 23 of 124 clips, the 42 folded wrists frame for frame as a second calculation had them and the 5 arms inside the body; none in an idle, a walk, a jog or a greeting, none told twice for a chain or a cut piece; an agent is told the same. A clip that is repaired loses its rows in the list at the top of the file |
| `hiyuki-versions.mjs` | | A kept version of a clip that the project's own rig plays: Violet Sever altered on its way to the page, the three parts changed told and no other, the old body on the frame of the new one at three speeds, and no mesh of the skill's effects drawn until asked for |
| `hiyuki-video.mjs` | `offer`, `film`, `round`, `long`, `sound` | **Record video** off with its reason in the Phòng tập and on a held frame of a fight move; a chain's effects in the film and the joint points of the project's panel not; a move's own floor and sky left out of a turn on black; the size said before 18 s of Water within a third; a move that sounds from one recorded track |
| `effect-sources.mjs` | | HIYUKI's clips are sources that scrub and the construct's two strikes live ones, which stay the source while the fight loads; `?qa` loads no room code and no vendor file; the project's 15 rooms; step 20 on a take, which has no layers of its own. Alone on the machine (`qx`) |
| `sound-library.mjs` | | **Thư viện SFX** (SFX library) with this project's sounds: every row of the registry, region of the Foley bank and cue is listed, found in both languages and grouped by who plays it; what a slot mixes in; the four volumes of the project; the levels of a cue, a step and a recorded line; a Foley bank that does not come |
| `effects-place.mjs` | | The pictures of the project's rooms, 200 kB at most; effects that follow HYK_H1 and HYK_CHAIN_1; an effect at the grip of HIYUKI's katana, on a clip that starts again; one at the blade of the fight within 5 cm |
| `studio-ui.mjs` | `training`, `training-axe [dark]`, `clips`, `screens` | One part at a time, always named. What of the interface only a project with a fight, a boss and a character's own tools can show, by the rules of `tests/studio-ui.mjs`. `training`: the Phòng tập as the seventh tab of the rail, its contract, its practice controls and HUD, live control and back to the same clip, time and pose, what `?practice` and `?qa` ask for. `training-axe`: axe there on its four grounds and with the controls captured. `clips`: a boss's clips on the fight's clock, what an agent is told of them, the mark of every command of the project, every button on three items, the list of HIYUKI's takes with its search box and Ctrl+K. `screens`: the Phòng tập, HIYUKI's tools and Huyết Hoa in both languages |
| `stagekit.mjs` | | The shared stage beside the old arena and the test backdrops, which show only in the Phòng tập; the library's reference room has the corners of the main scene; Huyết Hoa stands on the stage |
| `front-page-links.mjs` | | A picture of the site's front page opens the Studio paused on the frame just seen (HIYUKI's is skipped without her model) |
| `sweep.mjs` `strict` | | The sweep of `tests/studio-sweep.mjs` over this project, and no text of the old game outside the Phòng tập |

`tools/studio/load-budget.mjs` measures the pages of `catalog/sources.json` against `catalog/budgets.json`, also in the gate. `tools/studio/keys-doc.mjs` compares the key table of the [guide](../../../docs/studio/guide.md) with this project's keys there too, as only a project with a Training room and three stages has them all.

## In a browser, by hand

Run them in the queue when you touch the related part.

| Test | Use when |
|---|---|
| `studio-casts.mjs` | The three cinematic casts in their rooms: length, sound, camera, nothing left behind; a picture of each in `work/` |
| `studio-skills.mjs` | **Skill của tôi** (My skills); import the media first with `tools/studio/import-skills.mjs`. Without `assets/studio-skills` it says so and is skipped |
| `studio-vfx-catalog.mjs` | The VFX catalog, one by one; HIYUKI's moves one row each with their versions as chips and their parts folded, and from a move to a shader setting in two clicks |
| `hiyuki-r1.mjs`, `hiyuki-twin.mjs`, `hiyuki-combat.mjs`, `hiyuki-kohaku.mjs`, `hiyuki-performance.mjs` | HIYUKI's moveset, voice and acting |
