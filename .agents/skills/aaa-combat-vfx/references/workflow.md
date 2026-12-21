# Combat VFX production · 00–21

Use this for any request that ends in a finished combat effect. It fixes the order of decisions, the files each step leaves behind and what the user sees before each approval. Technique choices stay in the other references.

The order follows one rule: settle the picture where iteration is cheap (a brief, painted keyframes, a generated clip), then write shaders against an approved target.

## Entry and decision rule

Start from an approved model handoff and an approved clip. The clip revision is the commit of the character's clip table (for example `public/assets/qingxiao-frostblade/qingxiao-frostblade-events.json`) or the animation handoff that names it, plus the first 12 characters of the model file's SHA-256 when the model is not under git. Timing, sockets and choreography belong to [combat animation](../../aaa-combat-animation/SKILL.md); change them there, then return to the step that used them.

First decide what the request is.

- **A new effect, or a rebuild of an existing one.** Follow the steps below from 00.
- **A change to an effect already in the game**, such as an earlier fade, a smaller ring, another colour or fewer sparks. Follow [Revising an existing effect](#revising-an-existing-effect): one candidate, one preview, one approval.
- **A plan, a question or research.** Deliver that and stop.

When the user asks to make the effect of a move that already has one in the game, and the request names neither a rebuild nor a change, write no brief yet. Say what exists, where it lives and when it was approved, and ask what should be better: a named change is a revision, a new look is a rebuild. End the turn. In a rebuild the old effect stays in the game until step 21, and the brief says what the rebuild must improve.

Use the [tool decision table](vfx-sources.md) to choose a reference route and a separate real-time technique in the brief. Change it only with the user's agreement.

| Route | Use when | Steps |
| --- | --- | --- |
| R1 · Generated or hand-painted reference | The target must be new, an image route and a video route are available and the user approves each run | 00–21 |
| R2 · Supplied footage | The user provides a recording, or the project already holds footage the user approved for this move | 00–06, 09–21. Run 02 with [reference matching](reference-matching.md). Take size, coverage and timing from the footage. Keep names, characters, patterns and hit frames original |
| R3 · No reference | The user wants no reference, or generation is not approved | 00–06, 09–21. 00 adds a written shot description and a beat table |

When more than one route fits, propose one provisionally in the brief and finalize at 04. Numbers the user already approved for the move stay as constraints on every route. Where two approved numbers disagree, such as a measured standard and a size the user later adjusted in the game, the later decision wins and the brief lists both.

**At every row below and for each effect, run this loop.**

1. Identify character, effect id, clip revision, step, revision and accepted constraints. Read the approved input of this step and the previous best. Work only inside this decision.
2. Make the candidate as the next revision: r1, r2 and so on, counted per step. Inspect the actual output: open the images, play the clip at speed and frame by frame, run the step's script. For a document check the real table for conflicts with the kit.
3. Diagnose the largest remaining defect. Change one cause, repeat the matched capture and recheck protected cues and neighbouring frames. Keep the best version. If the first result is clean, perform a second independent check and note in the message that no change was needed. A script that exits 0 is evidence, never visual acceptance.
4. Send the actual preview in chat in the user's language, per [effect review](effect-review.md): step and revision, the preview named in the row, self-review with the worst remaining defect, limits and checks not performed. Label generated images, generated clips, isolated renders and in-game captures as what they are.
5. Ask one direct question naming the revision and what approval unlocks. **End the turn. Do not build, generate, render, queue or delegate the next step.** A request for edits keeps the step open. Silence, a status question or a general request to continue is not an approval.
6. After approval add a line to `log.md`, then advance one step. When resuming, compare the log with the files and the user's latest decision. The newest file on disk is not the approved one.

## Names and records

- **Folder.** Work in `work/vfx-ref/<character>/<effect>/`. `<character>` is the character's short lower-case name (`qingxiao`, `hiyuki`). Below, `<effect>/` stands for this folder. `<effect>` is the clip id in lower case with hyphens: `Held_Burst` gives `held-burst`, `E` gives `e`. The effect id is `<character>-<effect>`. Put renders and intermediate frames in `_tmp/`.
- **File names.** Keep the names in the matrix so two sessions leave the same set. The revision goes in the first line of a document, in the log and in the message. Before a new revision replaces a file the user approved, keep the approved one as `<name>.r<n>.<ext>`.
- **Log.** `log.md` holds one line per decision: date, step, revision, decision, the user's words in quotes, commit if any. `work/` is not under git and gets pruned. When the log is missing, treat nothing as approved and ask.
- **Effect source.** Write it beside the character's other effects (`projects/<project>/content/vfx/` for Qingxiao, the kit folder under `projects/<project>/content/characters/` for HIYUKI), in a new file that the game does not import until step 21. Use the form the move's current effect has, or the form of the character's newest effects when the move has none, and name it in the brief. Use the `create` and `seek` contract of [frame authoring](frame-authoring.md) only for a character without effects.
- **Commits.** Commit your own source files after each change, alone, per AGENTS.md. A commit is a save point. It never stands for approval, and a rejected candidate is reverted with git.
- **Pending files of another assignment.** When the effect's folder already holds a brief or spec that is waiting for approval, leave it. Tell the user where it now disagrees with the game.

## Module routing

Use the relevant row for the active decision. At 02, 09 and 10 consult [P3](p3-production.md). For 03 and 05–06 use [P4](p4-production.md). At 04 and before any upload, generation or charge use [P6](p6-production.md), including 07–08. Use [P5](p5-production.md) at 11–18. At every preview use [P7 review](p7-production.md), with full diagnostics at 19–21. The [technical index](techniques.md) routes specific defects. Avoid reading unrelated chapters.

## Step matrix

Use the same review loop at every included row, even for documents. A missing preview blocks advancement. For R2 and R3 record why 07–08 are skipped at 04. Before 21 obtain explicit permission to integrate, then show the integrated result for final acceptance. During 11–20 use isolated candidates or an authorized test harness. If the game cannot show an unintegrated candidate, label proxy evidence and report the missing check.

For legacy 13-row logs match artifact and revision first. Old 00–01 retain their meaning. Old 02/03 correspond to 07/08, 04 to 09–10, 05 to 11, 06 to 12–14, 07 to 15, 08 to 17, and 09–12 to 18–21. Preserve accepted work. Do not invent approvals for newly split decisions. Present the earliest uncovered dependency.

| Step | Work and self-check | Files | Required preview before waiting |
| --- | --- | --- | --- |
| 00 · Brief | Fill the [brief template](../assets/brief.template.md): what the player must see first, where, and when it stops being true; the protected cue; key frames from the kit the game runs; palette roles; budget; route; scope. Keep route provisional until 04. Resolve conflicts with the kit first. | `brief.md`, `log.md` | The brief itself, the frame table and the open questions. |
| 01 · Clean take | Run `capture.mjs` for the approved clip, per [generated reference](generated-reference.md): effects off, HUD hidden, audio muted, once from the gameplay camera and once from a fixed design camera. Export the key poses. Take the current effect's draw calls as the baseline if one exists. Check the poses against the kit frames. | `clean.mp4`, `<effect>/camera.json`, `capture.json`, `pose-<frame>.png`, `old.mp4`, `old-<frame>.png`, the same with `design-`, `baseline.md` | Pose stills with their frame numbers, both camera views and the baseline numbers. |
| 02 · Evidence | R2 inspect frames and rights with [reference matching](reference-matching.md). Use [consecutive frames](reconstruction.md#02--locate-changes) around short events. R1/R3 inspect clean motion and brief. Flag unknown depth and hidden accents. | evidence.md | Annotated pose or reference sheet with fps and uncertainties |
| 03 · Identity | Derive one motif, forbidden overlap and signature movement. Compare a neighbouring move for confusion. | identity.md | Direction card showing motif and protected cue |
| 04 · Tool decision | Use [source choices](vfx-sources.md). Lock route, rights, fallback and cost. No submission. | tools.md | Compare viable options and request selection only |
| 05 · Silhouette | Sketch masses over clean poses. Remove shapes hiding the target. | shape.png | Grayscale thumbnail and full silhouette with gaps marked |
| 06 · Color | Assign palette roles and test on light and dark without bloom. | color.png | Swatches and beat-by-beat color strip |
| 07 · Keyframes | Paint the effect over each key pose with the image route, one direction first, with more only on request. Reject frames that change the character, camera or arena. Get approval for the run before generating. | `keys/<frame>-<a..d>.png`, `keys.md` | A sheet per pose with the clean still beside its variants, and the rejected ones with reasons. The user picks a direction. |
| 08 · Reference clip | Join the chosen keyframes with the video route. Review at speed and around each accent. At most three rounds. Get approval for each run. | `ref.mp4`, `ref.md` | The clip, an accent sheet beside the clean poses, and what is still wrong. The user accepts it as the target. |
| 09 · Breakdown | Split the target or approved design into layers. For reconstruction, [choose a model and a test](reconstruction.md#09--choose-a-model) per independent motion. Record birth, peak and end, size in character heights, coverage, palette role, image points, depth constraint and evidence per the [effect spec](effect-spec.md). Estimate visually here. Defer automated measurement until the spec validates. Timing is provisional. R3 uses a pose diagram and omits target measurements. | `layers.md` | The layer table, the annotated hero frame and every value marked inferred. |
| 10 · Timeline | Finalize [spec](effect-spec.md) with clip frames, triggers, spaces, exits and applicable reference map. Kit wins conflicts. Run spec-check.mjs, then measure.mjs --target if applicable. | spec.json, optional target-measure.json | Layer lanes with contact and cancel markers plus validation results |
| 11 · Blockout | Build every layer as an unlit silhouette, written as a function of the frame. View at gameplay distance. Overlay on the target or approved R3 pose at each accent. `seek-check.mjs` exits 0, or the character's own VFX test passes when the effect uses the character's toolbox. | effect source, `block-<frame>.png` | Blockout beside the target at each accent, at gameplay distance, plus one orbit of the hero frame. |
| 12 · Textures | Author masks, noise or analytic equivalents. Check channel meaning, edges, mips and data space. | textures.md | Channel sheet at full and gameplay scale, including analytic masks |
| 13 · Shader | Compose body, rim and erosion on frozen geometry. Verify linear values and depth order without post. | effect source | Isolated masks and combined material over light and dark |
| 14 · Material motion | Add shader motion to the main bodies: flow, erosion, gradients, rims. One readable front per layer. Check over dark and light backgrounds with bloom off. | effect source | Clean and effect takes at matched frames, normal and quarter speed. |
| 15 · Particles and secondary | Add sparks, debris, smoke and residue as pre-authored, closed-form particles. Keep the primary cue dominant. Check count against the budget. | effect source | The same takes with secondary layers on and off. |
| 16 · Environment | Check world contacts, occlusion and slopes. For airborne moves verify no false ground cue. | environment.md | Matched grounded and airborne or obstructed views |
| 17 · Light and post | Add effect light on the scene, then optional bloom, flash or distortion. Respect reduced flashes. Check the face, the target and the protected cue stay readable. | effect source | Matched frames with post on and off, and the reduced-flash version. |
| 18 · Outcomes | Implement hit, miss, cancel before and after contact, hit-stop, repeated casts and target loss as arguments of the same function, plus block when the character's stage has one. Run the [event audit](verification.md). | effect source, `trace.json` | The same swing across outcomes at equal frames, and the audit result. |
| 19 · Compare | Capture the take with `capture.mjs --pass take`, from the same distance and cameras as step 01. Use [revision diagnostics](verification.md) when inputs match. Build the split movie, accent sheet and error table with `measure.mjs` and `compare.mjs`. On R3 there is no target: build the table alone and a strip of `old` (or clean if absent) and `take` stills. Against supplied footage, the character's own measuring standard decides size, coverage and lifetime when it has one. Freeze at the hero frame and orbit. | `take.mp4`, `<effect>/take-measure.json`, `compare.mp4`, `accents.png`, `compare.md`, `orbit-<n>.png` | Split movie and accent sheet or R3 strip, the per-layer table and the orbit stills. Name each layer that misses and by how much. |
| 20 · Performance | Run the [performance experiment](verification.md): effect off, core only, full; cold start, repeats, overlap. Compare with the baseline of 01. Count programs compiled after warm-up. | `perf.md` | Device, resolution, median, p95, worst frame, draw calls and instances against the budget, and the untested conditions. |
| 21 · Integration and handoff | With separate authorization, wire the effect to the live take and clip time, replace the old effect and tie procedural sound cues to the same accents if requested. Run `npx tsc --noEmit` and the character's kit and VFX tests under `tests/`. Say so when no test covers the effect. Commit only your own files. | commit, `handoff.md` | In-game capture beside the approved step 19 result, test results, changed files and unresolved items. Ask for final acceptance. |

## In the Studio

The project Studio's "Hồ sơ" tab (Kỹ năng VFX workspace, `apps/studio/vfx/dossier.ts`, on the local dev or preview server only) shows one dossier folder at a time. It reads this step matrix and the folder's `log.md`, and it reads and writes only under `work/vfx-ref/`. It shows the approval state of each step and never records one: it has no approve control and no route that writes `log.md`. The states are only on this machine, since `work/` is outside git. Per group of steps:

- **00 · Brief.** "Tạo hồ sơ từ hiệu ứng này" makes the folder and `brief.md` from this skill's brief template, for a source of the game or of the frame contract only. It fills in the source id, clip, frame count, marks, anchor and the draw calls measured in the Studio. Check those against the kit like any other value. The brief can be edited and saved in the tab; the replaced file is kept as `brief.r<n>.md`.
- **01 · Clean take.** `capture.mjs` still makes the clean take: "Quay bản sạch" runs it with `--pass clean` as a job of the local server, at the spec's accents and hero frame. The character and move come from the folder name, a key of `capture.json` or its start (`ab/e` is `abc` and `E`). A character with no block in `capture.json` (every character today, Qingxiao included) has the button off with the reason; Xiao's measuring standard is in `work/xiao-kit`. The tab's stills `pose-<frame>.png` (layers off) are of the source on the Studio's stage, from the Studio's camera: label them as Studio stills, not gameplay captures. "Đo lệnh vẽ" gives the draw calls the source adds at the hero frame, for `baseline.md`.
- **02–08 · Evidence to reference clip.** Documents and pictures: the tab lists which of each step's files exist. Previews still go to the chat.
- **09–10 · Breakdown and timeline.** The spec editor runs `spec-core.mjs` (the checks of `spec-check.mjs`) on every edit and prints each sentence beside its field, word for word as the command line does. The lanes, one per layer from `birth` to `end` with its `peak`, under the beats, the markers, the accents and the hero frame, are the step 10 preview's layer lanes; the kit's contact and cancel frames are not in the spec, so put them in the preview from the kit. "Đo" runs `measure.mjs --target` on the reference clip named by `reference.file` in the folder against `clean.mp4` and shows the table; it is off on R3.
- **11–18 · Blockout to outcomes.** "Chụp ảnh tĩnh" writes `pose-<frame>.png` and `take-<frame>.png` (layers off and on) at every accent and the hero frame, and `orbit-<n>.png`, four views round the hero frame. "Xem xám", Bloom and "Giảm chớp" are the grey, bloom-off and reduced-flash views of steps 13, 14 and 17; grey is for viewing only, the stills keep their colour. "Kiểm sự kiện" runs the event audit on the folder's `trace.json`.
- **19–20 · Compare and performance.** The budget line sets `spec.budget.drawCalls` against the measured draw calls. "Quay bản có hiệu ứng" runs `capture.mjs --pass take`; "So sánh" runs `measure.mjs` on the take, then `compare.mjs` (on R3 the table and a strip of `old`, else the clean poses, over `take`). The results show in place: the table, the accent sheet and strip as pictures, the movies muted. Step 20's "Đo hiệu năng" runs the [performance experiment](verification.md) part the Studio can on the open source and writes `perf.md`. The jobs build their command lines from the saved `<effect>/spec.json`; capture and measure take the measuring lock and answer at once when it is held.
- **21 · Integration.** Outside the tab: it changes no game file.

## Revising an existing effect

A request that names an effect in the game and a change to it is a revision. It does not use a route, a brief or the step matrix. Its size is one candidate, one preview and one approval.

1. Find the layer in the effect's source and the frames it lives in. Say what changes and what stays. When the request can be read two ways, such as shifting a fade or shortening it, change the fewest values that keep the composition whole, say so and keep the alternative ready. Prefer the one constant several layers already scale from over editing some of them.
2. The request authorizes editing that effect's source, including code the game ships. It does not authorize new layers, other effects or gameplay values. A comment the change makes false may be corrected in the same commit.
3. Capture, change, test, capture again and commit the change alone, with the commands below. Use the same `--frames` across the changed window for both captures. When the layer shows on a miss, repeat both captures with `--distance` at twice the move's `range` in the kit and the names `before-miss` and `after-miss`.
4. Inspect, repair and repeat the same check before showing the best revision. Send `strip.png`, the exact change as a diff or as old and new values, numbers labelled as computed or measured, and the checks not performed. Ask once and end the turn.
5. After approval add the line to `log.md` in the effect's folder; create the file when it is missing. After a rejection change the same values again as the next revision, or revert.

```powershell
$d = ".agents/skills/aaa-combat-vfx/scripts"
bash tools/test/locked.sh node "$d/capture.mjs" --character <name> --move <move> --out work/vfx-ref/<name>/<move> --pass take --take-name before --frames 23,27,31,35
npx tsc --noEmit
bash tools/test/locked.sh node tests/<character test>.mjs
bash tools/test/locked.sh node "$d/capture.mjs" --character <name> --move <move> --out work/vfx-ref/<name>/<move> --pass take --take-name after --frames 23,27,31,35
node "$d/compare.mjs" --strip before,after --dir work/vfx-ref/<name>/<move> --frames 23,27,31,35
```

The character's tests are the files in `tests/` that start with its name. Where the effect's source file opts out of type checking, say that `tsc` does not cover the change.

The checks of [effect review](effect-review.md) apply to the changed layer and frames only. A revision needs no clean take. It needs the 30 and 120 FPS run only when it moves a start, a contact or a spawn. When the change takes the effect outside a number the user approved earlier, such as the character's measured standard, make the change, show both numbers in the preview and ask whether the standard should follow. Do not edit the standard yourself. The table says what else a change brings back.

| Change | Also redo |
| --- | --- |
| Timing or fade of an existing layer | Nothing more. Check that the order in which layers end still protects the main cue |
| Size, coverage or count grows | The step 20 numbers for that effect against its budget |
| Colour, brightness, flash or post | Dark and light backgrounds and the reduced-flash version, as in step 17 |
| A new layer, a new shader or a new outcome | This is not a revision. Enter the matrix at the step that builds it, then continue through 19 and 20, then obtain separate integration consent |
| Contact frame, cancel window, damage or range | Not an effect change. It belongs to the kit and to combat animation |

An effect made before this workflow has no `<effect>/spec.json`, clean take or log. Revise it directly and do not backfill them for a revision. The scripts that need a spec or the `create` contract do not apply; list them under checks not performed. Write the brief, clean take and spec only when the user asks for a rebuild.

## Rules that hold at every step

- **Apply the [upload and spending gate](vfx-sources.md) per operation.** This covers each image or video run, paid per call or drawn from a subscription quota. Before asking, state the route, the number of outputs and the expected cost or quota. A chosen route is not an approval to spend. Use a read-only capability or price check only when known to be free and within scope.
- **Footage stays out of the game.** Keyframes and clips live under `work/vfx-ref/`. The default shipped effect uses geometry, shaders and generated noise. Respect procedural-only constraints. Original licensed authored assets need explicit scope approval. Check the asset requests of the standalone effect.
- **Gameplay stays with the kit.** The kit is what the Studio runs: the character's kit in the project's content (`projects/<project>/content/practice/team.ts` for the fighters, the kit folder under `projects/<project>/content/characters/` for HIYUKI's moves) and its clip table. Copies under `work/` are background; where they disagree, the shipped values win and the brief lists the difference. Contact frames, cancel points and power come from the kit. When the clip disagrees, fix the frame table or regenerate. Never move a hit to suit a picture.
- **One view gives no depth.** Give each layer one constraint from [reference matching](reference-matching.md): weapon socket, ground, target frame, host path or a fixed distance.
- **Size.** Do not shrink an approved effect to recover frame time. Report the measurement and let the user decide.
- **Match means composition, shape and timing.** Report the measured errors and show the frames. Never report a single fidelity percentage.
- **Integration is separate.** Approval of step 19 or 20 does not authorize replacing an effect in the game.
