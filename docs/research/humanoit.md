# humanoit, taken apart

What a public browser editor for 3D characters is built from, how its best parts work, how its interface is made, and where it is better or worse than the Studio. Read on 2026-12-26. The plan that follows from it: [What the Studio takes from humanoit](../planning/humanoit.md).

## In short

- **Two different tools.** humanoit makes a person with sliders: body, face, hair, clothing, pose. The Studio judges finished characters: motion, effects, sound. They meet in the stage, the panels, the agents and the workshop, not in the content.
- **Its best work is small.** A number that can be dragged, typed and stepped. A reset arrow that says which value it brings back. Front, side and top on one key. Clay in one click. A picture an agent takes without moving the user's camera.
- **It protects a decision.** For body, head, hair and clothing the editor, not the agent, takes the picture the user judges, and an approval counts only for the picture that was on the screen.
- **Most of its code cannot move.** More than half of it shapes one fixed body, Epic's MetaHuman, of 54,412 points and 342 joints. (A second and simpler one, Momentum, can be chosen.) A finished VRM has nothing of either.
- **Its ground is weaker than the Studio's.** No check of types, no list of commands, one object everything hangs from, a dark theme only, and no browser test on GitHub.
- **Licence.** Its code is MIT and may be copied into the Studio with the notice. Its models, its pictures and hair made with SAFE-Hair may not ([section 6](#6-what-may-be-copied)).

## 1. How this was read, and what it does not say

- The fork `nguyenbinhanltv/humanoit` of `azakhary/humanoit`, version 1.2.0, commit `31ebd49` of 2026-12-24. Every link below opens that commit.
- Eight readings by area: architecture, interface, stage, motion, files, agents, content, engineering. Then other readers opened every line that is cited here and compared it with the sentence; what they found wrong is corrected.
- **Nothing of it was run on this computer.** Its public site was opened in a browser without sound: the start page, the editor with a start character, the four view modes, menus and panels. No terms were accepted and nothing was installed, so hair, clothing, face capture and the guided build were read, not seen.
- Frame times are its own limits, not measurements. "Lines" are lines of JavaScript, TypeScript and CSS.

## 2. Architecture and stack

| | humanoit | AAA Studio |
|---|---|---|
| Language | JavaScript modules; eight TypeScript files came in with borrowed code. Types are never checked, and there is no linter or formatter | TypeScript 5.9 in strict mode, checked on every pull request |
| Interface | `h()` on the plain DOM. React 19 only for the guided build's graph and one colour picker | `h()` on the plain DOM with signals, Tailwind CSS 4 |
| 3D | three 0.181, three-mesh-bvh, meshoptimizer | three 0.180, @pixiv/three-vrm |
| State | One plain JSON object, the project, with a frozen copy of the last save | A state of the view that every link carries, and a document for each project in the store |
| Heavy work | In 22 workers beside the page: measuring, fitting, garments, hair, motion, packing files | On the page itself. Its one worker only keeps the time of the frames while the window is covered (`apps/studio/agent/frames.ts`) |
| Data from outside | zod 4 for what an agent sends, the same schema in the page and in the MCP server. Project files by functions written by hand | zod in the MCP server; checks written by hand in the API |
| Build | Vite 7. Six HTML pages, of which two go online | Vite 7 |
| On the user's machine | "Companion", a Node service on the loopback address | The API inside the development server, SQLite |
| Online | A static build behind a small Node server that hands out the library and counts visits. No accounts. Projects stay in the browser or in a folder of the user's | Accounts, PostgreSQL, S3 |
| Agents | MCP server → WebSocket → the open editor tab | MCP server → HTTP API, and a window of its own for pictures |
| Size | 189,000 lines of source, 42,000 of scripts and services, 86,000 of tests | About 99,000 lines in `apps` and `packages` |
| Checks | 706 test files for Node and 102 browser scripts started by hand. GitHub runs the tests that need no private data | One gate of about 140 steps with browser tests, run by hand. GitHub runs types, boundaries, words, server and image |

### Where things are

| Folder of `src` | Files | Lines | What it holds |
|---|---|---|---|
| `app` | 274 | 36,709 | The editor: frame, panels, dialogs, the control kit, the reference board. `nixie` in it holds the widgets adapted from NixieFX |
| `clothing`, `hair-studio`, `extremities`, `portrait`, `head`, `dynamics`, `conform`, `character`, `precision`, `epic`, `skin` | 782 | 109,203 | Everything that shapes the one body: garments, strand hair, hands and feet, skin and make-up, fitting a scan |
| `studio` | 55 | 8,270 | The stage: renderer, lights, cameras, view modes, frame budget |
| `wizard`, `automation` | 82 | 10,374 | The guided build with an agent, and what an agent can do in the open tab |
| `motion`, `posing`, `rig` | 95 | 10,280 | Clips, joints, contacts, weights, writing GLB |
| `body`, `dna`, `lips`, `survey`, `wardrobe`, `state`, `presets`, `assembly`, `skirt`, `math` | 81 | 10,600 | Reading the files of a body, lips, measuring, older garments. `state` is the format of a saved body or face, not the state of the editor |
| `platform`, `content` | 51 | 3,410 | Storage, downloads, shared presets |

### State, and how a change travels

The whole project is one plain JSON object, `ctx.s`. One function checks it and brings old files up to date ([app/storage.js:116-122](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/storage.js#L116-L122)), and `ctx.origin` keeps the last save. Several projects can be open as tabs; one is live, the others are parked, each with its own list of undo steps ([app/projects.js:229-251](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/projects.js#L229-L251)).

1. A control calls `ctx.edit(write, phase)`. The phase is `drag`, `end` or `commit` ([app/editor.js:183-284](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.js#L183-L284)).
2. The first call keeps a frozen copy of the state. The write changes the live state and the stage redraws.
3. When the gesture ends, the two are compared. Only a real difference becomes one undo step, 90 at most, and unchanged parts are shared between steps ([app/snapshots.js:16-54](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/snapshots.js#L16-L54)). An error puts the old state back.
4. `ctx.refresh()` runs every function the panel registered ([app/editor.js:81-82](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.js#L81-L82)). When the structure changes, the whole panel is built again ([app/shell.js:127-191](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/shell.js#L127-L191)).

So a gesture is one undo step everywhere, a drag that ends where it began is none, and a control never has to know who else shows the value. The price: every registered function runs on every pointer move, and a rebuilt panel loses the keyboard's place.

### Patterns worth knowing

| Pattern | What it gives | Where |
|---|---|---|
| One contract for whatever fills the view | The normal view and the reference board bring their own cameras and buttons but share one bar, one zoom readout and one set of keys | [app/preview-toolbar.js:10-24](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/preview-toolbar.js#L10-L24), [app/preview-toolbar.js:117-130](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/preview-toolbar.js#L117-L130) |
| View modes as rows of data | Clay, Wireframe and Rig each list their fields with defaults and limits; Full takes those of its look, Realistic or Anime. The settings window is drawn from the list, and only what differs from the default is stored | [studio/preview-pipelines.js:49-69](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/preview-pipelines.js#L49-L69), [studio/preview-pipelines.js:92-120](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/preview-pipelines.js#L92-L120) |
| A provider for the right-hand panel | Anything that can be selected hands over `{key, title, icon, render}` and may add `valid` and `release`. A deleted thing clears its own panel | [app/inspector.js:3-52](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/inspector.js#L3-L52) |
| One map of commands for both ends | Description, strict input, strict output and a read-only mark in one place. The tab and the MCP server check with the same object | [automation/protocol.js:28-60](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/protocol.js#L28-L60) |
| One function that changes the guided build | It returns a new state with the next revision number. Who is blocked and what comes next is worked out when somebody reads, never stored | [wizard/model.js:200-234](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/model.js#L200-L234), [wizard/status.js:79-106](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/status.js#L79-L106) |
| One running, one waiting | A worker keeps the job it has and only the newest request. A drag never builds a queue | [app/measurement-preview.js:4-45](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/measurement-preview.js#L4-L45) |
| Preparing is not changing | Pointing at a card compiles its shaders and fits the garment. Only the click changes the project | [clothing/library-prepare.js:63-97](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/clothing/library-prepare.js#L63-L97) |
| Stored by content | Library files are named by their SHA-256, checked on every read and fetched again when wrong | [platform/library-cache.js:26-81](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/platform/library-cache.js#L26-L81) |

### Libraries

three-mesh-bvh answers "what is under the pointer" and "how far is this surface from that one" quickly. meshoptimizer reduces meshes. fflate and pako pack files. MediaPipe reads a face from video. lucide draws the icons. ws and the MCP SDK carry the agents.

## 3. Core logic and features

### Looking at the character

| What | How it works | Where |
|---|---|---|
| Cameras by name | Seven views (front, three-quarter, left, right, back, top, bottom) and eleven areas from full body to feet, framed from where the joints are now. A move takes 345 ms, starts and ends softly, is instant with reduced motion, and stops when the user takes over | [studio/view.js:5-7](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/view.js#L5-L7), [studio/view.js:34-54](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/view.js#L34-L54) |
| Axis gizmo and number keys | A 92 px ball that turns with the camera. Each axis is a button the keyboard reaches. `1` `3` `7` are front, right and top, with `Shift` the opposite; `5` switches the perspective off | [app/nixie/navigation.js:10-95](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/nixie/navigation.js#L10-L95), [app/preview-toolbar.js:49-66](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/preview-toolbar.js#L49-L66) |
| Clay, wireframe, rig | In clay every part changes to a matt grey of its own and keeps it while the mode is on. Wireframe draws the body's real edges over it, hidden ones on request. The colours in the project are not touched | [studio/figure.js:269-298](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/figure.js#L269-L298), [studio/wire.js:17-24](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/wire.js#L17-L24) |
| Materials borrowed for one drawing | The anime look needs a second set of materials. They are put on for one drawing and taken off again, so nothing of the character changes | [studio/material-variants.js:7-61](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/material-variants.js#L7-L61), [studio/anime-materials.js:94-132](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/anime-materials.js#L94-L132) |
| Two characters side by side | **Compare** puts a character of the library beside the open one in the same 3D view, in the same pose and light. The project stays as it is | [app/editor.js:553-571](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.js#L553-L571), [studio/stage.js:330-347](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/stage.js#L330-L347) |
| Draw only when something changed | Turning the camera asks for one frame. Shadows are drawn again only when the model or a light changed | [studio/stage.js:409-429](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/stage.js#L409-L429) |
| Smooth while moving, sharp at rest | The time of a drawing is measured, on the processor every frame and on the graphics card every third; the longer one counts. Four frames over 8.1 ms lower the resolution one step, sixty under 5.8 ms raise it. When the camera rests the full picture is drawn | [studio/frame-budget.js:4-75](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/frame-budget.js#L4-L75) |
| An honest frame rate | Counts only between real redraws and says "Idle" otherwise, so a still view does not read 1 frame a second | [studio/preview-stats.js:3-60](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/studio/preview-stats.js#L3-L60), [app/preview-diagnostics.js:28-35](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/preview-diagnostics.js#L28-L35) |

### Comparing with a picture

| What | How it works | Where |
|---|---|---|
| Reference board | Six slots, three for the body and three for the face. For the body the user clicks the crown and then the floor, for the face the line of the eyes and then the chin. That gives the picture a height in metres, and from then on picture and model share zoom, pan and crop, side by side or one over the other | [app/reference-data.js:6-9](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/reference-data.js#L6-L9), [app/reference-board.js:359-372](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/reference-board.js#L359-L372), [app/reference-board.js:594-611](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/reference-board.js#L594-L611) |
| The outline of a drawing | No model and no service: read the paper's colour, fill from the border, keep the largest figure. Errors are plain: "Leave space around the whole figure." | [app/auto-align/drawing.js:8-58](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/auto-align/drawing.js#L8-L58) |
| A score for the outline | The mesh is drawn as a flat shape on the processor, up to 1,024 rows high, and compared with the drawing: one number for the whole and one per horizontal band | [app/auto-align/silhouette.js:8-60](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/auto-align/silhouette.js#L8-L60) |
| Two looks of one frame | Four stills from one fixed camera: the scene, the main light from −60° and +60°, and clay. The second set uses the first set's camera and refuses when the lens or the size changed | [app/face-comparison.js:5-10](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/face-comparison.js#L5-L10), [app/face-comparison.js:29-72](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/face-comparison.js#L29-L72) |
| Distance between two surfaces | Typical (root mean square), 95 % and worst distance in millimetres, and the worst point to jump to. The other direction is sampled at 8,192 points, so an arm that nothing covers is noticed | [conform/scan-error.js:13-61](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/conform/scan-error.js#L13-L61) |

### Motion and body

| What | How it works | Where |
|---|---|---|
| Its own motion | Clips from GLB or FBX are moved to the body and played forwards, backwards and frame by frame. Any frame can be kept as a pose, and a solved clip is stored as a file of its own | [app/motion.js:422-434](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/motion.js#L422-L434), [app/motion.js:571-597](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/motion.js#L571-L597) |
| Which foot carries | Reads every frame of a clip and draws one strip for the left and one for the right foot, brighter with more load. A click goes to that moment | [app/motion.js:435-480](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/motion.js#L435-L480), [dynamics/bake.js:37-52](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/dynamics/bake.js#L37-L52) |
| Planted feet on another body | After a clip is moved to other leg lengths, each leg is bent again so that the ball of the foot follows the clip's own path. 86 lines. The test allows 6 mm of sliding | [motion/foot-place.js:63-86](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/motion/foot-place.js#L63-L86), [tests/motion/foot-place.test.mjs:93-105](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/tests/motion/foot-place.test.mjs#L93-L105) |
| Contact between two regions | Measures the gap or says "contact" for hand to body or foot to floor, on demand, on a still frame | [posing/inspect-contact.js:16-71](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/posing/inspect-contact.js#L16-L71) |
| A face from a voice, a video or the camera | A recording of up to ten minutes, or up to three minutes of video, depth pictures or landmarks, becomes curves for the face, and the film is not kept. The voice plays with them, and the motion takes its time from the sound. It needs speech models that are not supplied | [app/voice-panel.js:17-45](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/voice-panel.js#L17-L45), [app/face-capture.js:11-50](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/face-capture.js#L11-L50), [app/motion.js:278-284](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/motion.js#L278-L284) |
| A changed face at every strength | After a change to the face, the blink is tried from 0 to 100 % in steps of one, and sixteen other expressions at one strength. The area of each triangle, seen along its own side, is compared with the same expression on the face before the change; thin and turned-over ones are counted, and the worst is named with its strength | [precision/solve/expression-sweep.js:4-31](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/precision/solve/expression-sweep.js#L4-L31), [precision/solve/expression-sweep.js:33-55](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/precision/solve/expression-sweep.js#L33-L55) |
| Living eyes | Glances, tiny jumps and blinks from a seed: a prepared clip always looks the same, the live view begins with a new seed each time. A look at a point reports when the eye reaches its limit | [portrait/eye-motion.js:10-70](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/portrait/eye-motion.js#L10-L70), [posing/gaze-target.js:40-79](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/posing/gaze-target.js#L40-L79) |
| Swaying parts on a fixed clock | Hair is stepped 60 times a second whatever the frame rate, and what is left over is carried on. Seeking and slow machines give the same picture | [hair-studio/preview.js:47-80](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/hair-studio/preview.js#L47-L80) |
| Slow previews | Two jobs at once, the newest first. A result is found again by a key made only of what changes it | [motion/preview-jobs.js:4-111](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/motion/preview-jobs.js#L4-L111) |

### Files in and out

| What | How it works | Where |
|---|---|---|
| One door for every file | Choose a file or drop it on the page; its ending, and for a mesh its contents, decide what happens. **In:** project, GLB, OBJ, body and face files, hair; for motion also FBX and CSV. **Out:** project, GLB in the present pose, a GLB for games with 52 bones and 51 shapes of the face, an animation rig, OBJ, a ZIP with all parts, texture pictures, hair curves, measurements as CSV, PNG | [app/dialogs.js:77-106](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/dialogs.js#L77-L106), [app/dialogs.js:241-281](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/dialogs.js#L241-L281) |
| Export by purpose | Each row says what the file is for and one line of fact about what is in it. A row that cannot be used says what is missing and leads there | [app/dialogs.js:216-283](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/dialogs.js#L216-L283) |
| Smaller GLB files | After export, the shapes of expressions are stored without their zeros. Plain glTF 2.0, no extension | [rig/sparse.js:35-101](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/rig/sparse.js#L35-L101) |
| Import that shows its guess | A T-pose is wide, so the upright axis is found by comparing depth with height. The guess stands in the field and can be changed | [conform/import-axis.js:15-29](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/conform/import-axis.js#L15-L29) |
| Bone names for engines | One table each for Mixamo, Godot and Unreal | [rig/game.js:3-60](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/rig/game.js#L3-L60) |
| Project files | One archive per project. A save names the version it started from; if the file changed since, nothing is written over: "Reopen it or save a copy with a different name." | [platform/web/projects.js:58-82](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/platform/web/projects.js#L58-L82), [app/projects.js:172-200](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/projects.js#L172-L200) |
| Saving by itself | Only for an agent's saves: three seconds after the last change, twenty after the first at most, and only if nothing else changed meanwhile | [app/project-autosave.js:26-45](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/project-autosave.js#L26-L45) |
| Settings | A draft until Save, except for the assistant and the packages, which act at once. Each page says where its values live: this browser, this project, this account | [app/settings/session.js:9-60](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/settings/session.js#L9-L60), [app/settings/dialog.js:50-54](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/settings/dialog.js#L50-L54) |

### The guided build

An agent makes a character and the user decides at fixed places. This is the part closest to the Studio's Character workshop.

| Step | What is made | Who decides |
|---|---|---|
| Ideation | One drawing, from the user's words and pictures | The user approves it |
| Preview assets | Ten pictures in named places: body and dressed from front, side and back, face and hair from front and side ([wizard/model.js:6-10](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/model.js#L6-L10)) | The user approves the set. A refused set cannot be handed in again unchanged; one new picture is enough |
| Body, head, hair, clothing | Four parts side by side. Hair and clothing are designed at once; the agent is told to fix them to head and body only after those are approved ([wizard/status.js:79-106](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/status.js#L79-L106)) | For each part the editor puts its own picture beside the drawing ([wizard/model.js:410-420](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/model.js#L410-L420)). The user approves, or says what must change |
| Final fitting | Everything together | The agent closes it |
| Final result | The finished person | The user approves it |

Each step shows one of fifteen states in words and colour, such as "Needs review" or "No recent update"; a waiting step says for what: "Needs Body", "Needs your input" ([wizard/status.js:27-51](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/status.js#L27-L51)). Refusing the first drawing, the ten pictures or the final result needs a reason. One of the four parts is refused with one press.

### Agents

| What | How it works | Where |
|---|---|---|
| Change without overwriting | A batch of up to 128 values. Each may carry the value the agent read before. If the user moved that slider meanwhile, the whole batch is refused; otherwise it is one undo step | [automation/controls-catalog.js:353-389](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/controls-catalog.js#L353-L389) |
| A picture that can be repeated | Any named view and area at an exact size. The user's camera is put back even when drawing fails. A picture of the present view, and each close-up of a garment, carries a key of the camera, so two of them can be proven to share it | [automation/controls.js:15-48](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/controls.js#L15-L48), [automation/controls.js:93-110](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/controls.js#L93-L110) |
| A close-up that is real | A part of the view drawn again at full size, never enlarged. Light from the left and the right shows the surface. If hiding the part changes fewer than 64 pixels, the picture is refused: the part is not in it | [automation/garment-capture.js:9-53](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/garment-capture.js#L9-L53), [automation/garment-capture.js:55-105](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/garment-capture.js#L55-L105) |
| Try, then apply | A proposal has an id, can be applied once, and only while the character is still the one it was made for | [automation/variation.js:94-131](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/variation.js#L94-L131) |
| Approval tied to the picture | When an agent asks for a decision on body, head, hair or clothing, the editor itself takes front and side, puts them beside the approved drawing at one scale and stores the sheet. The agent cannot supply it. Approving needs the id of that sheet. The first drawing, the ten pictures and the final result come from the agent and are approved without such an id. The list of what an agent may send has no "approve" in it | [wizard/controller.js:272-311](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/controller.js#L272-L311), [wizard/model.js:329-333](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/model.js#L329-L333), [automation/wizard-protocol.js:50-82](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/wizard-protocol.js#L50-L82) |
| A silent agent | After two minutes without a word, "In progress" becomes "No recent update" | [wizard/status.js:6-15](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/wizard/status.js#L6-L15) |
| Paid work is never sent twice | A receipt is written before the first upload. The same request finds it: a 3D scan goes on with the job already paid, a picture is refused with "Already submitted. Check the previous job before trying again." | [services/wizard.mjs:87-119](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/services/wizard.mjs#L87-L119) |
| Refusals that help | "Close Settings before requesting edits." "Finish the clothing edit first." Each names the way out | [automation/editor.js:26-37](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/automation/editor.js#L26-L37) |

### For the developer

| What | How it works | Where |
|---|---|---|
| Count work, not milliseconds | Browser scripts wrap the drawing and update functions and count: five camera moves in one frame must give one drawing, a hidden part must not be rebuilt. The result is the same on a slow machine | [scripts/qa/hair-orbit.mjs:26-62](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/scripts/qa/hair-orbit.mjs#L26-L62), [scripts/qa/body-drag.mjs:70-120](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/scripts/qa/body-drag.mjs#L70-L120) |
| Open the exported file again | The export test loads the GLB it just wrote and compares every point of the body with the view: under 0.005 mm | [scripts/qa/exports.mjs:60-97](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/scripts/qa/exports.mjs#L60-L97) |
| Licence notices from the lock file | Written by a script, compared on GitHub, an error when a notice is missing or old | [scripts/licenses.mjs:10-37](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/scripts/licenses.mjs#L10-L37) |
| Nothing private in a release | Lists of forbidden paths, file types and fingerprints, checked before and after the build | [scripts/package-audit.mjs:14-72](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/scripts/package-audit.mjs#L14-L72) |
| Old chunks stay | The server keeps the scripts of earlier releases for 14 days, so a tab opened before a release can still load its later parts | [deploy/release-assets.mjs:32-72](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/deploy/release-assets.mjs#L32-L72) |
| Several servers at once | Vite's cache folder carries the port, so two sessions do not disturb each other | [vite.config.js:17-22](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/vite.config.js#L17-L22) |

## 4. Interface and design system

### Layout

A 46 px top bar over three rounded cards, 12 px from the edge and 4 px apart ([app/editor.css:52-66](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.css#L52-L66)).

| Part | Size | What is in it |
|---|---|---|
| Left card | 468 px | A 73 px column with icon and name for twelve areas, and beside it the tool's panel: title and reset, a line that says when the last save was, sub-tabs, a filter, the sections |
| Stage | the rest | Head of 36 px: camera, area, what is visible, picture. Foot of 36 px: zoom, find a control, view mode, references, turntable |
| Properties | 324 px | Empty until something is selected. A drawer below 1024 px |

Widths can be dragged or changed with the arrow keys, are remembered, and are capped by the window (`min(468px, 41vw)`), so a width saved on a large screen cannot break a small one.

### Navigation

- Three levels: area, sub-tab, section. Every area remembers its last sub-tab. In hair and face it becomes four levels that look alike.
- Open projects are tabs in the top bar.
- Choosing an area moves the camera to that part of the body, unless the user came by pointing at the model ([app/editor.js:686-689](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.js#L686-L689), [app/control-finder.js:24-25](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/control-finder.js#L24-L25)).
- The start page needs no 3D. The first match of a search is already chosen, `Enter` opens it, arrows move, and a slow answer never replaces a newer one ([app/nixie/project-dialogs.js:200-257](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/nixie/project-dialogs.js#L200-L257)).
- `Esc` goes back one layer at a time: menu, playback, adding points, full view, drawer, selection ([app/dialogs.js:299-326](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/dialogs.js#L299-L326)).
- There is no command palette and no list of keys in the code. The help window is typed by hand and the hints under the picture are a second list.

### Inspector, toolbars, controls

- **Number row.** One 24 px row is the slider, the number field and the step buttons. Dragging starts after 3 px and moves from where the value is; `Shift` makes it ten times finer. Arrow keys step, `Home` and `End` jump, `Enter` keeps, `Esc` puts the typed text back ([app/ui.js:78-199](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/ui.js#L78-L199), [app/nixie/stepper.js:5-43](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/nixie/stepper.js#L5-L43)).
- **What did I change?** Every row compares itself with the last save. A changed row has a coloured name and a live reset arrow whose hint says the value it will bring back. The panel's head says "Reset to last save · 18:35" ([app/ui.js:128-139](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/ui.js#L128-L139), [app/shell.js:143-168](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/shell.js#L143-L168)).
- **Filter.** From five rows on, a field narrows the panel while typing, in both languages (English and Simplified Chinese), opens the sections that match and closes them again afterwards ([app/nixie/panels.js:46-85](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/nixie/panels.js#L46-L85)).
- **Point at the model.** After `I`, pressed again to end it, the part under the pointer lists the controls that change it. Choosing one opens the right place, scrolls there and marks the row for 2.6 seconds ([app/control-finder.js:18-37](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/control-finder.js#L18-L37), [app/control-finder.js:43-129](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/control-finder.js#L43-L129)).
- **What the mouse does now.** A small line in the corner of the picture lists the gestures of the current tool. The key being held lights up ([app/viewport-cursor.js:6-40](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/viewport-cursor.js#L6-L40)).
- **Colour.** Two pickers that look alike. One lies over the browser's own field and has copy, paste and "Original" ([app/nixie/color.js:5-93](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/nixie/color.js#L5-L93)); the other is a React part for nail polish, lights and the backdrop ([app/nixie/picker.jsx](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/nixie/picker.jsx)).
- **Bars that shrink with the stage.** They answer to the stage's own width, not the window's: icons go first, then labels, then the row becomes a list ([app/editor.css:218-237](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.css#L218-L237)).

### Colour, type, space

- Warm dark browns and two tones of terracotta: page `#1c1a18`, panel `#252220`, sunken `#191714`, text `#e7e1d9`, `#cc785c` for edges and surfaces, `#df9374` for pressed buttons, icons and the focus line, `#ffb492` for changed or highlighted text ([app/nixie/widgets.css:9-35](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/nixie/widgets.css#L9-L35), [app/editor.css:1-8](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.css#L1-L8)). There is no light theme, and many colours stand as numbers in the rules.
- IBM Plex Sans for words, JetBrains Mono for numbers, 12 px as the base, down to 9 px. Two tokens for sizes, none for corners, type or time.
- Two weak greys fail the usual contrast: about 3.2 to 1 and 2.2 to 1 on the panel (calculated).

### States

| State | What the user sees | Where |
|---|---|---|
| Starting | The frame with its real names is drawn before the engine arrives, with one line that says what is loading. A failure offers "Try again" or "Retry" | [app/frame.js:23-39](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/frame.js#L23-L39), [platform/web/start.js:25-30](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/platform/web/start.js#L25-L30), [app/editor.js:1040-1043](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.js#L1040-L1043) |
| Busy | A pill with a spinner, invisible for the first quarter of a second so short work does not flash. The whole editor is blocked meanwhile | [app/editor.js:114-122](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.js#L114-L122), [app/editor.css:301-307](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.css#L301-L307) |
| Downloading | One line after 180 ms, one name or "3 library items", gone at the end | [platform/library-cache.js:9-24](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/platform/library-cache.js#L9-L24) |
| Empty | Says what is empty and what to do next, different for each source | [app/nixie/project-dialogs.js:219-225](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/nixie/project-dialogs.js#L219-L225) |
| Disabled | The hint says why: "Choose a hairstyle in Hair first" | [app/shell.js:266-273](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/shell.js#L266-L273) |
| Done | "Fitted light · Unchanged skin · Undo to restore": what changed, what did not, and the way back | [app/appearance/solve.js:181-192](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/appearance/solve.js#L181-L192) |
| Error | A cause and an action; 6.8 seconds instead of 2.8 | [app/editor.js:104-113](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.js#L104-L113) |

### Keyboard and screen readers

Good: every icon button has a name, the browser's own slider stays under the drawn one, the axis gizmo and the panel edges work with keys, reduced motion is respected. Weak: messages appear inside the part that is blocked, so a screen reader may not read them; focus is lost when a panel is rebuilt; a slider row has up to six stops for the `Tab` key; the focus line is one pixel.

## 5. Weak sides

- **One object for everything.** `ctx` holds state, interface and services, about two hundred members without a type, and nearly every module receives it ([app/editor.js:64-92](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/editor.js#L64-L92)).
- **Very long functions in very dense code.** Six have more than 500 lines, the longest 824. One-letter names, long chained lines.
- **Work on every frame.** Guides over the picture are written again as SVG text on each drawing, and every registered function runs on each pointer move.
- **Undo builds the document again.** The whole setup runs and focus is lost.
- **A person alone is only asked.** Closing the page or opening another project asks about unsaved work, but saving by itself and recovery after a crash exist only while an agent is linked. A changed project shows no mark on its tab.
- **`Shift` means two opposite things** in the same number row: finer while dragging, ten times coarser with the arrow keys. The plan keeps the same for the Studio, because its arrow keys mean ten steps already; there the hint says both. A drag on a row cannot be cancelled with `Esc`.
- **Translation by watching the page.** English text is found in the finished page and replaced. Changing a word silently loses its translation ([app/i18n/editor-locale.js:60-72](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/i18n/editor-locale.js#L60-L72), [app/i18n/engine.js:23-64](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/src/app/i18n/engine.js#L23-L64)).
- **Long instructions for agents.** The guide for the guided build has about 10,000 words. "Copy LLM instructions" in it also switches on control, pictures and files, with only small print to say so.
- **The checks a person sees are not automatic.** The 102 browser scripts never run on GitHub, and `npm run dev` builds the whole application before it starts.

## 6. What may be copied

| Part | Terms | For the Studio |
|---|---|---|
| Its own code and documents | MIT ([LICENSE](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/LICENSE)) | May be copied into this repository (Apache 2.0). The notice goes to `LICENSES/` |
| Number row, filter, axis gizmo, colour picker, start page (folder `nixie`) | Adapted from NixieFX, MIT, with a notice of its own ([public/licenses/NixieFX.txt](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/public/licenses/NixieFX.txt)) | The same, with that notice |
| Hair solver, curl mathematics | Apache-2.0 with notices ([LICENSES.md:1-20](https://github.com/nguyenbinhanltv/humanoit/blob/31ebd49/LICENSES.md?plain=1#L1-L20)) | Not needed |
| Hair made with the SAFE-Hair models | Research only | No |
| The garment solver NeDO | GPL-3.0 | No |
| Character data, skins, pose tables | Terms of Epic Games or of their publishers. Free are only three skin maps (Soft Porcelain, MIT) and the second body, Momentum, with its pose data (Apache-2.0) | No, and not needed |
| Thumbnails, illustrations, name and logo | Not part of the MIT grant | No |

What the plan takes are ideas and a few short functions, written again in TypeScript with the Studio's own kit. A piece that stays recognisable keeps the notice.

## 7. Next to the Studio

The Studio was read at commit `a608c9f5`. Both sides of every row were opened in the code, by one reader who wrote it and by others who tried to refute it. "Measured" means tried on this computer in a separate copy of the Studio, headless and without sound, on 2026-12-26. The last column names the round of the [plan](../planning/humanoit.md) that acts on it.

### 7.1 Where humanoit is better or leaner

| | humanoit | The Studio today | Round |
|---|---|---|---|
| Setting a value | The whole row is the slider, `Shift` is ten times finer, and its pose handles go back to where they were with `Esc` | A slider in the Shader tab is 62 px long for 200 steps (measured), so one pixel is three steps. No fine drag. `Esc` drops a stroke on a picture only; bars and curves keep what they have (`apps/studio/ui/bars.ts`) | HU3 |
| What a reset brings back | The button says the value, a changed row is marked | A button on a changed row, without the value (`apps/studio/ui/field.ts`) | HU3 |
| Looking from an exact side | Seven views, eleven areas, keys, moving the picture | Three views: whole body, portrait, back, all turned a little. No straight front or side, no moving the picture, no way to a hand or a foot (`apps/studio/camera.ts`, `apps/studio/stagekit/shots.ts`) | HU4 |
| Without perspective | One key, on the main stage | Only in the Proportions step of the workshop | HU22 |
| Seeing the shape alone | Clay in one click, everywhere | Wireframe, weights, leading bones and skeleton, on the Character page. No clay (`apps/studio/rig.ts`) | HU5 |
| What lies in the way | Single layers hidden, or one shown alone, with a count such as "3 of 5" and one press to bring all back | Nothing can be put away | HU12 |
| From the picture to the setting | Point at the arm, see the settings that change it | A click on the model selects nothing. The Shader tab offers 146 materials in one list (measured in Studio Demo) | HU12, HU21 |
| Finding a row in a panel | A filter from five rows on, in both languages | A search in lists, libraries, the guide and `Ctrl+K`, in no panel of settings | HU21 |
| Trying the look of a material | Each value is declared once with name, range, step and unit; a draft shows live and never enters the project | Only in the Shader tab of Skill VFX, with the names of the code; plain materials are left out, and a project without moves has no such tab (`apps/studio/workspaces.ts`) | HU13 |
| The last save | Its time and a button in the head of every panel, and a key | Its time only in the Assets dialog, the button there and in the SFX library. No key | HU7 |
| The way back | "Reset to last save" with its hour, and an agent's named copy before a risky step. No list of earlier saves | Every save is kept with date and author, but the user can restore only those that a Reset has copied (`apps/api/editor.ts`) | HU14 |
| A picture an agent can repeat | Any side and any part; for the present view and for close-ups of a garment also a key that proves the same camera | Front, head, behind and two arms. An arm's side comes from the pose, so it differs after a repair. No way to ask for the same camera again (`apps/mcp/window.ts`) | HU6 |
| Rules for judging a picture | A table from what looks wrong to what shows it, and a change of course after two tries without gain | How to call the tool, and "look before you say" (`docs/studio/agents/pictures.md`) | HU6 |
| Two writers | A save names the version it began from and is refused when that is gone | True for the project's document, for the API and for deliveries. Not for the page's own notes: a window that had not read an agent's answer took it out of the note's history (measured) | HU1 |
| The approved picture | Beside or over the model at three angles | Only in Proportions (`apps/studio/avatar/steps/proportion.ts`) | HU9 |
| A photo or film over the figure | Two marks, crown and floor, and it has the right size and place | The reference video fills the whole stage and cannot be moved (`apps/studio/refvideo.ts`) | HU16 |
| How a job stands | "No recent update" and the hour of the last report. One function tells the user and the agent who waits for whom | The hour shows after 30 minutes only. A stopped job reads "Done" when it starts and ends at the same step, and a finished free request reads "Cancelled" (`apps/studio/avatar/workspace.ts`) | HU8 |
| Proof with a result | For body, head, hair and clothing the editor draws the sheet the user judges; the agent cannot hand one in. The outfit from before stays on view | A job is complete when its files are there, and at that moment the state from before is thrown away | HU9, HU10 |
| What was asked, and refused | The words of a refusal stay with the step for the next try | "Build the head again" takes no words. An ended job keeps its number, the character, its end and the time (`apps/api/avatar/requests/store.mjs`) | HU11 |
| Testing the weights | A fixed list of poses, and the largest distance with its point | Five sliders moved by hand, without a number or a place (`apps/studio/avatar/steps/state.ts`) | HU18 |
| Faces at every strength | The blink in a hundred steps, sixteen other faces at one strength, the worst triangle named, against the face before the change | Half and full strength: whether anything moves, and whether half is half (`pipelines/avatar/verify-vrm-expressions.mjs`) | HU17 |
| Numbers and picture in one answer | Both, with a label on each cell | The motion check gives rows and sends the agent to take a picture for each | HU15 |
| One broken part | It is listed with its error, and the rest works | One project package with an unknown word in its list stops the whole Studio (`tools/project-packages.ts`, measured) | HU1 |
| What may get into the public repository | Every file is checked against lists on each pull request | The image refuses private endings. Nothing looks at what Git tracks | HU2 |
| A file that comes in | Looked at before it is used, with one sentence on what is wrong | Taken without a word; what cannot be read shows later on the stage | HU19 |
| A file that goes out | One window that says of each file what is in it | A model that went in through **Assets** cannot be got out (`apps/studio/project/panel.ts`) | HU7 |
| Work when nothing happens | No drawing | 60 drawings a second with a still character, and the same under the two libraries and an open effect room, which cover the stage. Under the VFX library that is 26 % of a processor core against 6 % without it (measured) | HU20, for the covered stage only |
| Sharpness and speed | The time of a drawing decides, in steps, and a resting view is sharp again | Frames a second decide, and only in Studio Demo (`packages/renderer/render.ts`) | left out until somebody needs it |
| After a crash | While an agent is linked, each finished edit comes back by itself after a reload | Presets and placed things are there again. A half-written note, moved sound levels and the view are not | left out until somebody misses it |
| Living eyes | Glances and blinks from a seed, the same each time in a clip | A blink by chance and five fixed directions, in the Expressions step only (`apps/studio/avatar/steps/vrm-view.ts`) | with ML1b |

### 7.2 Where the Studio is ahead

| | The Studio | humanoit |
|---|---|---|
| Ground | TypeScript in strict mode, fixed borders between the parts, a check for dead code | Types are never checked, one shared object |
| Getting around | Seven workspaces round one stage, `Ctrl+K` for every action, item and page, and a link to any place | Twelve areas in three levels, four in hair and face. No palette |
| Commands | 274 commands in one table. Button, key, `Ctrl+K` and agents reach the same one, and a command that is off says why (`apps/studio/ui/commands.ts`) | No table. Keys and help are written by hand in two places |
| Undo | Named steps for each project, page and item, also for work on the server; undo on one page never takes back a change of another (`apps/studio/ui/history.ts`) | One list for each open project; every undo builds the document again |
| Two windows on one project | Joined field by field, and only a true conflict is asked (`apps/studio/project/rebase.ts`) | The later one stops |
| Handing a view on | The whole state in a link and in each note: item, clip, frame, effect, camera (`apps/studio/state.ts`) | Kept inside the project |
| Before and after | Recorded pictures with a difference for each frame, and an earlier version of a clip beside the present one in 3D | Four stills of the face, and a character of the library beside the open one in 3D. Not the state before |
| Faults over whole clips | Every frame of every clip, hands folded back and arms inside the body, compared with last time (`apps/studio/faultcheck.ts`) | A strip of which foot carries over a whole clip, garments at three moments of one loop, and the gap between two chosen regions on a still pose. No list of faults |
| Saying what is wrong | Pen, ring, arrow and pin on the picture, each with its own note; notes that carry the clip and the frame, with an answer | Words and pictures in a message |
| Loading, empty, failed | A start in five steps with a bar by bytes, an error screen that names the step and offers a lighter item, late parts with "Try again", empty places that say what to do (`apps/studio/boot-screen.ts`, `apps/studio/ui/lazy.ts`) | As careful in its words, but the whole editor is blocked while it works. Better in one point: the message after a long step says what changed, what did not, and the way back |
| Light and dark, contrast, screen readers | Both themes from the same names, contrast measured, an automatic check of 11 screens on each full run (`apps/studio/styles/tokens.css`, `tests/lib/studio-ui-a11y.mjs`) | Dark only, two greys too weak to read, no check |
| Languages | English and Vietnamese by key | English and Simplified Chinese. Text is found in the page and replaced |
| Agents | 32 tools and one short page for each kind of work, an HTTP API, changes that can be tried and taken back, pictures and films without an open window, nothing told of a private model | 60 tools and guides of up to 10,000 words, only while the editor is open in a tab |
| Tests | One gate of about 140 steps, many in a real browser, which count shader programs, draw calls, page writes and bytes | 102 browser scripts started by hand |
| Together, and rights | Accounts, a server, links for guests; a file without a maker and a licence is not shared (`apps/api/rights.ts`) | A site without accounts; the terms are shown before an export |

### 7.3 What fits which work

| Work in the Studio | What fits | What does not |
|---|---|---|
| **Character** | Clay and exact sides to judge a shape. The colours and pictures of each material. Parts put away. The look of a material tried in every project. What a file lacks, said when it comes in | Sliders for body and face, garments, strand hair, skin layers |
| **Rig** | Fixed test poses. Skin that turns over in an expression, after a trial. The approved drawing beside the model. A job taken back | An editor of joints, brushes for weights |
| **Animation** | Reading a clip at fixed times and not while it plays. The camera on feet and hands. Numbers and a labelled sheet in one answer | Moving clips to another body, which the [motion library](../planning/motion-library.md) does; a face from a voice or a video; solving a whole body |
| **VFX** | Exact values and a drag that can be given up, also on the bars and the curve. The reference film laid over the figure in its true size. A filter over the settings of a material. Nothing drawn under a page that covers the stage | Its anime shader |
| **SFX** | The slider that goes ten times finer, for levels. The mark that says a level is not saved, and `Ctrl+S` | It has no sound effects, no levels and no mixer. Its one sound is a recorded voice played with a face made from it, and that needs speech models it does not supply |
| **Agents** | Any side, the same camera twice, a place given by a note, rules for judging and for changing course | More tools, long guides, an approval given by an agent |

### 7.4 What must not come over

| | Why |
|---|---|
| The shared object, watchers over everything, panels built again | The Studio's signals and commands do the same with less work and without losing the keyboard's place |
| React, its graph library, its colour pickers, a second icon set | The [Character Wizard](../planning/character-wizard.md) now takes the idea of the graph and builds it with the Studio's own controls. |
| Everything that shapes its body: fitting to a picture, garments, hair, skin, 109,000 lines | Bound to 54,412 points and 342 joints. A finished VRM has its own |
| Its solver for clips, and its feet on another body | Planned with numbers and a gate in the [motion library](../planning/motion-library.md). A second solver would give a second truth |
| A face from a voice, a video or the camera | It drives the controls of its own face, the voice needs models that are not supplied, and nobody has asked for speech |
| A true camera without perspective on the main stage | The outlines and the rim light of the characters are wrong with it, and every pass would need a second camera. A very long lens gives the same picture (HU22) |
| A second character beside the open one | One item stands on the stage, and light, camera and measuring are made for it. With HU4 and HU5 two are looked at one after the other, from the same side and in the same light |
| The axis ball, the zoom number, picking while the pointer rests | Keys and a list do it already. A ray at every rest of the pointer costs time and shows menus nobody asked for |
| Undo by copies of the whole document | It would forget sounds, effects, other windows and work on the server |
| A reset that means "as last saved" | Here a reset means the original. Two meanings on one button are worse than none |
| Saving by itself | A save here is a version with an author that other windows join. The user decides when |
| Companion, pairing, only an open tab for agents | The Studio's server runs on the machine already, and agents need no open window. A second channel is a second door to guard |
| Verdicts of a critic and a lead agent before the user | One picture and one press by the user are enough, and an agent does not approve its own work |
| A score for the outline | The pilot of the agent-built characters showed that such a number finds a wrong shape but does not rank two good ones |
| A picture bound to each answer of a note | One click on the note leads to the place in 3D, and clips have **Before and now** |
| The value an agent expects with every change | Agents here change a few named values. `try` shows the change first, the answer has both values, and undo takes back only what is still as it was left |
| Guides of 10,000 words, procedures inside tool descriptions | The list of tools has a fixed limit, and an agent reads one short page for its work |
| The packer for GLB files, more than four weights a point | An exported VRM keeps the mesh byte for byte, and a test holds it so. More weights would change the shader of every body. It is enough to say that a file has them (HU19) |
| Refusing a file for what is in it | It would lock out files that lie in projects today |
| Translation by watching the page | A changed word loses its translation without a sound |
| Blocking the whole editor during a task, a whole build before each start | The Studio works on beside a task, and starts without a build |
| Old scripts kept on the server for 14 days | One server with one version. A tab from before an update offers to load the page again (HU1) |
| Counting of use, lists of file fingerprints | Nobody asked to be counted, and there are no licensed files of somebody else to look for |
| An editor of joints, brushes, sculpting | Refused before: joints and curves in the [motion library](../planning/motion-library.md), correcting single poses in the [next steps](../planning/studio-next.md), and sculpting, painting or rigging by hand in the [sources of a character](../planning/character-sources.md) |
