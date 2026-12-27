# What the Studio takes from humanoit

**Status: all of it approved by the user, 2026-12-26**: P0 in the morning, P1 and P2 later that day ("tiếp tục làm toàn bộ nâng cấp studio dựa trên humanoit"). **Built by 2026-12-27**, all but HU17, which was dropped after its trial. The full gate on `main` that day: 163 of 165 steps green at once, the other two when run again. Not on the site yet: a release waits for the user's word. Asked for the same day ("REA toàn diện repository humanoit, đối chiếu với aaa-studio, lập kế hoạch nâng cấp tính năng và UI/UX").

[humanoit](https://github.com/nguyenbinhanltv/humanoit) is a browser editor that makes a person with sliders. It was taken apart in [a page of its own](../research/humanoit.md): its architecture and libraries in section 2, its logic, 3D, files and developer tools in 3, its interface and states in 4, the comparison with the Studio in 7.1 to 7.3, and [what must not come over](../research/humanoit.md#74-what-must-not-come-over) in 7.4. This page says what the Studio should build after it, in which order, and how each part is accepted.

**To follow it, four parts are enough:** [What the user gets](#what-the-user-gets), [The roadmap](#the-roadmap), [Open for the user](#open-for-the-user) and [Settled without asking](#settled-without-asking). Each row of the roadmap opens a section with the four things that were asked for: **Learnt from**, **Problem here**, **How** with the files, **Done when**. Paths in `code` exist today; paths in *italics* are made by this plan. A link under "Learnt from" opens the lines in humanoit.

**Short names.** A round is one piece of work with its own tests that the user can merge. **HU** are the rounds of this page, **SD** those of [Studio Demo leaves the source](demo-online.md), **ML** those of the [motion library](motion-library.md). SD2 gives the tests a small project of their own, with SD5 Studio Demo leaves this repository, with SD6 the repository gets a new history. ML1b lets every character stand, walk and run, ML2 makes the shelf for motion files safe, ML7 brings a grey figure and 40 poses. The **gate** is the full run of the tests, about one and a half hours. A value is **held** when it is tried in the Shader tab and not written into the model.

The separately approved [Character Wizard](character-wizard.md) revisits the graph in the workshop. It uses the Studio's own controls and the existing stage. The exclusions for the other editor's rendering system, model topology and services stand.

## What the user gets

- **A Studio that opens, and agents that start.** One broken project no longer keeps the others shut, the tools for agents run on the Node of today, and no answer of an agent is lost. A model or key file is left out by a plain `git add`, and found before it is merged.
- **Values set exactly.** `Shift` makes a drag ten times finer, `Esc` takes it back before you let go, and the code of a colour can be typed.
- **A character looked at properly.** Exactly from the front, both sides, behind or above, with one key each. The picture can be moved, so feet and hands come close. Clay shows the form without paint, each material shows its colours, and later a coat can be put away to look under it.
- **Agents that look where it matters.** An agent sees any side, a hand or a foot, the same view again after a repair, and the view from which you wrote a note. Later a note says which mesh, material and bone you ringed.
- **You know what is not saved**, except the speed curve, the shake and held face shapes, which the Studio does not keep. `Ctrl+S` saves the rest, a model can be downloaded again, and later you can go back to any save that is still kept.
- **A workshop that tells the truth.** Today it can call a stopped job "Done". Later the approved picture stands beside or over the model, and a job can be taken back.
- **Checks that are quick.** The slide of the feet in every clip within seconds instead of six minutes, eight test poses in **Rig**, and, if a trial shows that it works, skin that turns over in an expression is found by itself.
- **A reference video that lies on the figure** after two presses, crown and heel, so size and reach of an effect can be compared.
- **At the end, less heat and a shorter way:** the stage rests under a page that covers it, and a typed name or a right click on the model leads to the setting.

**Not in it:** new characters, motion, effects or sounds, and no sliders that shape a body. humanoit has no sound effects, only a recorded voice that moves a face, and little motion. So for effects and sound the Studio gets the slider that goes ten times finer, the mark for what is not saved, the look of a material in every project and the reference video that fits, and nothing that makes an effect or a sound.

## The roadmap

S, M and L are the size of a round: about one, one and a half, and three hours of an agent's work, without the gate. Only what the last column names has to wait.

### P0 · What helps at once

| | What changes | Size | Waits for |
|---|---|---|---|
| [HU1](#hu1--five-repairs-the-studio-opens-agents-start-no-answer-is-lost) | Five repairs: one broken project no longer stops the Studio, the agents' tools start again, no answer is lost, an answer is told wherever you are, a part of the page that is gone offers to reload | L | done 2026-12-26 |
| [HU2](#hu2--model-and-key-files-stay-out-of-git-licence-notices-go-with-the-build) | A model file, a key file or a file of 5 MB or more that is not on a short list makes the check fail, also on GitHub. The licence notices go with the build | S | done 2026-12-26 |
| [HU3](#hu3--exact-values-and-a-way-back-out-of-a-drag) | A slider ten times finer with `Shift`, `Esc` out of any drag, the code of a colour typed | M | done 2026-12-26 |
| [HU4](#hu4--exact-sides-moving-the-picture-closer-to-arms-and-feet) | Five exact sides with a key each, moving the picture, close to arms and feet | L | done 2026-12-26 |
| [HU5](#hu5--clay-on-every-item-and-materials-that-show-their-colours) | Clay on every item, and the colours and pictures of each material | L | done 2026-12-27 |
| [HU6](#hu6--an-agent-sees-the-right-side-from-the-same-place-again) | For agents: any side, hands and feet, the same camera again, the place of a note | M | done 2026-12-27 |
| [HU7](#hu7--what-is-not-saved-is-said-ctrls-saves-and-a-model-comes-back-out) | A dot with words for what is not saved, `Ctrl+S`, and a model downloaded again | M | done 2026-12-26 |
| [HU8](#hu8--the-workshop-says-what-really-happened) | True words for the end of a job, the warnings of the checks, passed steps to look at while an agent works | M | done 2026-12-26 |

### P1 · New abilities

| | What changes | Size | Waits for |
|---|---|---|---|
| [HU9](#hu9--the-approved-picture-beside-and-over-the-model) | The approved picture beside the model in five steps of the workshop, and over it | L | done 2026-12-26 |
| [HU10](#hu10--before-and-now-and-take-a-job-back) | A copy before a request, with one switch. Then before and now of a job, and taking a job back | L | done 2026-12-26 |
| [HU11](#hu11--say-what-to-change-when-something-is-built-again) | "Build again" takes a sentence and a picture | S | done 2026-12-26 |
| [HU12](#hu12--parts-put-away-and-a-note-that-names-what-is-ringed) | Parts put away and brought back, and a note that names mesh, material and bone | L | done 2026-12-27 |
| [HU13](#hu13--try-the-look-of-a-material-in-every-project) | Try the look of a material in every project, in words and in sensible ranges | L | done 2026-12-27 |
| [HU14](#hu14--go-back-to-any-save) | Go back to any save that is still kept | M | done 2026-12-26 |
| [HU15](#hu15--feet-measured-within-seconds-and-the-worst-places-in-one-picture) | The slide of the feet in every clip within seconds. An agent gets the eight worst places of the arms in one picture | M | done 2026-12-27 |
| [HU16](#hu16--lay-the-reference-video-exactly-over-the-figure) | The reference video laid over the figure by crown and heel | S | done 2026-12-26 |
| [HU17](#hu17--skin-that-turns-over-found-in-every-expression-at-every-strength) | Skin that turns over, found in every expression at every strength. A trial first | M | dropped 2026-12-26: the trial failed |
| [HU18](#hu18--eight-test-poses-in-rig) | Eight test poses in **Rig**. No numbers: their trial failed | S | done 2026-12-26 |
| [HU19](#hu19--a-file-says-what-the-studio-cannot-read-in-it) | A file says at once what the Studio cannot read in it | M | done 2026-12-27 |

### P2 · Speed, polish, tidying

| | What changes | Size | Waits for |
|---|---|---|---|
| [HU20](#hu20--a-covered-stage-rests) | The stage is not drawn while a page covers it | M | done 2026-12-26 |
| [HU21](#hu21--find-a-setting-by-its-name-or-by-pointing-at-the-model) | Find a setting by a word or by a right click on the model | M | done 2026-12-27 |
| [HU22](#hu22--a-view-without-perspective) | The figure without perspective, to hold it against a drawing and to measure right | S | done 2026-12-27 |
| [HU23](#hu23--small-things-and-pages-that-fell-behind) | Two chips over the VFX library, dead code, and the pages that fell behind the code | S | done 2026-12-27 |

P2 is short on purpose. The small interactions that humanoit does well help every day, so they stand higher: the fine drag and `Esc` ([HU3](#hu3--exact-values-and-a-way-back-out-of-a-drag)), a key for each side ([HU4](#hu4--exact-sides-moving-the-picture-closer-to-arms-and-feet)), the dot for what is not saved ([HU7](#hu7--what-is-not-saved-is-said-ctrls-saves-and-a-model-comes-back-out)). In messages, loading and empty places the Studio is ahead already, and its code has little to tidy: a check for dead code runs in every gate.

## Open for the user

**Answered on 2026-12-26 ("Duyệt"), as advised:** P0, begun as SD2 is merged and before the motion library; and the yes for [HU8](#hu8--the-workshop-says-what-really-happened).

**Answered later that day ("Thay repo để sau đi, tiếp tục làm toàn bộ nâng cấp studio dựa trên humanoit"):** all rounds, one row after the other, without a stop after P0. The replacement of the repository ([SD6](demo-online.md#sd6--the-history-and-what-is-left-behind)) waits. "All of it" is read as the yes to the advice of point 3 too, for [HU10](#hu10--before-and-now-and-take-a-job-back) and [HU11](#hu11--say-what-to-change-when-something-is-built-again); nobody asked for those two one by one, so both are named to the user before they are merged.

**Point 4**, the user's finished characters: answered with yes on the same day, for these two trials and with numbers only. Both trials were made and both failed ([HU17](#hu17--skin-that-turns-over-found-in-every-expression-at-every-strength), [HU18](#hu18--eight-test-poses-in-rig)).

1. **How far?** Advice: P0, and then look again. P1 does not begin before that. Each round is useful alone, so the work can stop after any of them.
2. **When?** Advice: P0 as soon as [SD2](demo-online.md#sd2--a-small-package-for-the-tests) is merged, because it moves the tests that every round here extends, and the [motion library](motion-library.md) after P0. The motion library could begin now, since SD1 is merged, so P0 first puts it back by about a day. If it shall not wait, [HU4](#hu4--exact-sides-moving-the-picture-closer-to-arms-and-feet), [HU7](#hu7--what-is-not-saved-is-said-ctrls-saves-and-a-model-comes-back-out) and [HU8](#hu8--the-workshop-says-what-really-happened) go first, because ML1a and ML2 change the same files, and the rest of P0 runs beside it, two rounds at a time.
3. **Three yeses for the workshop**, because its approved plan says otherwise:
   - In P0, [HU8](#hu8--the-workshop-says-what-really-happened): passed steps may be opened to look at while an agent works. Changing stays locked. Advice: yes.
   - In P1, [HU11](#hu11--say-what-to-change-when-something-is-built-again): "Build the head again" and "Build the body again" take a sentence and a picture, and "Make expressions again" takes a picture beside its note. Advice: yes.
   - In P1, [HU10](#hu10--before-and-now-and-take-a-job-back): "Take the job back", a third way to change the step of a character, and the state from before a job stays until the next one begins. Advice: yes, since each try may have cost credits. The first part, a copy before the request, needs no yes.
4. **Your finished characters as a test**, in P1, for [HU17](#hu17--skin-that-turns-over-found-in-every-expression-at-every-strength) and [HU18](#hu18--eight-test-poses-in-rig): may an agent look at them on this computer, to see whether the numbers point at real faults? Only numbers leave the computer, and no picture goes into Git or a pull request. Advice: yes. Without it only the eight poses are built.

**On the day of approval** one pull request of documents writes into the other plans what changes there, and needs no answer if nothing is said: ML1b shows the eyes that look about and the blink in **Test run** and **Finished** of the workshop too; the figure of ML7 takes the light and the roughness of the clay of [HU5](#hu5--clay-on-every-item-and-materials-that-show-their-colours) and stays grey; which rounds do not run beside which; in the [workshop's plan](charakuru.md), sections 2 and 3.3, what the user said yes to; and one line in the [roadmap](../roadmap.md), as "priority P0", because P7 to P12 are milestones there. The corrected pages of [HU23](#hu23--small-things-and-pages-that-fell-behind) go with it.

## Where this comes from

humanoit has little to teach about motion, effects and sound, because it makes bodies. It is good at three things the Studio uses every day: setting a value, looking at a figure, and giving an agent a picture to work with. Ideas were taken from there, checked against the code of both sides by readers who tried to refute them, and tried where a trial was cheap:

| Tried on 2026-12-26, in a separate copy of the Studio | Result | Round |
|---|---|---|
| A project package with a word the Studio no longer knows | `npm run dev` does not start at all | [HU1](#hu1--five-repairs-the-studio-opens-agents-start-no-answer-is-lost) |
| The agents' tools with Node 25.9, with the limit lifted | The store's tests and the test of the tools pass. The browser tests were not run with it | [HU1](#hu1--five-repairs-the-studio-opens-agents-start-no-answer-is-lost) |
| Two writers on one note | A window that had not read the agent's answer took it out of the note's history | [HU1](#hu1--five-repairs-the-studio-opens-agents-start-no-answer-is-lost) |
| A slider in the Shader tab | 62 px long for 200 steps: one pixel jumps three steps. A slider that does its own dragging gives fine steps with `Shift` and the first value back with `Esc`, and the browser's own drag stays out of it | [HU3](#hu3--exact-values-and-a-way-back-out-of-a-drag) |
| A material over a character in one plain colour | The first time 2 new shader programs and a stall of 568 ms, after that 0 and 20 ms. humanoit's grey is weak against the light stage, a warm clay is clear on both | [HU5](#hu5--clay-on-every-item-and-materials-that-show-their-colours) |
| The picture an agent gets | 864 × 612 px. With a window of 1590 × 990 it is 974 × 870, in the same time | [HU6](#hu6--an-agent-sees-the-right-side-from-the-same-place-again) |
| The agents' list of tools | 52,989 of 53,000 bytes. With some words said once instead of three times there is room for this whole plan | [below](#room-in-the-agents-list-of-tools) |
| One click on a body of 84,100 triangles | 143 ms with the search of three.js, 7 ms when each point is posed once | [HU12](#hu12--parts-put-away-and-a-note-that-names-what-is-ringed) |
| The slide of the feet, on the walk of the sample character | Read by seeking: four times the same to the last digit, 13 ms together. Played as today: 6.8 s, and the numbers wander | [HU15](#hu15--feet-measured-within-seconds-and-the-worst-places-in-one-picture) |
| The worst strength of an expression by a formula | 36 expressions on 99,840 triangles in 41 ms, the same strength as a sweep in a thousand steps | [HU17](#hu17--skin-that-turns-over-found-in-every-expression-at-every-strength) |
| The stage under a page that covers it | About 60 drawings a second. Under the VFX library the browser takes 26 % of a processor core, and 6 % with the drawing left out; under the SFX library 36 % and 10 % | [HU20](#hu20--a-covered-stage-rests) |
| The shared stage through a very long lens, from 40 m | A flat picture with one camera. The near plane has to move along, or the depth is only 1.6 mm fine. The 94 m that the round needs were not tried | [HU22](#hu22--a-view-without-perspective) |

## P0 · What helps at once

### HU1 · Five repairs: the Studio opens, agents start, no answer is lost

| | |
|---|---|
| **Learnt from** | Every file is read on its own. One that is broken is left out and named, and the rest loads ([the library](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/community.js#L11-L20)); a package that cannot be read stays in the list, with its error in place of its contents ([the list](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/settings/accessories.js#L32-L48)). The agents' server is started with the very Node that runs the program, not with whatever `node` means that day ([the start](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/companion/main.mjs#L60-L61)). A save names the state it was made from, and an older copy never goes over a newer one ([the rule](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/storage.js#L52-L58)). The words of a browser for a missing part become advice: load the page again ([the errors](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/platform/module-errors.js#L1-L14)) |
| **Problem here** | Five faults, each found or tried on 2026-12-26. **1.** One mistake in one `project.json` ends `npm run dev` for every project, with a stack trace. It happens on this computer today: a package still names an ability that has left the Studio. **2.** The tools for agents do not start here: they take Node 24 only, and `node` is version 25.9. Every call answers with a sentence about the version. **3.** An answer can be lost. When the page holds an older copy of a note and you press "Not yet", the agent's newer answer is gone from the history, and the page is told that all went well. **4.** That an agent has answered is told only while the Notes tab is open. **5.** A tab that was open while the online Studio was updated asks for a part that is gone, and offers only "Try again" |

**How.** Each repair is a commit of its own.

| File | Change |
|---|---|
| `tools/project-packages.ts`, `vite.config.ts` | On a person's own computer a broken package is left out and named. A build still stops on it, and so does the hosted server (`apps/host/server.ts`) |
| `apps/studio/home.ts`, `index.html` | The list of projects has a card for it, with the reason and the file to repair |
| `apps/mcp/index.mjs`, `apps/package.json`, `package.json`, `tools/studio/connect.mjs` | The upper limit goes up to the versions that pass the tests: 26 is the long-term version now, 24 stays. The connection is written with the path of the Node that made it, so another `node` in front of it does no harm. The same sentence in the [Quickstart](../../apps/docs/src/content/docs/start/quickstart.mdx) and its neighbours, in both languages |
| `tools/vite-studio-notes.ts`, `apps/api/notes.ts` | The page's copy of a note is joined with the stored one by `joinNotes()`, as deliveries are today. Every entry of both stays, the state is the one you pressed |
| `apps/studio/notes.ts` | While a note waits for an agent, the page asks for news in every tab and every workspace, as the workshop does for its job (`apps/studio/avatar/workspace.ts`) |
| *apps/studio/ui/chunks.ts*, `apps/studio/ui/lazy.ts`, `apps/studio/vfx/labhost.ts`, `apps/studio/toast.ts` | "Reload the page" beside "Try again" when a part of the Studio is gone, in a panel and in the message about a test room. For that a message can carry two buttons. The question about unsaved work comes as always |

**Done when**

- With one broken `project.json` beside a right one the Studio starts, the terminal names folder and reason in one line, and the list shows both. A build into `work/<name>` and the hosted server still refuse.
- The tools for agents start with Node 24.14, with the newest 24 and with 26, and refuse 22 in one sentence that says what to install. Tried on 2026-12-26 with the limit lifted in a separate copy: with 25.9 the store's tests and the test of the agents' tools pass.
- An agent answers while the page holds the older copy, and the user presses "Not yet": four of four entries are stored. The same holds with two windows, with a clock one hour off, and online.
- With the Notes tab closed, and in another workspace, an agent's answer is told within ten seconds. While no note waits, nothing is asked.
- A part that answers 404 shows both buttons, and with unsaved work the browser asks before it reloads.

**Tests:** `tests/project-registry.mjs`, `apps/api/tests/registry.test.ts`, `tests/mcp.mjs`, `apps/api/tests/notes.test.ts`, `tests/studio-notes.mjs`, `tests/vfx-library.mjs`.

### HU2 · Model and key files stay out of Git, licence notices go with the build

| | |
|---|---|
| **Learnt from** | Every file Git holds is compared with forbidden paths, endings and one size, on each pull request ([the rules](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/scripts/package-audit.mjs#L49-L58), [the check](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/scripts/package-audit.mjs#L129-L144)). The notices of the packages are written by a program, and compared again on GitHub ([the notices](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/scripts/licenses.mjs#L10-L37)) |
| **Problem here** | A private character gets into Git with one `git add`: only `.blend`, `.zip` and one model by name are held back. This repository is public, so what was pushed once can be read by anybody. The check of the folders runs by hand and in the gate only, walks seven folders on the disk and not what Git holds, and GitHub does not run it. The online Studio hands out three.js and three-vrm, and both licences ask for a notice that the build does not carry |

**Done on 2026-12-26**, before HU1, because SD6 waits for it. Two things came out differently: six files are on the list and not ten, since SD5 took `public/` away, and the check plants its files itself with `--self-test`, which GitHub runs too. The notices lie at `assets/licenses.md` in the Studio's build and at `landing/licenses.md` in the front page's.

**How.** Two commits.

| File | Change |
|---|---|
| `.gitignore` | A plain `git add` leaves out `.vrm`, `.vrma`, `.glb`, `.gltf`, `.fbx`, `.obj`, `.psd`, `.charakit`, key files, `.npmrc` and `.env`. Exceptions stand below: what is tracked today, and `tests/fixtures` |
| `tools/test/layout.mjs` | Goes through every file Git holds or has staged, in all folders: none of these endings and no file of 5 MB or more, except those in a short list with the record of their rights. Today ten files belong in that list |
| `.github/workflows/studio.yml` | Runs this check on each pull request. [SD3](demo-online.md#sd3--the-documents) planned that step; it comes with [SD4](demo-online.md#sd4--the-site-is-built-from-both) |
| `vite.config.ts` | The build writes down the licences of the packages it contains, which Vite can do by itself (`build.license`). Tried on 2026-12-26: one line, and a file of 3.4 KB for the three packages |

**Done when**

- `git add .` leaves a planted `.vrm`, a key file and a `.env` alone. Added by force, each of them makes the check fail with path and reason, and so does a file of 6 MB with any ending. On today's files it passes.
- The build has a file with the notices of three.js and three-vrm, and the hosted server answers its address.

**Tests:** `tools/test/layout.mjs` with files planted in a folder of its own, `tests/hosted.mjs`.

**Watch out:** the check sees names and sizes, not contents. Pictures, films and texts of a private character pass. An agent runs it before the first push of a branch, not only in the gate. SD4 changes the same file of the workflow: not beside it. The round has to be in before [SD6](demo-online.md#sd6--the-history-and-what-is-left-behind) gives the repository a new history. SD5 takes `public/` away and with it some rows of the list.

### HU3 · Exact values, and a way back out of a drag

| | |
|---|---|
| **Learnt from** | `Esc`, a drag the system breaks off and a window that loses the focus all put the first value back ([the pose handle](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/pose-gizmo.js#L215-L280)). `Shift` makes a drag ten times finer ([the stepper](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/nixie/stepper.js#L5-L43)). A gesture that ends where it began leaves no undo step ([the editor](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.js#L266-L272)). The reset says which value it returns to ([the rows](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/ui.js#L128-L139)). The code of a colour can be typed ([the colour](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/material-panel.js#L77-L89)) |
| **Problem here** | The slider of a row in the Shader tab is 62 px long for 200 steps: one pixel jumps three steps, and nothing makes it finer. A drag that goes wrong cannot be taken back while the button is down, because `Esc` belongs to dialogs and commands and the value stays. When the system breaks a drag off, the half-way value is kept, and the handle in Proportions even saves it on the server. The code of a colour is shown, but cannot be typed or pasted. The reset does not say to which value it goes back |

**How**

| File | Change |
|---|---|
| `apps/studio/ui/slider.ts` | The slider does its own dragging and stays the browser's own control for the keyboard and for screen readers. With `Shift` the hand goes ten times as far for one step; the step itself stays. `Esc` gives the first value back. Tried in Chrome on 2026-12-26: the browser's own drag stays out of it |
| *apps/studio/ui/gesture.ts*, `apps/studio/studio.ts` | New: the one drag that runs on the page, and how to give it up. It hears `Esc` before dialogs and commands do |
| `apps/studio/ui/history.ts` | `begin()` with `end()` and `cancel()`. A drag that is given up, or ends where it began, leaves no step, and what could be redone before it still can |
| `apps/studio/ui/bars.ts`, `apps/studio/vfx/skill.ts`, `apps/studio/avatar/steps/proportion.ts` | The bars of the timeline, the points of the speed curve and the handle in Proportions use it. Given up, by `Esc` or by the system, means: nothing changed, nothing sent |
| `apps/studio/ui/field.ts` | The code of a colour becomes a field (`#ff8800`, `ff8800`, `#f80`). The arrow keys in a number box go by the row's own step, with `Shift` by ten steps. The reset names its value |
| `docs/studio/guide.md` | One sentence on `Shift`: finer with the mouse, ten steps with an arrow key |

**Done when**

- On the 304 px inspector a value from 0 to 1 is set to exactly 0.35 with the mouse alone. Typing it goes on working as today.
- `Esc` and a broken-off drag on a Shader row, a bar, a curve point and the handle in Proportions: the value is the one from before, undo and redo hold the same steps as before, the handle sends nothing, and no dialog closes.
- `#f80`, `ff8800` and a pasted `#FF8800` give the same colour. A text that is no colour gives the old one back.
- Every slider still answers the arrow keys, `Home` and `End`, and axe finds nothing in either theme.

**Tests:** `tests/studio-history.mjs`, `tests/lib/studio-ui-fields.mjs`, `tests/studio-lab.mjs`, `tests/timeline-effects.mjs`, `tests/timeline-sounds.mjs`, `tests/studio-avatar-step4.mjs`, `tests/lib/studio-workshops-skill.mjs`, `tests/studio-undo.mjs`.

**Watch out:** scrub bars and the divider of a comparison are sliders too and keep no first value. The eleven sliders of the test rooms and the two of each paint pad get the finer drag and `Esc`, but no number box. The measuring line, the ring of the gaze and the edges of panels keep the drag they have. The stepper comes from humanoit's folder `nixie`, which has a licence notice of its own.

### HU4 · Exact sides, moving the picture, closer to arms and feet

| | |
|---|---|
| **Learnt from** | The named views are one small table of angles that buttons, keys and agents all read ([the table](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/view.js#L5-L7)). Angle and framing are two choices of one camera: turning keeps the point looked at, and a close view keeps the angle when no side is asked for ([both](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/view.js#L213-L231)). humanoit's own list does that only for torso, hips and legs and turns the camera for the rest ([the list](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.js#L630)); here the angle always stays. Moving the picture goes by the depth of the point looked at, so what one looks at stays under the pointer ([the move](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/view.js#L232-L239)). Hands and feet are framed by the box round their joints ([the box](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/view.js#L144-L153)) |
| **Problem here** | "Whole body" stands 20° to the side, "Portrait" 16°, "Behind" 17°. No view is exactly from the front, the side, behind or above, and looking down stops at 72°. The picture always turns about the middle of the body and cannot be moved, so feet and hands cannot be brought near; an agent can ask for an arm, a person cannot. Another item puts the angle back, so two characters cannot be compared from the same side. The Studio's own study names both as findings ([the camera](../research/studio-features.md)) |

**How.** Two commits: first the exact sides, then moving and **Close to**.

| File | Change |
|---|---|
| `apps/studio/stagekit/shots.ts` | A second table, as angles only, round the figure's own front: front 0°, right side −90°, left side +90°, behind 180°, all at height 0; above 89.9°, with the front at the lower edge of the picture. The three shots stay as they are |
| `apps/studio/camera.ts` | Turns to an exact view by the shorter way round and shows its name. It is held until the user turns the picture or chooses another view, and it leaves out what a clip adds: its turn, its lift and its close-up. Every drag may look down to 89.9°. `Shift` and a drag, or the middle button, moves the picture. That writes the same `near` a found place writes today; the exact place is kept while one drags and rounded only for the link, because from 0.4 m a millimetre is four pixels |
| `apps/studio/state.ts`, `apps/docs/src/schemas/qa-bundle.schema.json` | An exact view is a new word in the field `shot`. Links from before have none of these words and open as they did, also one with `cam=0,0,1` |
| `apps/studio/mount/staging.ts` | One command for each view, with keys that lie as on a number pad and work on the row of digits too: `5` front, `4` right side, `6` left side, `7` behind, `8` above, `0` all of it from the side one looks from. `Alt+Shift` and the arrows move the picture. In some clips and beside the dummy the camera counts its sides from 20° or 66° beside the figure's own front; an exact view counts from the figure itself |
| *apps/studio/closeup.ts*, `apps/studio/faults.ts` | New: left arm and right arm, moved here, and the feet |
| `apps/studio/mount/topbar.ts`, `apps/studio/mount/offers.ts` | The select of the camera's bar gets three groups: **Angle**, the three shots of today; **Exact view**, with the key in the row; **Close to**, with both arms, the feet and **All of it**. No new button |
| `apps/studio/mount/onstage.ts` | Another item keeps an exact view. Any other view goes back to its shot, as today |
| `apps/studio/mount/library.ts`, `apps/studio/ui/keymap.ts` | The line with the gestures gets "Shift and drag to move". A digit of the number pad counts as the same digit of the row, which it does not today |

**Done when**

- For each of the five views the camera stands within 0.002 rad of the table, measured from the model's own front, also in a clip with a camera of its own and with the dummy out.
- After `Shift` and a drag of 200 px, what lies as deep as the point looked at has moved by 200 px, give or take 2, from 0.4 m, 1 m and 4 m. Two hundred drags of one pixel give the same as one drag of 200. Pressing without moving changes no pixel, also on a weapon and on a figure that hovers.
- Close to the feet: in a walk on the spot no frame has an ankle or a toe outside the picture.
- The three shots give the same eye and target as today, and links from before open as they did.
- No key does two things, with single keys off none of them acts, and nothing compiles a shader program.

**Tests:** `tests/studio-character.mjs`, `tests/lib/studio-ui-dock.mjs`, `tests/lib/studio-ui-keyboard.mjs`, `tests/lib/studio-ui-links.mjs`, `tests/studio-faults.mjs`, `tests/studio-agent.mjs`, *practice.mjs* among Studio Demo's own tests, and the golden pictures.

**Watch out:** this round takes the arm view out of `apps/studio/faults.ts`; ML1a later finds only its two rules there. `1` to `3` go on choosing the ground in the Training room. While a line is measured, every drag belongs to the line, and its message says so. On Windows `Alt+Shift` pressed alone changes the language of the keyboard: try the four keys there with two languages first, and leave the four commands without a key if they disturb.

### HU5 · Clay on every item, and materials that show their colours

| | |
|---|---|
| **Learnt from** | The ways to check a figure are rows of data, kept apart from the look itself; clay is one material over the whole figure, and its colour and roughness are settings with a first value ([the rows](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/preview-pipelines.js#L49-L69)). Here they are fixed, so that two pictures can always be compared. An unknown mode in a saved project falls back to the full look instead of breaking it ([the reading](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/preview-pipelines.js#L122-L124)). Each layer shows a swatch beside its name ([the layers](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/clothing/panel.js#L123-L160)) |
| **Problem here** | Paint hides the form: a dent or a twisted arm is easier to see on one plain colour, and there is no such view. Wireframe and weights exist, but only for models with a skeleton; no link and no note keeps them, and an agent cannot ask for them. The Materials tab names every material and shows not one colour or picture, and two materials of one name cannot be told apart. Nothing says that the Studio draws the main colours of a VRM at 0.55 of the file's |

**How**

| File | Change |
|---|---|
| `apps/studio/rig.ts` | Clay becomes the fifth mode of the table that is there. It is drawn in the body's place, as the wireframe is, so the model's own materials are never touched. Its light hangs on the camera: two characters are always lit the same, and no light is added to the stage. Cut-out hair stays cut out. All modes go through one function that waits for the compiling before it switches |
| `apps/studio/mount/character.ts` | The bar on the picture with **Skeleton** and **Wireframe** gets **Clay**, and shows for weapons and models without bones too. Clay stays when another item is chosen, so that two can be compared; weights go back, because their bone is gone |
| `apps/studio/characters/model.ts`, `apps/studio/characters/vrm.ts` | Each material gets an id that is the same after a reload, made as in `apps/studio/shaderkeys.ts`, its colours as in the file and as on the stage, and its textures |
| `apps/studio/characters/materials.ts` | A swatch with its code for each colour, "on the stage" where the two differ, and small pictures of the textures |
| `apps/studio/state.ts`, `apps/studio/mount/statehost.ts`, `apps/studio/project/place.ts`, `apps/docs/src/schemas/qa-bundle.schema.json` | The mode, and the bone for weights, is in the state, so links and notes keep it. The view that is saved with the project does not: a project opens in **Original**, and the mode never counts as unsaved. What a link names and the model does not have is said |
| `apps/studio/video/film.ts` | A film is made as the stage stands, and its window says so before it starts |
| `apps/studio/agent/act.ts`, `apps/mcp/window.ts` | After HU6, which frees the room in the list of tools: an agent asks for a picture in clay or as wireframe with `show`. Every picture says in words when a mode is on |

**Done when**

- The first change to any mode, with no tab opened before, compiles nothing after the switch, and in no frame is the body missing. Without that care the first change stood still for 568 ms (measured on 2026-12-26).
- On a VRM, a weapon and a model without bones the numbers of the model and of the lights are the same in every mode. After **Original** the picture is the same, pixel for pixel, as before.
- The clay reads on the light and on the dark ground. In the trial `#c79a80` was clear on both; humanoit's first grey `#b8b8b9` was weak on the light one.
- Every card has a colour or a small picture, and the colours of the file are right within 1 of 255.
- A link and a note open the same mode. A project saved in clay opens in **Original**.

**Tests:** `tests/studio-workshops.mjs`, `tests/studio-character.mjs`, `tests/lib/studio-ui-links.mjs`, `tests/lib/studio-ui-screens.mjs`, `tests/docs-contracts.mjs`, and axe in both themes.

**Watch out:** see-through layers (blush, the light in an eye) turn solid or vanish in clay: each model's face is looked at once. The outline of a VRM is a copy of its material and gets no card of its own. ML7 brings a grey figure and takes light and roughness of this clay; its colour stays grey. ML5 changes `apps/studio/mount/character.ts` too: not beside it.

### HU6 · An agent sees the right side, from the same place again

| | |
|---|---|
| **Learnt from** | One call gives several sides in one picture and puts the camera back whatever happens ([the sides](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/controls.js#L15-L48)). A picture taken with the camera as it stands carries a key of it ([the key](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/controls.js#L93-L110)); for the close-up of a garment the key can be handed back, and the picture is refused when the camera is another one ([the refusal](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/garment-capture.js#L95-L97)). A table leads from what looks wrong to what shows it, and after two tries without gain the agent changes course ([the table](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/skills/humanoit-fitting/SKILL.md?plain=1#L23-L38), [the rule](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/skills/humanoit-fitting/references/first-pass.md?plain=1#L74)) |
| **Problem here** | An agent can ask for five views: from 20° beside the front, the head, behind and the two arms. There is no exact side, no hand and no foot. For an arm the camera picks its side from the pose, so after a repair it stands elsewhere, and the two pictures cannot be compared. A note keeps the user's whole view, but an agent cannot take a picture from there |

**How**

| File | Change |
|---|---|
| `apps/mcp/window.ts` | Three new arguments of `take_picture`. `round`: up to four sides in one picture, in degrees round the figure as the Studio's camera counts them (0 front, 90 its own left, 180 behind, 270 its own right); with `camera` it goes round that part. `spot`: the camera of an earlier picture again; every answer gives its own, and it goes with item, clip and frame only. `note`: the place of a note as the user saw it, alone. What does not go together is refused with the reason |
| `apps/mcp/window.ts` | `camera` also knows `left_hand`, `right_hand` and `feet`, in `window_open` and `take_video` too, and `full` is described as what it is, 20° from the front |
| `apps/mcp/window.ts`, `apps/mcp/tools.ts` | The list of tools may have 53,000 bytes and has 52,989. Words that several tools share are said once; that pays for this round and leaves [room for the others](#room-in-the-agents-list-of-tools) |
| `apps/mcp/window.ts` | The hidden browser opens 10 px narrower and 10 px lower, 1590 × 990. The side bar folds by the width and the dock by the height, and the picture grows from 864 × 612 to 974 × 870 px, no slower (measured on 2026-12-26) |
| `apps/studio/agent/act.ts`, `apps/studio/mount/agent.ts`, `apps/studio/camera.ts` | The sides as cells with their words in one sheet, as several frames are today. The camera gives its place as six numbers and takes them back. With `note` the whole view of the note comes back, and what can no longer be shown is named |
| *apps/studio/closeup.ts*, `apps/studio/mount/topbar.ts`, `apps/studio/mount/offers.ts` | Hands, square to the palm, beside the arms and the feet of HU4, and as two more rows in **Close to** for the user |
| `docs/studio/agents/pictures.md`, `docs/studio/agents/motion.md` | "Which picture shows it" in seven rows, and three rules: compare only pictures from the same spot; after three tries at one fault without gain stop and say what is left; what no picture showed is "not seen" |

**Done when**

- `round: [0, 90, 180, 270]` gives one picture with four labelled cells, each within half a degree of what was asked, also with the dummy out.
- Hands and feet are whole in the picture on a VRM, on a VRoid and on a Mixamo file. An item without these bones is refused with the words that work.
- A `spot` given back after another item stood on the stage: eye and target within 1 mm, in the hidden browser and in a window of another size.
- A picture by `note` has the clip, the frame and the camera of the note. Of a private model there is none, as today.
- The list has 32 tools and stays under 53,000 bytes. A Studio from before this round says that it is too old.
- A fresh agent finds three planted faults (a folded wrist, a sliding foot, a coat through the leg) with three pictures each at most.

**Tests:** `tests/mcp.mjs`, `tests/studio-agent.mjs`, `tests/studio-faults.mjs`.

**After** HU4. Best before ML9, whose agent corrects a pose by looking at it, and which needs room in the same list; ML8 changes `apps/mcp/window.ts` too. **Watch out:** in an open window the user sees the camera turn for about a second; then it stands where it was.

### HU7 · What is not saved is said, `Ctrl+S` saves, and a model comes back out

| | |
|---|---|
| **Learnt from** | The head of every panel says when the last save was, and has the save button with its key ([the head](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/shell.js#L142-L161)). The document is compared with the saved one at set moments, and turning the camera is no edit ([the comparison](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/projects.js#L42-L52)). The window for the way out says of each file what is in it ([the rows](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/dialogs.js#L247-L264)) |
| **Problem here** | The Studio knows very well what is not in the project yet, but says it only inside the Assets dialog, for sound levels in the SFX library, in the question on closing and at the next opening. Saving goes through that dialog or the button of the SFX library: no key, no command. An agent is not told that the screen holds newer work than the project. And a model that went in cannot be got out again: there is no button, although the server gives the file |

**How.** Two commits: saving first, then the way out.

| File | Change |
|---|---|
| *apps/studio/project/unsaved.ts* | New: a signal with the names of the parts that are not saved and the time of the last save. It looks once a second, not on each frame, and rests while the page is hidden |
| `apps/studio/project/session.ts`, `apps/studio/project/place.ts` | The list is split. The view alone (camera, clip, tab, mode) lights no mark; held shader values do. A drawing in an effect room cannot be saved in a project: the question on closing goes on naming it, the mark leaves it out |
| *apps/studio/project/save.ts*, `apps/studio/sfx/levels.ts`, `apps/studio/project/panel.ts` | New: the saving that the SFX library has for itself today, for everybody. Two windows are joined and asked about as before. With **Assets** open, `Ctrl+S` presses that dialog's own save, with its edits and the files that wait, and a save made elsewhere on the same page is not told as one of another window |
| `apps/studio/mount/commands.ts`, `apps/studio/ui/keymap.ts` | The command **Save the project** with `Ctrl+S`. It is taken before every other rule: in a text box, over every dialog and in the Training room under control, so that the browser's own save window never opens. It is never switched off, because the keymap passes on the key of a command that is; with nothing to save, or without the right to, it says so |
| `apps/studio/ui/shell.ts` | A dot on the Project button and the words "Project, not saved: presets, sound levels", with the time of the last save |
| `apps/api/editor.ts`, `apps/api/routes/store.ts` | The answer about the document gets the time of the last save |
| `apps/studio/agent/act.ts`, `apps/mcp/window.ts`, `apps/studio/agent/marks.ts` | `window_state` names the parts that are not saved. Saving what the window holds stays the user's and is refused to agents |
| *apps/studio/ui/download.ts*, `apps/studio/project/panel.ts` | **Download** beside **View in 3D**, for the version one looks at, with its size. One function saves a file from the page, in place of seven copies |

**Done when**

- A preset is saved, an effect placed, a uniform held or a level moved: within 1.5 s the button has the dot and names that part, also when only the icons show.
- Turning the camera, choosing a clip and ten seconds of playing light nothing.
- `Ctrl+S` on the stage, in a text box, with the guide open, with `Ctrl+K` open and in the Training room under control saves once. With a changed name and a waiting file in **Assets** it saves both. With nothing to save, no request is sent.
- One look takes under 1 ms, and nothing is written to the page while nothing changes. The look the Studio has today took 0.4 ms at most in Studio Demo (200 times on 2026-12-26).
- A person who may only look sees no mark, and is told why on `Ctrl+S`.
- The file that comes out has the SHA-256 of its version, the newest and an older one, and ends in `.vrm` or `.glb` once. A guest of a shared project has no button. A finished character keeps its own way out in the workshop, which asks for the author first.

**Tests:** `tests/project-windows.mjs`, `tests/studio-sfx.mjs`, `tests/lib/studio-ui-keyboard.mjs`, `tests/studio-project-models.mjs`, `tests/studio-agent.mjs`, `tests/mcp.mjs`, `tests/project-rebase.mjs`, `apps/api/tests/editor.test.ts`, `tests/api-calls.mjs`.

**After** HU6, only for the words to agents. **Watch out:** the speed curve and the shake are kept only once they are saved as a preset, and held face shapes nowhere, not even in the browser. The mark does not name them, and the guide says so. ML2 changes `apps/studio/project/session.ts` too: not beside it.

### HU8 · The workshop says what really happened

| | |
|---|---|
| **Learnt from** | One function turns the time of the last report into a state, and a second one says who waits for whom. The page and the agent read the same answer ([the state](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/status.js#L4-L12), [who waits](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/status.js#L77-L106)). When two minutes pass without a report, the card says when the last one was ([the card](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/NodeCard.jsx#L136-L144)). A refused set of pictures does not come back for approval by itself: at least one of them has to be sent again ([the mark](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/model.js#L371-L378), [the check](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/model.js#L187-L191)). Whether it is really another picture is not looked at there; the comparison below is the Studio's own step |
| **Problem here** | Three sentences are untrue. A job the user stopped is told as "Done", when it starts and ends at the same step. A finished free request is told as "Cancelled". "Go back" says that the earlier version is kept so that you can restore it, and nothing restores it. Two things the server knows are not said: the warnings of the spring, expression and gaze checks, and when the agent last reported, before 30 minutes are over. Nobody notices that a job ended with nothing changed. In English the Delete button is not red, because the code looks for the Vietnamese word. And while an agent works, the passed steps cannot even be looked at |

**How**

| File | Change |
|---|---|
| `apps/api/avatar/requests/store.mjs`, `apps/api/avatar/server-requests.mjs` | An ended job keeps its kind and its true end. `complete()` compares what the job had to make with the state from before, and names what is the same. It refuses nothing. The answers to the page and to the agent carry both |
| `apps/api/avatar/requests/kind.mjs` and four of the files in `apps/api/avatar/requests/kinds` | `made()`: the SHA-256 of what this kind makes. For the marked pictures, a mesh built again, expressions made again and the free request |
| `apps/studio/avatar/steps.ts`, `apps/studio/avatar/workspace.ts` | One function gives the words for the end of a job, for the log and for the message. "Go back" says what is true: the work after this step is gone from the character, and **Go back on a copy** keeps it. The tone of a button is said, not guessed from its label |
| `apps/studio/avatar/requests.ts` | "Last report 4 min ago" while an agent works |
| *apps/studio/avatar/steps/checks.ts* | New: the warnings of the checks in Rig, Expressions, Test run and Finished, in the Studio's words |
| `apps/studio/avatar/steps/steps13.ts` and the step bar in `apps/studio/avatar/workspace.ts` | Passed steps open to look at while the agent works. Changing stays locked, on the server as today. The user said yes on 2026-12-26; the plan of the workshop says so now ([its section 3](charakuru.md#3-target-design)) |
| `apps/studio/avatar/api.ts`, `apps/studio/avatar/mock.ts` | The new fields of a job, also in the stand-in that two of the tests run on |
| `apps/mcp/tools.ts`, `apps/mcp/changes.ts` | `workshop_status` says how the last job ended and when the agent last reported; `workshop_request` hands on what stayed the same. No new tool: 168 bytes more in the list of tools, and 180 fewer because `try` is described by two words |

**Done when**

- For all nine kinds and all five ends (finished, stopped while the agent works, taken back before it began, failed and closed, closed after 30 minutes without a report) the log, the message in another workspace and the saved job say the same: 45 cases, no difference.
- A character with three warnings shows three rows in each of the four late steps, in both languages, without Japanese for the known ones. Without warnings there is no such section.
- Two pictures are marked and one comes back the same: the job completes, and the step, the log and the agent's answer name exactly that one.
- While a job runs, every passed step opens, and no control in it sends a change.
- No sentence of the workshop promises a way back that does not exist.

**Tests:** `tests/avatar-requests.mjs`, `apps/api/tests/workshop.test.ts`, `tests/studio-avatar.mjs`, `tests/studio-avatar-requests.mjs`, `tests/studio-avatar-steps57.mjs`, `tests/api-calls.mjs`, `tests/mcp.mjs`.

**Watch out:** ML2 changes the files of the workshop's server too, so this round is merged before ML2 begins. A real way back from a job is HU10.

## P1 · New abilities

### HU9 · The approved picture beside and over the model

| | |
|---|---|
| **Learnt from** | Beside or over, with one slider between picture and model ([the slider](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/reference-board.js#L33-L48)), in one live 3D view ([the board](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/reference-board.js#L612-L694)). The place of a picture is kept in the model's metres. A body has its zero on the floor and is placed by crown and soles ([the body](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/reference-data.js#L73-L78)); a face has it at the head joint and is placed by the line of the eyes and the chin, which the user marks ([the face](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/reference-data.js#L24-L39)) |
| **Problem here** | In Meshes the user takes or refuses a shape that may have cost credits or half an hour of work, and none of the eight approved pictures is on the screen. Rig, Expressions, Test run and Finished show none either. A picture behind the model exists only in Proportions, closed up in that step |

**How.** Three commits: **Beside** first, because it is the larger help for the smaller price; then code that only moves; then **Over**.

| File | Change |
|---|---|
| *apps/studio/avatar/steps/reference.ts*, `apps/studio/avatar/workspace.ts` | New: off or **Beside**, with the picture of the side one looks at. The page reads the addresses of all eight pictures with each character already and throws them away; now it keeps them |
| `apps/studio/avatar/steps/mesh.ts`, `apps/studio/avatar/steps/late.ts`, `apps/studio/avatar/steps/images.ts` | Each step says what it shows. `Shift+S`, today only in Images, becomes the key for all of them |
| `apps/studio/avatar/stage.ts` | More than one frame on one side, so the figure stands beside them and not under them |
| *apps/studio/avatar/steps/flat-view.ts*, `apps/studio/avatar/steps/proportion.ts` | The second commit: loading a picture, finding the figure's first and last row in it, and drawing the model flat into a frame with the one renderer move out of Proportions unchanged |
| *apps/studio/avatar/steps/reference.ts*, `apps/studio/renderhooks.ts` | The third: **Over**, with a slider from picture to model, and one more row in the order of drawing, after the views of Proportions. The body pictures lie over the whole figure, the head pictures over the head mesh in Meshes. On a whole figure a head picture stands beside only, because nothing says where its chin is |

**Done when**

- `Shift+S` shows the approved picture beside the model in all five steps, and a second press puts it away. In Images it does what it does today.
- **Over** is off, with the reason, while a joint is turned or a motion plays. **Beside** always works: Test run and Finished open with the walk playing.
- Without a mark by the user, both ends of the four body pictures lie within 1 % of the figure's height, and in Meshes both ends of the four head pictures within 1 % of the head's. The ends of a body picture are the top of the neck and the soles, not the crown: the agent draws the body without its head ([the contract](../../.agents/skills/character-images/references/part-contract.md)).
- One slow turn changes the picture exactly four times, and writes nothing to the page in between.
- A press compiles no shader program. After the step is left, geometries and textures are back at their number.

**Tests:** `tests/studio-avatar-over.mjs` for **Over**; `tests/studio-avatar-steps13.mjs` and `tests/studio-avatar-steps57.mjs` for **Beside**; `tests/studio-render-hooks.mjs`, whose list `LATER` takes the new row. `tests/studio-avatar-step4.mjs` and `tests/avatar-proportion.mjs` stay green without a change after the second commit. The test draws the sample VRM from its four sides itself, so that the right answer is known.

**After** the part of [SD2](demo-online.md#sd2--a-small-package-for-the-tests) that moves the tests of the workshop. **Watch out:** "left" in the eight pictures is the character's own left; a sample with a mark on one side proves it. The approved picture is a drawing, so what does not fit may be the picture. That is why no score is shown ([what the pilot found](character-sources.md)).

**Done on 2026-12-26.** Measured on the sample figure from its four sides: at most 0.7 % of its height off. The picture stays an image of the page over the canvas, so it costs no memory of the graphics card.

### HU10 · Before and now, and take a job back

| | |
|---|---|
| **Learnt from** | When a piece of the outfit is refused, the whole outfit from before stays on view as "previous outfit" ([the outfit](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/model.js#L148-L154)), and the sheet from before as "Previous comparison" ([the sheet](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/NodeCard.jsx#L414-L420)). It keeps that one state and removes the pictures nothing names any more ([what it deletes](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/controller.js#L59-L66)). Of the outfits of a project it keeps the last six ([the six](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/storage.js#L502-L521)) |
| **Problem here** | The user sees a result only when the agent has completed it, and at that moment the state from before is thrown away. A worse picture, a worse mesh or a job that failed half way cannot be undone, although each try may have cost credits. "Stop" puts the state back, but only while the job runs |

**How.** Two commits. The first is small, changes no rule and may be enough:

| File | Change |
|---|---|
| `apps/studio/avatar/requests.ts` | **Keep a copy first**, a switch in the window of the request. It makes the copy that `Shift+D` makes today, named with the step and the time, before the text is copied |

The second keeps the state from before and shows it:

| File | Change |
|---|---|
| `apps/api/avatar/requests/store.mjs` | The state from before a job is kept today while the job runs. It now stays until the next one begins. `takeBack()` puts it back, for the last job of the character only. Both stores have the place already: no migration |
| `apps/api/avatar/studio.mjs`, `apps/api/avatars.ts` | A change to a finished character makes a new version and puts it in use. Taking it back puts the version from before in use again; the new one stays in the list |
| `apps/api/avatar/requests/remake.mjs`, `apps/api/characters.ts`, `apps/api/move.ts` | After "Go back", when a character comes from another Studio, and when a store moves to an account, the kept state is dropped |
| `apps/api/routes/workshop.ts`, `apps/api/avatar/server-characters.mjs`, `apps/api/avatar/server-requests.mjs` | Two calls: look at the state before, and take the job back. Both are never for agents, like every call that reads one character today. The pages in `docs/reference/http-api` are written again |
| `apps/studio/avatar/workspace.ts`, `apps/studio/avatar/api.ts`, `apps/studio/avatar/mock.ts` | **Before** and **Now** in the frame of the step, and **Take the job back**, which says first what the user changed since then. `Ctrl+Z` brings the result back |
| `apps/studio/avatar/steps/images.ts`, `apps/studio/avatar/steps/mesh.ts`, `apps/studio/avatar/steps/vrm-view.ts` | Pictures that changed are marked, and the old one shows with the marks the user drew on it. Mesh and VRM change places under one camera, with the same face and the same moment of the motion |

**Done when**

- With the switch on, the copy is in the list before the text is copied, and the job runs on the original.
- After a completed job of each of the nine kinds, after a failure and after a job that was closed, "Take the job back" gives the character's file the SHA-256 it had when the job began: 11 of 11. `Ctrl+Z` gives it that of the result again.
- After a change to a finished character is taken back, Character and Animation show the version from before.
- Exactly the pictures that changed are marked. After the first load ten changes between before and now compile no shader program.
- At most three states with their files lie on disk, as many as during a job today.
- It refuses with a reason, and changes nothing, while an agent works, after "Go back" and after a character came from another Studio.

**Tests:** `tests/avatar-requests.mjs`, `tests/avatar-engine.mjs`, `apps/api/tests/workshop.test.ts`, `apps/api/tests/server.test.ts`, `tests/studio-avatar-requests.mjs`, `tests/studio-avatar-client.mjs`, `tests/studio-avatar-steps13.mjs`, `tests/studio-avatar-steps57.mjs`, `tests/avatar-versions.mjs`, `tests/avatar-sources.mjs`, `tests/api-calls.mjs` with its scenes in `tests/lib/api-examples.mjs`.

**Needs the user's yes** for the second commit: the approved plan knows only [two ways to change the step](charakuru.md#2-the-workflow-to-keep-exactly), and this is a third. **After** HU8 and HU9, and not beside ML2. **If it has to be smaller:** **Before** for pictures and meshes only, and taking back for all.

**Done on 2026-12-26**, both commits; the user agreed to the second beforehand. Four things came out differently. The state from before is also kept when a job was closed as overdue, and it stands in a module of its own, *apps/studio/avatar/last-job.ts*. After the job was taken back the pair reads **Now** and **After the job**, so a result that the character's step shows (redrawn pictures, a rebuilt mesh, a finished character) can be looked at before it is brought back; after a job that led to a later step the character stands before that step again, and there is nothing to compare. A finished character takes its version along in both directions, also after a job that failed. On a computer the two states change places by way of *project.aside.json*, so that a stop at any point loses neither (*apps/api/avatar/store/folders.mjs*). And in Meshes only the head and the body that the step shows count as changed, so painting the materials offers nothing to compare there. Not tried: a real finished character, Windows, Safari, Firefox.

### HU11 · Say what to change when something is built again

| | |
|---|---|
| **Learnt from** | A refusal takes a text and pictures, and they stay with the step. The next try begins with "Read the latest feedback" ([the refusal](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/model.js#L341-L350)) |
| **Problem here** | "Build the head again" and "Build the body again" take no words, so the user types the reason by hand into the text that is copied, and the agent starts from the same pictures that led to the first result. The note for new expressions takes words, but no picture. A picture of the screen goes along only with a free request on a finished character |

**How**

| File | Change |
|---|---|
| `apps/api/avatar/requests/kinds/regenerate.mjs`, `apps/api/avatar/requests/kinds/expressions-redo.mjs` | A sentence of up to 4,000 characters for the mesh, and for both a picture of what the user sees. They stand in the request as they do in the free one. Without both, the text is today's to the letter |
| `apps/studio/avatar/steps/mesh.ts`, `apps/studio/avatar/workspace.ts`, `apps/studio/avatar/requests.ts` | **What to change** and "Send a picture of what I see" beside the two buttons, and the picture beside the note for the expressions. The words stay in their box until the job is done, so a job that fails does not lose them |
| `apps/studio/avatar/api.ts`, `apps/studio/avatar/mock.ts` | The same in the copy of the calls that the tests run on |

**Done when**

- "Build the head again" with a sentence and a picture: the agent's text has the sentence word for word, and one attachment shows the mesh from the side the user saw it, with the approved picture beside it if that is open.
- Without both, the text of the request is the same, byte for byte, as before this round.
- There are still seven steps, nine kinds of job and thirty ended jobs. No button and no call approves anything.

**Tests:** `tests/avatar-requests.mjs`, `tests/avatar-workflow.mjs` with `tests/fixtures/avatar-workflow.json`, `tests/studio-avatar-requests.mjs`, `tests/studio-avatar-steps13.mjs`, `apps/api/tests/workshop.test.ts`.

**Done on 2026-12-26**, with these choices:

- With the picture on, the part that is asked for comes on view first, so the picture never shows the head when the body is to be built again.
- The picture is the view of the moment the button is pressed, not of the moment the text is copied: the mesh turns on behind the dialog. That holds for the free request too, and its picture has the approved picture beside the figure as well.
- The approved picture is no part of the canvas, so it is drawn into the picture that is sent, in its place on the page. Laid over the model it is drawn beside it: a picture taken of the stage has no flat model.
- The switch is off at first for these two kinds, so a request without a word stays as it was. For the free request it stays on.
- The words go when the job is done and changed something. They stay after a failure, a stop, a withdrawal and a job that brought back the same, and they are there again when the job is taken back. Each goes with the request that took it, so another request of the same kind, from another tab, takes none away. They live in the page: a reload loses them. The free request follows the same rule.
- Not tried: a real agent with a real character, Windows, Safari, Firefox.

**Needed the user's yes** (given on 2026-12-26)**:** two rows of the approved plan change ([the workflow](charakuru.md#2-the-workflow-to-keep-exactly)): `regenerate {part}` gets a note and a picture, `expressions-redo {note}` a picture. **After** ML2, or merged before it begins. **Left out until somebody misses it:** a list of all jobs of a character with their words.

### HU12 · Parts put away, and a note that names what is ringed

| | |
|---|---|
| **Learnt from** | Single layers can be hidden, or one shown alone, to inspect the others. That is a switch of the view: the edit under it stays as it is, a line says how many of all are shown, one press brings them back, and an export never leaves them out ([the switch](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/groom-inspection.js#L17-L57), [the line](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/groom-inspection.js#L70-L81)). Each layer of clothes has its eye beside its name ([the eye](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/clothing/panel.js#L145-L149)). A click on the figure names what is there ([the click](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/control-finder.js#L67-L104)) |
| **Problem here** | A coat or the hair hides what one wants to judge, and nothing can be put away. And nothing leads from a spot on the picture to what is there: the user rings it and describes it in words, and the agent guesses which mesh, material or bone is meant |

**How.** Two commits: first the parts, then what a ring means.

| File | Change |
|---|---|
| *apps/studio/characters/hidden.ts* | New: a material that is put away is drawn on no mesh and at no level of detail, neither its outline nor its shadow. It is switched off and not replaced, so no shader is compiled |
| `apps/studio/characters/materials.ts`, `apps/studio/mount/character.ts` | An eye and **Show only** on each card of HU5. While something is hidden, a line on the picture says "2 parts hidden" with **Show all** |
| `apps/studio/state.ts`, `apps/studio/mount/statehost.ts`, `apps/studio/project/place.ts`, `apps/docs/src/schemas/qa-bundle.schema.json` | What is hidden goes into links and notes, never into the view that is saved with the project. Another item brings all of it back |
| `apps/studio/video/film.ts`, `apps/studio/agent/act.ts`, `apps/mcp/window.ts` | A film and a picture for an agent are made as the stage stands, and say in words that parts are hidden. Otherwise somebody judges half a model without knowing |
| *apps/studio/pick.ts* | New: what lies under one point of the picture: up to three materials from front to back, each with its mesh and its strongest bone. Each point of the body is posed once: 7 ms on 84,100 triangles, where the search of three.js takes 143 (tried in Node on 2026-12-26) |
| `apps/studio/notes.ts`, `apps/studio/mount/notehost.ts`, `apps/api/notes.ts` | When a ring is drawn, its middle is looked up in the pose that stands still for the note, or the nearest point inside the ring that meets the figure. The note keeps mesh, material and bone, and its card shows them |
| `apps/mcp/tools.ts` | `read_note` tells them. Of a private model it says none of the three |

**Done when**

- A coat that has a material of its own is put away and the body under it shows, also in clay, in wireframe and at every level of detail, without its outline and its shadow. No shader program is compiled.
- **Show all**, or another item, gives the picture from before, pixel for pixel. The numbers on the cards are always those of the whole model.
- A link and a note open with the same parts hidden. A project that is saved while a part is hidden opens whole.
- At 20 fixed spots of a posed model the first hit is the one three.js finds. Moving the pointer searches nothing.
- A note with a ring on the left sleeve has mesh, material and bone in its file, on its card and in what the agent reads.

**Tests:** *tests/studio-pick.mjs* (new, in Node, without a browser), `tests/studio-notes.mjs`, `tests/studio-workshops.mjs`, `tests/lib/studio-ui-links.mjs`, `tests/docs-contracts.mjs`, `tests/mcp.mjs`.

**After** HU5. **Watch out:** hair is cut out by its picture, which the search does not see, so hair is hit first; that is why three materials are named. ML9 changes `apps/mcp/tools.ts` too: not beside it.

### HU13 · Try the look of a material in every project

Values are tried and held here, as in the Shader tab today. Nothing is written into the model, and no new shader comes in.

| | |
|---|---|
| **Learnt from** | Each value is declared once with its name, first value, range, step and unit ([the list](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/clothing/shader-settings.js#L28-L60)). Rows, first values and the check of a saved file all come from that one list ([the check](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/clothing/shader-settings.js#L134-L185)). A draft shows live and never enters the project or the history ([the draft](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/preview-pipelines.js#L139-L145)) |
| **Problem here** | A colour, an outline or a shade can be tried only in the Shader tab, which belongs to Skill VFX, and a project without moves has no Skill VFX. Plain materials cannot be tried at all. The rows carry the names of the code, the outline of 1 to 2 mm has a slider from 0 to 1 m, and each redraw gives a slider another end. An agent that copies a colour from there into the file makes the model darker, because the Studio draws it at 0.55 |

**How**

| File | Change |
|---|---|
| `apps/studio/workspaces.ts`, `apps/studio/mount/targets.ts`, `apps/studio/mount/lab.ts` | The Shader tab also stands in Character, for the materials of the item |
| `apps/studio/shaderlab.ts` | It lists them without a clip too. A row stays the same row while its value changes, so a drag is never cut off. A colour with a part above 1 keeps its exact numbers and is shown as a colour with **Intensity** beside it. **Before**: while the button is held, the picture shows the look without the values that are held |
| *apps/studio/shaderwords.ts* | New: one table with name, group, range, step and unit of the values that are known: colour, shade, edge of the shade, glow, rim, outline in millimetres, roughness, metal. Rows with an entry have its words and its fixed ends; all others stay under "Other settings" as today. The name in the code stays in the tooltip |
| `apps/studio/shaderkeys.ts` | Plain materials are in the list, each with the values it really has. The copy that draws the outline of a VRM (its name ends in "(Outline)") counts as part of its material: one entry, and a value goes to both |
| `apps/studio/mount/notehost.ts`, `apps/mcp/tools.ts`, `docs/studio/agents/models.md` | When a note is written, the page works out the number that belongs in the file, because only the page knows the 0.55, and `read_note` tells it. A colour brighter than the file can hold is told as "not reached". Of a private model nothing of it is told |

**Done when**

- In a project without moves, a VRM and a plain GLB each have at least one row for each material. A held colour changes the body, and given back the picture is the same, pixel for pixel.
- The outline goes from 0 to 5 mm in steps of 0.05, also after ten redraws.
- A colour of (2.4, 1.1, 0.3) is still that after a change of its **Intensity** and back, within 0.000001.
- No row compiles a shader at its lowest or highest value.
- "Before" shows the picture from before the first change and leaves no step in the history.
- An agent reads a held main colour as the number for the file, within 1 of 255, and of one that is too bright for the file it reads that it is not reached.

**Tests:** `tests/studio-shader-keys.mjs`, `tests/studio-lab.mjs`, `tests/studio-project-models.mjs`, `tests/lib/studio-ui-workspaces.mjs`, `tests/lib/studio-ui-fields.mjs`, `tests/mcp.mjs`.

**After** HU3 and HU5. Not beside HU21, ML8 or ML9, which change the same files. **Watch out:** presets are kept under the names of the code, so those do not change.

### HU14 · Go back to any save

| | |
|---|---|
| **Learnt from** | The editor always says to which moment a reset goes back, "Reset to last save · 14:05", for one page of settings or for the whole project, and undo turns it round ([the line](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/shell.js#L142-L163)). Before a risky step its agent puts a copy under a name beside the project ([the copy](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/projects.js#L165-L170)). The copy is a file one has to think of; the Studio keeps every save already |
| **Problem here** | Each save stands in the store with its date and its author, and an agent has a tool that reads the list. The user can go back only to a save that a **Reset** has copied, so an afternoon that went wrong cannot be taken back. The roadmap asks for this list ([P7](../roadmap.md)) |

**How**

| File | Change |
|---|---|
| `apps/api/editor.ts` | Restore takes every save that is still kept, not only the copies of a Reset. As today, that writes a new save and removes none |
| `apps/api/contents.ts`, `tools/vite-project.ts` | The list is there: `history()`, 50 at a time, which agents read. The page gets an address for it. New is one call that reads one save, to compare it with now |
| `apps/api/routes/store.ts`, `apps/api/faults.ts`, `apps/studio/project/errors.ts` | The two calls that only read, and the words when a save was cleared away. The pages in `docs/reference/http-api` are written again with `node tools/studio/api-doc.mjs --write` |
| *apps/studio/project/saves.ts*, `apps/studio/project/panel.ts` | **Earlier saves** inside "Backups and restore": when, who, and what it was. A press opens one and says what differs from now, with the comparison that windows use today (`apps/studio/project/session.ts`); then **Restore**. A model that is gone for good is left out and named. **Reset the project** stays |

**Done when**

- After ten saves and no reset the list has ten rows. Restoring the third makes an eleventh with the same contents, and all ten are still there.
- A save that was cleared away is not in the list, and asking for it says so. An account keeps ten saves, or those of 90 days with Premium; the owner of the server and a Studio on one's own computer keep all.
- With 120 saves nothing is loaded before the list is opened, and then 50 at a time.
- In a shared project only its owner sees the list. A member and a link are refused by the server, not only by the page.

**Tests:** `apps/api/tests/editor.test.ts`, `tests/api-calls.mjs` with `tests/fixtures/api-calls.json`, `tests/project-windows.mjs`. Three of today's checks say that a save without a reset cannot be restored; they then ask for one that was cleared away.

**After** HU7, which changes the same files; not beside ML2 or ML9. **Watch out:** restoring stays the user's and is never open to an agent. What would survive a crash, such as a half-written note, is not in this round: nobody has missed it yet.

**Done on 2026-12-26.** Two things came out differently. The page asks for the list and for one save with commands of the document's own address, as it does for the versions of a model, so there is no new address: a member and a link are refused by the rule that already stands there. And there is one list, not two: the copies of a reset stand in it with their name. One thing was added: where an older version of a model had wider rights than the one in use, that is said before **Restore**, because a link would show it again.

### HU15 · Feet measured within seconds, and the worst places in one picture

| | |
|---|---|
| **Learnt from** | A clip is read at fixed times and not while it plays, so one number for the slide of both feet comes out the same every time ([the test](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/tests/motion/foot-place.test.mjs#L79-L99)). A measurement hands the agent the numbers and one labelled picture of the evidence in the same answer ([the answer](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/headfit.js#L126-L152), [the sheet](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/head-orbit-image.js#L3-L31)) |
| **Problem here** | **Scan every clip** plays each clip in real time: about six minutes for HIYUKI's 125 clips of 304 s, and the numbers depend on which frames were drawn. The check of the arms reads the same clips by seeking in about three seconds. An agent gets its 47 places as rows only, and has to ask for a picture of each |

**How.** Two commits: first the picture for agents, then the scan.

| File | Change |
|---|---|
| `apps/studio/agent/act.ts`, `apps/studio/mount/agent.ts` | After the rows of the check comes one sheet of the first eight places that are not meant, each cell with clip, frame, side and degrees or cm |
| `apps/mcp/window.ts` | `check_motion` answers with a picture, as `take_picture` does. The form of its answer then leaves the list of tools, which gets 466 bytes shorter |
| `apps/studio/motion.ts`, `apps/studio/posed.ts`, `apps/studio/mount/lab.ts` | Measuring one clip, an attached clip and all of them go through `eachPose()`, at each frame of the clip's own rate. The recorder on drawn frames, its waiting and the cut of the first 0.2 s go. A clip that grows as it is played is left out of the scan, and **Measure this clip** is off for it with the reason, as in the check of the arms. The markers of the clip inspector stay as they are |
| `docs/studio/agents/motion.md`, `docs/studio/guide.md` | Look at the sheet first, and ask for a picture of the others only. The numbers of the feet differ a little from those of before, and why |

**Done when**

- **Scan every clip** needs less than a tenth of the length of the clips, with the numbers for HIYUKI (304 s) measured once by hand.
- Two scans, and pages drawn at 60 and at 120 frames a second, give the same centimetres to one decimal. After a scan, also a stopped one, clip, frame, play and **In place** are as before.
- `check_motion` gives its rows and one picture with up to eight named cells, for HIYUKI in under 45 seconds, because the hidden browser is stopped after 52. The rows are never held back by the picture.
- Of a private character it gives neither rows nor picture.

**Tests:** `tests/studio-lab.mjs`, `tests/studio-faults.mjs`, `tests/mcp.mjs`, `tests/studio-agent.mjs`, `tests/studio-avatar-requests.mjs`, `tests/lib/studio-ui-tasks.mjs`. The last three use the old recorder as their long job and need another.

**Tried on 2026-12-26** with the walk on the sample character: four readings by seeking were equal to the last digit and took 13 ms together. Four recordings took 6.8 s and wandered, from 0.14 to 0.26 m/s in the column **Travel**. The slide itself came out within 4 % of the recorded one.

**Done, 2026-12-27**, the feet first and the picture for agents after HU6, whose files it shares. On harbour's keeper 40 clips of 68.6 s took 88 s before and take 0.3 s now. A foot pushed 8 cm in a test clip is measured as 8.0 cm, also at the start of the clip, where the old way left out 0.2 s. Three things differ from the plan. With an attached clip on the bar **Scan every clip** is off, as the check of the arms is; it used to take the clip off. A scan that is stopped keeps every clip that was read to its end. The table keeps 500 rows in place of 120, so that a scan of a long list is whole. The project is silent while clips are read, and hair and cloth hang afterwards as they hung. A clip out of a file whose keys are farther apart than a sixth of a second is read at 30 frames a second: its keys are poses, not frames. The answer of `check_motion` has one picture of its first eight places. The rows never wait for it: when the time is over, or the user changes what stands there, they come with the reason in its place. The clip, the frame, the look and the camera of a window are put back; what is compared in the tab **Versions** and a reference video that does not follow the clip are not. No tool opens a check in the user's window, so only a script on the page meets that. HIYUKI's clips were not timed: her project is not in this repository.

**After** HU6. **Watch out:** the slide is measured at the joints, as today. What the shoe does around them is the rule that ML1a brings, so an agent gets no number for the feet from this round; after ML1b there is one number for the gate, the page and the agent. ML3 has to keep its rule that a row shows only when its clip can be played, because the feet are then read by seeking too.

### HU16 · Lay the reference video exactly over the figure

| | |
|---|---|
| **Learnt from** | A photo is laid over the body by two marks: press the crown, then the floor, and it stands there in the right size and place ([the sums](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/reference-data.js#L73-L78), [the two marks](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/reference-board.js#L358-L370)). The place belongs to the photo and is kept with it |
| **Problem here** | **Over** stretches the video over the whole stage. It cannot be moved or made larger, so it fits only when the camera happens to stand as in the film. Size, reach and place of an effect are what one wants to compare, and they are what cannot be compared. The study of the features asked for this ([Reference video](../research/studio-features.md)); its two other wishes are built |

**How**

| File | Change |
|---|---|
| `apps/studio/refvideo.ts` | **Fit to the figure** beside **Over**: on a frame where the performer stands upright, press the crown and then the heel. From then on the video stands on the stage like a card: its heel where the figure's clip begins, one height of the performer as tall as the figure. It grows and moves with the camera. **Fill the stage** goes back to today. The two marks also give **1 H of the video**, so that is not measured a second time |
| `apps/studio/measure.ts` | Hands over how tall the figure is on the picture and where it stands, which it works out today for the ruler |
| `apps/api/references.ts`, `apps/studio/project/references.ts` | A kept video has one value more: where the heel is, in the video's own pixels. An entry without it reads as today |

**Done when**

- A film that the Studio made of a clip, laid over the same clip by the two marks, has crown and heel within 3 px of the figure's, and still has after the camera went twice as close.
- The place comes back with the clip after a reload, in another window and from a backup, and is one step of `Ctrl+Z`.
- Opacity and **Difference** work on the laid video as they do on the filled one. With no video, and with a camera that stands still, nothing in the page is written.

**Tests:** `tests/studio-reference.mjs`, `tests/studio-lab.mjs`, `apps/api/tests/references.test.ts`.

**Watch out:** a video whose camera moves fits only where it was marked. ML9 changes the same files for the picture an agent gets beside its own: not beside it.

**Done on 2026-12-26.** Measured on a film the Studio made of a clip: crown and heel at most 1 px off, from far, twice as close, from behind and in a new browser. Two things differ from the plan. The performer stands under the crown, not at the heel that was pressed: whoever stands upright has the crown over the middle of the feet, and a single heel is up to a third of the shoulders' width beside it. And the figure's height is taken on the frame that is marked, not from the ruler, which measures a character once, in whatever pose it has then; so crown goes to crown, and a model without bones can be used too.

### HU17 · Skin that turns over, found in every expression at every strength

This round begins with a trial and ends there if the trial fails.

**Dropped on 2026-12-26, after the trial.** The store of this computer holds no finished character of the workshop, so the one finished VRM of the user's humanoit project was measured: 18 expressions, 41 saved versions of the same face. The ten worst rows of the finished face were drawn from three sides. One shows a gap of 0.9 mm², three show 0.1 mm² beside a closed lid, and six show nothing, because the skin that turns over lies folded inside closed lips. That is fewer than half. Over all versions 76 of 410 rows show more than 0.3 mm². The case the round was built for, right at both ends and turned over between them, came up in no triangle of the skin; it came up in 118 triangles of the lashes, in one face, where nothing of it can be seen. What would have to change before anybody tries again: rows ranked by what can be seen from outside, not by area, and more than one character to try it on.

| | |
|---|---|
| **Learnt from** | The area of each triangle, seen along its own side, is compared with the same expression on the face before the change: under 7 % is thin, under zero it is turned over. The worst triangle and its strength are named ([the measure](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/precision/solve/expression-sweep.js#L4-L31), [the sweep](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/precision/solve/expression-sweep.js#L33-L55)). The test hides a fault at one strength between two clean ends ([the test](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/tests/platform/expression-sweep.test.mjs#L26-L43)) |
| **Problem here** | An expression is tried at half and at full strength: whether anything moves, and whether half is half. Nobody looks at what the surface does in between, and the report itself says that a look is still needed. The user looks for faults with one slider, one face at a time |

**First the trial**, as a script without a round of its own. The Studio has no earlier face to compare with, so the face at rest is the measure, and a lid that closes turns triangles in a healthy face too. humanoit's 7 % therefore does not carry over. The script reads finished characters, and the ten worst rows are looked at in pictures. If at least half are real faults, the round is built. If not, it is dropped: five of the first eight rules of the motion check gave hundreds of false rows.

**How**

| File | Change |
|---|---|
| *packages/avatar/skin-check.mjs*, *packages/avatar/skin-check.d.mts* | For each expression and each triangle that moves: its area over the strength is a simple curve, so the worst strength follows from a formula and no hundred steps are needed. The same sums in Node and in the page |
| *pipelines/avatar/verify-skin.mjs*, `pipelines/avatar/late/expressions.mjs` | The rows go into the answer an agent gets when it finishes the expressions. A failed check is one more line among the warnings and never stops the request |
| `apps/studio/avatar/steps/expressions.ts`, `apps/studio/avatar/steps/vrm-view.ts`, `apps/studio/avatar/steps/state.ts` | **Check every expression** and a list: the face, the strength in %, how many triangles show their back and how large they are. A press shows that face at that strength, close, with the triangles outlined |
| `apps/studio/mount/workshop.ts`, `apps/studio/avatar/workspace.ts` | The workshop may bring the camera close to a point, as the motion check does, and hands that on to the late steps |
| The skills `.agents/skills/avatar-expression-authoring` and `.agents/skills/agent-built-character` | One sentence: read the rows and look at the first ones before you complete the request |

**Done when**

- A made character with one triangle that is right at 0 % and at 100 % and turned over at 50 % is named with its expression and the strength to 1 %. Today's check passes the same file.
- The 13 faces of the sample character give no row.
- 36 expressions on 100,000 triangles take under 1 s in the page, with no pause over 50 ms. Tried in Node on 2026-12-26: 41 ms, and the formula named the same strength as a sweep in a thousand steps.
- The file is the same byte for byte with and without the check.

**Tests:** *tests/avatar-skin.mjs*, `tests/studio-avatar-steps57.mjs`, `tests/avatar-export.mjs`.

**Needs the user's yes:** may an agent look at the finished characters on this computer for the trial? Only numbers leave it. **After** HU10, which changes `apps/studio/avatar/steps/vrm-view.ts` too. **Watch out:** the check sees one kind of fault. Teeth through a lip, a tongue, or an eye that comes through a lid stay with the user's eye.

### HU18 · Eight test poses in Rig

| | |
|---|---|
| **Learnt from** | A fixed list of poses stands for the motions that come later ([the list](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/rig/body-fit.js#L9-L50)), and the weights are chosen so that the skin is least wrong over all of them ([the choice](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/rig/body-fit.js#L107-L120)) |
| **Problem here** | In the Studio the whole test of the weights is five sliders moved by hand. They bring no arm forward, lift no single leg, turn no head and close no fist. The shoulders with the arms up and the hip in a deep bend were corrected only after somebody had looked at pictures of them ([the pilot](character-sources.md)). An agent that builds a character with scripts looks at one sheet of four stances (`pipelines/avatar/scripted/stances.py`); the user has nothing like it |

**How**

| File | Change |
|---|---|
| *apps/studio/avatar/steps/stances.ts* | New: the eight poses as angles of the named bones: arms down, arms up, arms forward, elbows bent, squat, one leg forward, turned, fist |
| `apps/studio/avatar/steps/rig.ts`, `apps/studio/avatar/steps/state.ts`, `apps/studio/avatar/steps/vrm-view.ts` | A button for each under the sliders, with a command. The figure goes into the pose and stays there. Moving a slider, or leaving the step, ends it |

**Done when**

- Each pose stands as its angles say, within 0.1°, on the sample character and on a VRM of each kind, 0.x and 1.0. Left is the character's own left in all of them.
- **Back to the first pose** gives the picture from before, pixel for pixel, and nothing of a pose is written into the character.
- A press compiles no shader program, and hair and cloth come to rest within two seconds.

**Tests:** `tests/studio-avatar-steps57.mjs`.

**Done on 2026-12-26**, with these choices:

- The figure goes into a pose and out of it in 0.4 seconds. In a jump the hair would pass through the body and could come to rest on its wrong side.
- The degrees are about the character's own axes. A VRM 0.x has two of the three the other way round in its bones, so **Raise the arms**, **Knees** and **Tilt the head** turned such a figure the wrong way until now, and **Idle** in **Test run** lifted its arms. All are right with this round.
- **Fists** bends the thumbs too, and is off with its reason for a VRM without bones for the fingers.
- The squat does not bring the figure down to the floor, as the slider for the knees never did.
- On a real finished character, hair and cloth were at rest about a second after every press, no shader was compiled, and **Back to the first pose** gave the picture from before to the pixel.
- Not tried: Windows, Safari, Firefox.

**The numbers stay out, after a trial on 2026-12-26.** The same finished character stood in the eight poses, and the edges that grew most were drawn. They point at three places: a cloth that stretches into a web between the legs when one leg goes forward (53 to 156 mm), which is a fault; the hip in a squat and the shoulders with the arms down, which are sound. One of three is fewer than half, and the web is plain to see in the pose itself. What the trial was for: humanoit can also say how large the largest distance is and at which point ([the measure](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/rig/pose-review.js#L14-L34)). Here that would be how much each edge of the skin grew, the longest first, with the two bones that pull there; one pose of a body of 100,000 triangles took 24 ms in Node. Whether such rows point at real faults is not known. So a script first measures finished characters and the worst three places of each are looked at. If at least half show something wrong, the rows follow, each with a press that goes there. If not, they stay out. Skirts and hair stay with the eye: the one low mark for bending was for a skirt.

### HU19 · A file says what the Studio cannot read in it

| | |
|---|---|
| **Learnt from** | A file is looked at before it is used, and what is wrong is said in one sentence with what to do ([the check](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/conform/apply.js#L64-L86)) |
| **Problem here** | A file packed with Draco, a VRM without a hand bone and a file with more than four weights a point are all taken without a word. Later the stage explains a packed GLB, shows an English sentence of a library for a packed VRM or one without a bone, and never says that further weights are left out |

**How**

| File | Change |
|---|---|
| `packages/core/model-facts.ts` | From the JSON of a GLB alone: what the Studio cannot read in it (packed, a needed bone is missing, a needed extension) and what it leaves out (further weights) |
| `apps/studio/project/unread.ts`, `apps/studio/project/panel.ts` | The words in one place. In **Assets** the chip of a chosen file says at once what is missing. The page reads the first 20 bytes and the JSON for that, not the file |
| `apps/studio/characters/local.ts`, `apps/studio/vrm-stand.ts`, `apps/studio/mount/cast.ts` | The same words on the stage in place of the library's |
| `apps/api/editor.ts`, `apps/mcp/changes.ts`, `apps/mcp/receive.ts`, `apps/host/deliveries.ts` | An agent that adds a model hears the sentence once, in the answer to the call that brings the file, which it has itself. It is not written into the history, and the lists go on telling id and name only |

**Done when**

- Four made files (sound, a VRM without a hand, packed with Draco, with a second set of weights): the first says nothing, each other says its one sentence before the save and after it. All four are saved, as today.
- Of a 90 MB file the page reads 20 bytes and the JSON, and the words stand there within 300 ms.
- A test fails when the list of extensions three.js can read changes with a new version of it.

**Tests:** `apps/api/tests/editor.test.ts`, `tests/studio-project-models.mjs`, `tests/mcp.mjs`, `tests/hosted-deliveries.mjs`, and a new one for the four files.

**Watch out:** nothing is refused that is taken today. A file with an unknown extension is often drawn in part, so its sentence says "may look wrong" and not "cannot be opened". Not beside HU14, which changes the same panel, nor beside ML1b, ML2, ML3 or ML7, which change the same files.

**Done, 2026-12-27**, in two halves: the reading of a file, the words before and after the save and what the store answers first; after HU5 and HU6 what the stage says and what an agent is told. Three things differ from the plan. `receive_project` says nothing of it, since the file stood in Assets with its reason before it was sent. The stage gives the first reason that keeps a file from it, not all of them. A character finished in the workshop, whose file comes from an address, keeps the sentence of the library.

## P2 · Speed, polish, tidying

### HU20 · A covered stage rests

**Done on 2026-12-26**, with the two chips of [HU23](#hu23--small-things-and-pages-that-fell-behind). On harbour the browser takes 12 % of a processor core under the VFX library and 11 % under the SFX library, against 49 % and 45 % with `?cover=0`. Three things came out differently:

- An open effect room takes 27 % against 71 %, not less than half in every run: it draws itself, and that stays. The test counts the drawings, and only tells the processor time, which depends on what else the computer does.
- The stage rests only after 30 drawn frames in which no item, no ground and no shader program came new, so that nothing is left to compile when somebody comes back.
- The tests stand in a file of their own, `tests/studio-cover.mjs`.

Nobody has tried it on Windows.

| | |
|---|---|
| **Learnt from** | At most one drawing is waiting, and it is asked for by what changed ([the stage](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/stage.js#L409-L429)). The panel says "Idle" when nothing was drawn, and not a frame rate ([the panel](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/preview-diagnostics.js#L28-L35)). A still picture is never drawn at the lower sharpness ([the rule](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/quality-pipeline.js#L89-L95)) |
| **Problem here** | The stage is drawn about 60 times a second also when a page lies over all of it: some 1,500 draw calls each second under the VFX library and the SFX library. An open effect room draws with a renderer of its own beside it. Measured on 2026-12-26 in a separate copy: under the VFX library the browser takes 26 % of a processor core, and 6 % when the drawing is left out; under the SFX library 36 % and 10 %. That is heat, battery and the time of other sessions on the same computer |

**How**

| File | Change |
|---|---|
| *packages/renderer/covered.ts*, `packages/renderer/render.ts` | Two facts the renderer reads once a frame: the picture is covered, and how many need it now. Covered and needed by nobody: it leaves before it draws. Every stage goes through it, so no project has to change. *?cover=0* draws as before, for one release and for the comparison |
| *apps/studio/mount/cover.ts* | New: covered while the VFX library, the SFX library or an effect room shows, but only after the stages have compiled, because they compile by drawing |
| `apps/studio/ui/tasks.ts`, `apps/studio/measure.ts` | While a job that drives the stage runs, or a move is measured, somebody needs the picture. A library opened meanwhile does not stop it |
| `apps/studio/qa.ts`, `apps/studio/notes.ts`, `apps/studio/vfx/library.ts`, `apps/studio/agent/act.ts` | Whoever takes a picture says that it needs the stage, and gives that back. In Studio Demo, the one project that is drawn less sharp on a slow computer, the picture is taken at full sharpness |
| `apps/studio/perf.ts`, `apps/studio/perfhud.ts` | "The stage is not drawn here" in place of a frame rate |

**Done when**

- Under both libraries and in an open effect room the main renderer draws nothing for five seconds, and the browser takes less than half of the processor time it takes with *?cover=0* in the same run.
- Back on the stage the picture is there within two frames and compiles nothing, also on a page that was opened in the SFX library.
- The time of the clip goes on under a library as before, and a scan of every clip that runs when the SFX library is opened still measures every clip.
- `P`, a note and an agent's picture work from the SFX library too. Films are the same, pixel for pixel.

**Tests:** `tests/studio-cover.mjs`, which counts the drawings of a covered stage, `tests/studio-render-hooks.mjs`, `tests/studio-agent.mjs`, `tests/studio-notes.mjs`, `tests/studio-vfx.mjs`, `tests/vfx-library.mjs`, `tests/studio-sfx.mjs`.

**Watch out:** work that waits for a drawing while the stage is covered would wait for ever. That is why the need is a count, and why the round goes once through every entry of `apps/studio/renderhooks.ts`. The steps of the workshop leave a strip of the stage free, so they do not count as covering it. The page of the motion library covers the stage in the same way: ML8 adds it to *cover.ts*. **Not part of it:** the open stage goes on being drawn 60 times a second, also with a still figure, because hair, cloth, breath and effects move without anybody touching anything.

### HU21 · Find a setting by its name, or by pointing at the model

| | |
|---|---|
| **Learnt from** | A filter over the rows that are there: it matches the name and extra words in both languages, opens the folds with a hit and gives them back as they were ([the filter](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/nixie/panels.js#L46-L85)). One way to a row: change the tab, open the folds, scroll there, give it the focus, mark it for 2.6 seconds ([the way](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/control-finder.js#L18-L37)). A click on the model names what is there and lists what acts on it ([the click](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/control-finder.js#L67-L104)) |
| **Problem here** | The Shader tab has up to 28 rows for one material and lists 146 materials in Studio Demo; the face shapes are 26 rows without a box to search. `Ctrl+K`, a link and an agent can name a tab, not a setting. And nothing leads from a spot on the picture to what is there: the right click is swallowed |

**How.** Two commits: first the filter and the way to a row, then the click on the model.

| File | Change |
|---|---|
| *apps/studio/ui/rowfilter.ts*, *apps/studio/ui/reveal.ts* | New: the filter and the way to a row, for every panel that wants them |
| `apps/studio/shaderlab.ts`, `apps/studio/rig.ts` | The filter over all materials of the item and over the face shapes, and a switch **Held only**. The other panels have eleven rows or fewer and get none |
| `apps/studio/mount/targets.ts`, `apps/studio/state.ts`, `apps/studio/mount/statehost.ts` | A setting is a place one can name, finer than a tab, so links, notes and agents open the row itself |
| `apps/studio/finder.ts`, `apps/studio/ui/palette.ts`, `apps/studio/ui/command.ts` | In `Ctrl+K` settings appear only while something is typed, eight at most |
| *apps/studio/mount/pickmenu.ts*, `apps/studio/camera.ts`, `apps/studio/ui/menu.ts` | A right click that does not drag opens a menu for the spot under it: the material's card, the weights of that bone, the face shape, come close, put away, **Write a note about this**. What lies there is worked out as for the ring of a note (HU12) |
| `apps/studio/mount/commands.ts`, `apps/studio/agent/marks.ts` | The menu is a command with the key `Shift+F10`, for the middle of the picture, so it does not wait for the browser's own event |

**Done when**

- "toony" in the Shader tab leaves one row for each VRM material and opens its fold. An empty box gives every fold the state it had.
- A link to one setting opens it from another workspace within a second: the row is in view and has the focus.
- `Ctrl+K` with nothing typed lists what it lists today.
- The menu is there within 50 ms on the largest model. Moving the pointer searches nothing.
- With the keyboard alone: `F6` to the picture, `Shift+F10`, arrows, `Enter`, and `Esc` back to the picture.

**Tests:** `tests/lib/studio-ui-search.mjs`, `tests/lib/studio-ui-palette.mjs`, `tests/lib/studio-ui-links.mjs`, `tests/lib/studio-ui-keyboard.mjs`, `tests/studio-lab.mjs`, `tests/studio-character.mjs`, `tests/studio-notes.mjs`.

**After** HU12 and HU13. **Watch out:** the filter comes from the folder of NixieFX, whose own notice goes with it. ML3 adds rows to `Ctrl+K`, ML8 rewrites its tests: not beside either of them.

### HU22 · A view without perspective

| | |
|---|---|
| **Learnt from** | One switch with a key. The figure keeps its size when it is pressed, because the new view is worked out from the distance of the old one ([the switch](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/stage.js#L163-L188), [the key](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/preview-toolbar.js#L55-L58)) |
| **Problem here** | The approved pictures of a character are drawn without perspective, and the stage always has some: at 3.9 m a thing 30 cm nearer measures 8 % too long. The flat drawing exists only inside the Proportions step |

**How**

| File | Change |
|---|---|
| `packages/project-api/scene.ts`, `apps/studio/project/neutral.ts` | The camera's frame may also carry a zoom and the two planes that cut the picture. A stage says that it follows them. On one that does not, the key is off and says why |
| `apps/studio/camera.ts` | Without perspective means: 24 times as far away, and 24 times as close through the lens. One camera, so outlines, shadows and films go on as they are |
| `apps/studio/avatar/steps/proportion-data.ts` | `worldPerPixel()` counts with the zoom, so the handles of **Proportions** keep their size |
| `apps/studio/state.ts`, `apps/studio/mount/staging.ts`, `apps/studio/mount/topbar.ts`, `apps/studio/agent/act.ts` | Key `9`, a row in the camera's select, a word in links, and the same word where an agent is told the `spot` of its picture. Off, with the reason, while an effect plays: its points would shrink |

**Done when**

- Two points 30 cm apart in depth lie at most 2 px apart at the edge of a picture 1080 px high; today it is about 42.
- A line of known length reads right within 0.5 %, 30 cm before and 30 cm behind the middle of the figure.
- The figure changes its height by 1 % at most when the key is pressed, and nothing flickers in 60 frames of a held clip.
- Links without the word open as they did. On a stage that knows only the lens, `9` changes nothing and gives the reason.

**Tests:** `tests/studio-lab.mjs`, `tests/studio-one-shell.mjs`, `tests/lib/studio-ui-links.mjs`, `tests/avatar-proportion.mjs`.

**After** HU4. **Tried first:** the trial of 2026-12-26 was made from 40 m, about ten times as far, and drew right on both grounds. The first criterion needs 24 times. That was tried on 2026-12-26 with the crane of the sample project, seen from 5.3 m and then from 128 m: two points 30 cm apart in depth lie 2.5 px apart in the very corner of a page of 1920 × 1080, where they lay 61 px apart before; the backdrop and the lines of the floor drew right, and no pixel changed in 60 frames of a held picture. The cutting planes went along: near at 24 times the distance less 4 m or less the distance itself, whichever is more, far at 60 m behind. Not tried: a character with outlines, and a turning camera. The arena of Studio Demo has a camera of its own; it gets its lines in its own repository, or the key stays off there.

### HU23 · Small things, and pages that fell behind

Only the first row comes from humanoit. The others were found while the Studio was read, and stand here so that they are not lost.

**Beside the next round that opens the file**, because a gate for each would cost more than the work:

| What | Where | Done when |
|---|---|---|
| **Done on 2026-12-26, with HU20.** Two more chips over the VFX library: **In this project** and **Follows the move**. humanoit keeps apart what belongs to this project and what to all ([the lists](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/clothing/library.js#L61-L66), [their order](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/clothing/library.js#L111-L112)). Today one sees it only on the open card or in a list apart | `apps/studio/vfx/library.ts`, with HU20 | The first leaves the placed and the changed effects, up to date without a reload. The second leaves the 23 of 220 that follow a move |
| **Done on 2026-12-26, with HU19.** Code that nothing uses: `RATE_SOURCE`, and the baseline from before the last one. That one is written and never opened, and the dialog promises the user that it is kept | `apps/studio/inspect.ts` with HU15. `apps/studio/compare.ts` with its sentence in `apps/studio/lang/vi.json`, `docs/studio/guide.md` and `tests/lib/studio-ui-fields.mjs` | Gone, and the check for dead code and the tests stay green |
| **Done on 2026-12-26, with HU19.** Comments that name files which no longer exist, and one that gives two keys without the project's id before them | `apps/studio/studio.ts`, `apps/studio/mount/panes.ts`, `apps/studio/replay.ts`, `packages/core/lights.ts`, `apps/studio/vfx/preset.ts`, and the head of `tools/test/suite.sh`, with HU3 | They say what is there |

**One pull request of documents**, half an hour, without the long gate. Agents read these pages before they work, and these sentences are not true on 2026-12-26:

| Page | It says | It is |
|---|---|---|
| `docs/planning/demo-online.md`, the status, and the row on GitHub's checks | SD1 is in its pull request. The document checks run on GitHub | SD1 and SD3 are merged. The document checks do not run there yet |
| `docs/roadmap.md`, the motion library | Its rounds are being built | None had begun |
| `docs/planning/motion-library.md`, on HIYUKI and Tạ Hồi Yến | There is no character from the workshop on this computer | There are some |
| `docs/planning/vfx-library.md`, "It is a trial on the stage", and `apps/studio/vfx/follow.ts` | Nothing is saved with the project | Placed effects are part of the project's document |
| `docs/production/assets.md`, on importing a model | Up to 22 MiB | 90 MB |
| `docs/operations/verification.md`, "Current evidence" | A run of 50 steps from pull request 3, and a fault that is repaired | The gate has about 140 steps |
| `docs/planning/deploy.md` and `docs/studio-loop-state.md`, on rights | The rights to three files are not recorded | They are, in the page on user models, which moves to the private repository and is therefore named without a link |
| `docs/planning/seo.md`, in two places | The repository has no licence | It has AGPL-3.0 |
| `docs/studio/guide.md`, on closing the tab | A half-written note or changes in **Assets** are asked about | Sound levels and a drawing in an effect room too |
| `docs/development/testing.md`, on the gate | More than ten minutes | About one and a half hours |

**Done on 2026-12-26.** Most of these sentences went as Studio Demo left the source; the rest, with the comment in *follow.ts*, came with the pull request that records the approval of P1 and P2. Dated records stay as they are.

## Room in the agents' list of tools

An agent reads the whole list of tools before its first call, so the list has a limit of 53,000 bytes that a test holds (`tests/mcp.mjs`). On 2026-12-26 it has 52,989. Each step below was put into a copy of the server and counted. They land in this order, or the test turns red on the way:

| Step | Bytes | Free afterwards |
|---|---|---|
| Today | | 11 |
| [HU8](#hu8--the-workshop-says-what-really-happened): "try" is described by two words | −180 | 191 |
| [HU8](#hu8--the-workshop-says-what-really-happened): how the last job ended, the last report | +168 | 23 |
| [HU6](#hu6--an-agent-sees-the-right-side-from-the-same-place-again): where a picture is taken is said once, in `take_picture`, and the other two tools point to it | −770 | 793 |
| [HU6](#hu6--an-agent-sees-the-right-side-from-the-same-place-again): "project" is described by two words in each tool; `studio_start` says which one is meant | −750 | 1,543 |
| [HU6](#hu6--an-agent-sees-the-right-side-from-the-same-place-again): sides, hands, feet, the same camera, the place of a note | +526 | 1,017 |
| [HU5](#hu5--clay-on-every-item-and-materials-that-show-their-colours): clay and wireframe in a picture | +236 | 781 |
| [HU7](#hu7--what-is-not-saved-is-said-ctrls-saves-and-a-model-comes-back-out): what is not saved | +126 | 655 |
| [HU15](#hu15--feet-measured-within-seconds-and-the-worst-places-in-one-picture): the motion check answers with a picture, and the form of its answer leaves the list | −466 | 1,121 |
| [HU12](#hu12--parts-put-away-and-a-note-that-names-what-is-ringed) and [HU13](#hu13--try-the-look-of-a-material-in-every-project): what a note points at, the values tried | +48 | 1,073 |

[HU19](#hu19--a-file-says-what-the-studio-cannot-read-in-it) was not counted; it needs about 200. ML9 of the motion library brings a new tool of 1,000 to 1,600 bytes, so whoever comes second has to make room again. Every argument keeps a description, because a test asks for one. If a fresh agent chooses the wrong project or misreads "try" after the shortening, those words come back first.

## Order and time

| When | Rounds side by side | Why so |
|---|---|---|
| First | [HU1](#hu1--five-repairs-the-studio-opens-agents-start-no-answer-is-lost), then [HU2](#hu2--model-and-key-files-stay-out-of-git-licence-notices-go-with-the-build) · [HU3](#hu3--exact-values-and-a-way-back-out-of-a-drag) · [HU4](#hu4--exact-sides-moving-the-picture-closer-to-arms-and-feet) · [HU8](#hu8--the-workshop-says-what-really-happened) | Four agents, and no file in two of the rows. The guard comes early because the repository gets a new history soon |
| Second | [HU5](#hu5--clay-on-every-item-and-materials-that-show-their-colours) · [HU6](#hu6--an-agent-sees-the-right-side-from-the-same-place-again) · [HU7](#hu7--what-is-not-saved-is-said-ctrls-saves-and-a-model-comes-back-out) | All three change `apps/studio/agent/act.ts` and `apps/mcp/window.ts`. These parts are merged one after the other: [HU6](#hu6--an-agent-sees-the-right-side-from-the-same-place-again), [HU5](#hu5--clay-on-every-item-and-materials-that-show-their-colours), [HU7](#hu7--what-is-not-saved-is-said-ctrls-saves-and-a-model-comes-back-out) |
| Third | [HU9](#hu9--the-approved-picture-beside-and-over-the-model) · [HU15](#hu15--feet-measured-within-seconds-and-the-worst-places-in-one-picture), then [HU12](#hu12--parts-put-away-and-a-note-that-names-what-is-ringed) · [HU14](#hu14--go-back-to-any-save), then [HU19](#hu19--a-file-says-what-the-studio-cannot-read-in-it), then [HU16](#hu16--lay-the-reference-video-exactly-over-the-figure) | [HU15](#hu15--feet-measured-within-seconds-and-the-worst-places-in-one-picture) and [HU12](#hu12--parts-put-away-and-a-note-that-names-what-is-ringed) share the files for agents, [HU14](#hu14--go-back-to-any-save) and [HU19](#hu19--a-file-says-what-the-studio-cannot-read-in-it) the Assets panel |
| Fourth | [HU10](#hu10--before-and-now-and-take-a-job-back) · [HU13](#hu13--try-the-look-of-a-material-in-every-project) | [HU10](#hu10--before-and-now-and-take-a-job-back) changes the files that [HU9](#hu9--the-approved-picture-beside-and-over-the-model) has just changed |
| Fifth | [HU11](#hu11--say-what-to-change-when-something-is-built-again), then [HU18](#hu18--eight-test-poses-in-rig) | Both change the page of the workshop |
| Sixth | [HU20](#hu20--a-covered-stage-rests) · [HU21](#hu21--find-a-setting-by-its-name-or-by-pointing-at-the-model), then [HU22](#hu22--a-view-without-perspective) | [HU21](#hu21--find-a-setting-by-its-name-or-by-pointing-at-the-model) and [HU22](#hu22--a-view-without-perspective) change the camera and the words of a link, [HU20](#hu20--a-covered-stage-rests) and [HU22](#hu22--a-view-without-perspective) a file for agents, so [HU22](#hu22--a-view-without-perspective) is last |

- **P0 begins as [SD2](demo-online.md#sd2--a-small-package-for-the-tests) is merged**, because it moves the tests that the rounds here extend; a round begun earlier would write its tests twice. Its first part (SD2a: server, API, agents, hosted) is in main since 2026-12-26, so [HU1](#hu1--five-repairs-the-studio-opens-agents-start-no-answer-is-lost) and [HU2](#hu2--model-and-key-files-stay-out-of-git-licence-notices-go-with-the-build) begin. [HU3](#hu3--exact-values-and-a-way-back-out-of-a-drag), [HU4](#hu4--exact-sides-moving-the-picture-closer-to-arms-and-feet) and [HU8](#hu8--the-workshop-says-what-really-happened) extend tests of SD2b and SD2c and wait for those.
- **[SD6](demo-online.md#sd6--the-history-and-what-is-left-behind) waits for a day when no round is open**, because it replaces the repository. It can come between two rows or after the last one; the new history is then written again from the `main` of that day.
- **ML2 of the motion library comes after this plan.** Three rounds named it in **Waits for** only because both change the same files ([HU10](#hu10--before-and-now-and-take-a-job-back), [HU14](#hu14--go-back-to-any-save), [HU19](#hu19--a-file-says-what-the-studio-cannot-read-in-it)). None needs anything that ML2 makes, and ML2 has not begun, so they do not wait.
- **Beside the motion library** at most two rounds of this plan at once, and at most four agents over all plans. Two open rounds never change the same file; the column **Waits for** names where the plans meet.

**How long.** Four agents at most, at the pace of the plan of 2026-12-25 ([measured there](motion-library.md)): twelve rounds, 1.4 hours of work each, all merged after 7 hours and 50 minutes.

| | Rounds | Work of all agents added up | On the clock, one gate for each row above | On the clock, one gate for each round |
|---|---|---|---|---|
| P0 | 8 | 16 hours | about 10 | about 14 |
| P0 and P1 | 19 | 37 hours | about 26 | about 34 |
| All | 23 | 42 hours | about 30 | about 40 |

These are estimates, and your looks and merges come on top. The gate decides the time, not the writing: one and a half hours each, one after the other, because no more than two browser tests fit into the memory at once. The advice is one gate for each row, as in the plan of Studio Demo: `tools/studio/merge-batch.sh` joins the branches, runs the gate once and prints the commands for one pull request. A gate by area, 10 to 15 minutes for a change in one workspace, is phase 2 of the [testing plan](testing.md) and not built yet. Built before P1, it saves more hours than any round here costs.

## Rules every round keeps

- **One round is one branch** with its own tests and its own pages, useful alone, merged by the user. The rounds of one row may share a gate and a pull request. No round starts before this plan is approved.
- **No new dependency, no second way to build an interface.** Everything is made with the kit in `apps/studio/ui`. Texts go through `t()` with their Vietnamese in `apps/studio/lang/vi.json`, colours are tokens, both themes, 12 px or more.
- **Every action is a command** with a row in `Ctrl+K`, a `data-cmd` and a mark in `apps/studio/agent/marks.ts`. What changes a value can be undone in one step.
- **Nothing on the stage may cost while it is off.** No writing to the page on each frame, no light added later, no new shader program while a clip plays. Films and the pictures of the tests are never touched by a rule that saves work.
- **A new word in a link is left out at its first value**, so links and notes from before open as they did. New are the exact views ([HU4](#hu4--exact-sides-moving-the-picture-closer-to-arms-and-feet)), the mode of the stage ([HU5](#hu5--clay-on-every-item-and-materials-that-show-their-colours)), what is put away ([HU12](#hu12--parts-put-away-and-a-note-that-names-what-is-ringed)), a row ([HU21](#hu21--find-a-setting-by-its-name-or-by-pointing-at-the-model)) and no perspective ([HU22](#hu22--a-view-without-perspective)).
- **Nothing is taken from humanoit but ideas and a few short functions**, written again in TypeScript. A piece that stays recognisable keeps its MIT notice in `LICENSES/`: humanoit's own, or, for anything from its folder `nixie` (the fine drag of [HU3](#hu3--exact-values-and-a-way-back-out-of-a-drag), the filter of [HU21](#hu21--find-a-setting-by-its-name-or-by-pointing-at-the-model)), the one of NixieFX ([the text](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/public/licenses/NixieFX.txt#L1-L12)). No model, picture, texture or name comes over.
- **Agents never save what the user's window holds, never reset or restore a project**, and never take a decision of the workshop. What their own tools change is saved with one Undo, as today.
- **A private model stays private.** An agent is told its id and its name, and no picture, material or bone of it.
- **Numbers with HIYUKI and Studio Demo** are measured once by hand where Studio Demo is installed, and written into the pull request. The gate holds the same rules with the small package of SD2, which gets what a round needs, such as a clip with a camera of its own.
- **What a round changes is described where people read it:** the guide, the pages for agents, and the pages of the site in both languages.
- **Try it once on the Windows computer**, or say in the pull request that nobody did. Keys and the middle button behave differently there.
- **Nothing here needs a paid service.**

## Settled without asking

Choices that were made for you. Say so if you want one otherwise.

- The exact sides keep the normal lens. The view without perspective is a switch of its own ([HU22](#hu22--a-view-without-perspective)), because effects drawn as points shrink through a long lens.
- `Shift` and a drag moves the picture, and so does the middle button. The right button goes on turning it, and a click with it opens the menu of [HU21](#hu21--find-a-setting-by-its-name-or-by-pointing-at-the-model).
- With the mouse `Shift` is ten times finer, with an arrow key it is ten steps. The analysis calls that a weakness of humanoit. It stays, because `Shift` and an arrow key mean ten steps in the Studio already. The hint of the row says both.
- Clay has one colour and one light, for every model and both grounds. It cannot be set, so two pictures can always be compared.
- A project always opens in its full look, whole and in **Original**, also when it was saved in clay or with a part put away.
- "Go back" in the workshop stays final. The Studio says so then, and **Go back on a copy** keeps the work. An undo for it would be one more way to change the step.
- A reset goes to the original value, as today. What differs from the last save is said by the Project button alone.
- The agents get new arguments on the tools they have, and no new tool.
- Numbers for faces, bending and feet stand beside a picture and block nothing. The user decides.

## Tests that will say something else

These checks hold today's behaviour. The round that changes it changes them on purpose, and says so in its pull request:

| Test | It says today | With |
|---|---|---|
| `tests/lib/studio-ui-dock.mjs`, `tests/studio-character.mjs` | The camera's select has exactly three choices | [HU4](#hu4--exact-sides-moving-the-picture-closer-to-arms-and-feet) |
| *practice.mjs*, one of Studio Demo's own tests | The key `4` changes nothing outside the Training room. No fighter reads it any more, and the guide still names it | [HU4](#hu4--exact-sides-moving-the-picture-closer-to-arms-and-feet) |
| `tests/studio-character.mjs` | A weapon has no bar with modes on the picture | [HU5](#hu5--clay-on-every-item-and-materials-that-show-their-colours) |
| `apps/api/tests/editor.test.ts`, `tests/api-calls.mjs` with `tests/fixtures/api-calls.json` | A save without a reset cannot be restored | [HU14](#hu14--go-back-to-any-save) |
| `tests/studio-agent.mjs`, `tests/studio-avatar-requests.mjs`, `tests/lib/studio-ui-tasks.mjs` | Measuring a clip took as long as the clip, and served as the long job. Changed: the first presses **Take every frame**, the other two only look whether the command is on | [HU15](#hu15--feet-measured-within-seconds-and-the-worst-places-in-one-picture) |

## Risks

| Risk | What is done |
|---|---|
| Three plans at once touch the same shared files (`apps/studio/lang/vi.json`, `apps/studio/agent/marks.ts`, `apps/studio/studio.ts`, `tools/test/suite.sh`) | At most two rounds of this plan beside the others. The later one takes over the changes of the earlier one before its gate |
| More buttons on the picture | The sides go into the list of views that is there, and clay into the bar that is there. A round that adds a button names the one it replaces |
| A stage that is not drawn leaves an old picture standing | Whoever needs the picture says so and gives it back, a test counts the drawings, [HU20](#hu20--a-covered-stage-rests) goes once through every entry of `apps/studio/renderhooks.ts`, and *?cover=0* draws as before for one release |
| New checks cry wolf | [HU17](#hu17--skin-that-turns-over-found-in-every-expression-at-every-strength) and [HU18](#hu18--eight-test-poses-in-rig) look at the worst rows of real characters first. If fewer than half are real, the numbers do not ship |
| Shorter words in the list of tools mislead an agent | A fresh agent is given the same five tasks before and after. The words that led it wrong come back |
| The first round of a chain is late | Each round is useful alone. Only what **Waits for** names has to wait |

## Left out

What humanoit has and the Studio should not take is in the [analysis](../research/humanoit.md#74-what-must-not-come-over), each with its reason. Of the ideas that were worked out for this plan, these fell in the check:

| Idea | Why it fell |
|---|---|
| Less sharp while something moves, on weak computers | Left out until somebody says that the stage is slow on their computer. The rule is there (`quality()` in `packages/renderer/render.ts`), and only Studio Demo calls it |
| A list of all jobs of a character with what was asked each time | Nobody has missed it yet. The words of a job stay in their box until it is done ([HU11](#hu11--say-what-to-change-when-something-is-built-again)) |
| A half-written note, moved levels and the view survive a crash | Nobody has lost one yet, and `Ctrl+S` and the mark come first ([HU7](#hu7--what-is-not-saved-is-said-ctrls-saves-and-a-model-comes-back-out)) |
| An agent names the value it expects before it changes one | `try`, the answer with both values and the careful undo do this already |
| A picture beside each answer to a note | One click on the note leads to the place in 3D |
| A sound heard together with its move in the SFX library | That page covers the stage, and one press puts a sound on the held frame already |
| Effects made ready when the pointer rests on a card | No wait was measured there |
| An axis ball, a zoom number, a line of gestures on the picture | Keys and the status bar do it |
| A table of what each level of detail costs, presets for game engines | The table is in the LOD tab. The user took out the delivery to the game Tu Tiên (2026-12-23), and has asked for no other engine |
