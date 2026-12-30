# Character sources: Tripo, Meshy and the agent-built route

**Plan · rounds 0 to 4 done on 2026-12-23, in a pull request the user merges. Round 5 (Meshy) waits for the user, because it costs credits.** Xưởng nhân vật (character workshop) made its meshes with Tripo only. This plan adds two more sources and one shared ending:

- **Agent-built:** Claude Code or Codex, with an image tool, does every step from the source picture to the final 3D model.
- **Meshy:** a second mesh service, tried after the agent-built route.
- **Shared ending:** LODs, a compressed GLB for Three.js and a budget check, for every source.

The user removed hand sculpting in Blender from the options (2026-12-22). Blender stays as the engine the agent runs in the background with `bpy` scripts. The user reviews and approves; no step needs the user to model, paint or rig.

The seven steps of the workshop stay as they are. See the [workshop plan](charakuru.md) and the [Studio guide](../studio/guide.md).

## What is true today

| Fact | Where |
|---|---|
| The intake takes local FBX files for head, body, split parts and textured groups, not only Tripo downloads | `pipelines/avatar/tripo-receive.mjs`, `pipelines/avatar/tripo-project.mjs` |
| The rig step reads only the joints of an FBX, and accepts one from another source (`--fbx`, `--orientation 0,0,0`) | `pipelines/avatar/rig.mjs` |
| The kit ships a rigged female base: body, head with eyes, lashes, brows and mouth parts, 55 bones, 38,833 triangles, 1.74 m tall without hair | `packages/avatar/assets/donor/weighted-body.blend`, rights in the [kit record](../../LICENSES/charakuru.md) |
| Scripts exist for landmark fitting, hair locks, garment shells, contact checks, comparison sheets and LOD trials | [`aaa-character-3d`](../../.agents/skills/aaa-character-3d/SKILL.md) |
| Codex draws with its built-in image tool. The default for Claude Code is Tripo Studio's image page, which uses Tripo credits | [`character-images`](../../.agents/skills/character-images/SKILL.md) |
| Ảnh offers three sources: Tripo, the agent builds, the user's own FBX files (round 3). The requests after it follow that choice | `apps/studio/avatar/steps/mesh-source.ts`, `apps/api/avatar/requests/kinds/` |
| An agent builds a whole character from its pictures with one recipe file (rounds 1 and 2) | [`agent-built-character`](../../.agents/skills/agent-built-character/SKILL.md), `pipelines/avatar/scripted/` |
| A finished character gets three levels, packed GLB files and a check table from one command, and the Studio's LOD tab lists them (round 4) | `pipelines/avatar/lod.mjs`, [assets](../production/assets.md#levels-of-a-finished-character) |

**A character was made this way before.** Tuyết Ly was built in Blender from a concept, without Tripo or the kit: a VRM 1.0 with MToon, 23 spring chains, expressions and 109,121 triangles. She was removed on 2026-12-21 at the user's word. Her build log and scripts are in the archive on the Windows machine, so this plan has not read them: how long she took, how many corrections she needed and why she was removed are unknown.

## Round 0: the scripted test model

A script built a head (kit head plus 22 hair locks) and a body (kit body plus a shirt shell and a skirt), and the workshop's own commands processed them in a temporary folder on the Mac with Blender 5.3.1 (2026-12-22 and 23). No Tripo, no credit, nothing written to the repo.

| Stage | Result |
|---|---|
| Receive head and body | Passed: 21,157 and 33,809 triangles |
| Split into parts | Passed after removing 2 loose edges of the kit head: 50 parts, 2 of them fragments. The Tripo skill records 551 parts with 499 fragments for one character |
| Classify, export texture groups | Passed, no warnings |
| UV and a 4096 px texture per group from a script | Passed: all four groups matched the original geometry |
| Assemble | Passed, no warnings, once the VRM Add-on was installed |
| Tỉ lệ | Broken in round 0: the model was drawn 100 times too small and could not be seen (head 0.3 cm). With the fix below it stands at 1.75 m |
| Joints from the kit skeleton | 17 of 17 required bones, 55 in all. The command itself needed a workaround in round 0: same fault |
| Weights | Passed, no warnings, every finger weighted |
| Springs | Passed: 22 hair chains and 10 skirt chains, 19 colliders, every chain moves |
| Expressions and gaze | Passed: 26 shapes, 31 VRM expressions, eyes turn 12° out and 8° in. No limit of the tools was loosened |
| VRM | 55,484 triangles, 177 joints in the largest skin, 11.4 MB. Before the expressions it was 3.2 MB, so the shapes are most of the file |
| Biểu cảm and Chạy thử in the Studio | Passed in a headless, muted browser on a temporary data folder: expressions show, the walk and the idle play, no page errors |

**A fault in the workshop, for every source, fixed on 2026-12-23** (commit `77edc217`). The kit came with its own copy of three.js's FBX loader, which adds an option to skip textures and passes on the file's unit settings. The Studio uses the copy from npm (three 0.180), which has neither. `packages/avatar/models.mjs` and `apps/studio/avatar/steps/proportion.ts` relied on both. The assemble step writes every file with a unit of 100, for Tripo characters too, so Tỉ lệ showed them 100 times too small, and `rig.mjs bones` stopped with `window is not defined` on a file with embedded textures. Round 0 got past it with a temporary patch outside the repo. The fix reads both from the file. Joints and weights of the test model then ran with no patch. The tests had missed it because their sample model did not come from the assemble step; two now use such a file.

Round 0 proves the file path, not the look. The face is the kit's own, the hair is a plain row of locks, the colours are flat, the shirt cuts into the skirt at the waist, and nothing was fitted to a picture. The commands were run by hand, not through the workshop's requests. Likeness was the open risk of this route. Rounds 1 and 2 answered it for two characters.

## What builders report on X

Read on 2026-12-22: the posts and threads themselves, plus frames of the videos for the rows marked †. Every result is the author's own claim. No model file was opened, so topology, weights and expressions are unknown unless stated. GPT-6.3 Astra came out on 2026-12-11, so its evidence is under two weeks old.

| Report | What happened | What it means here |
|---|---|---|
| Hajime Tsui, 2026-12-11, [VRM from one artwork](https://x.com/hajimetwi3/status/2131531270819844483) † | Codex with Astra 6.3, OpenAI's SVG & 3D Design plugin and Blender. The author says no Tripo or TRELLIS. An anime girl with layered clothes, bows and twin tails that holds up from the front, the back and above | The closest match to this route, and the best result found |
| Hajime Tsui, 2026-12-13 and 14, two avatars in C++ | Astra 6.3 writing C++, no Blender. On the [first](https://x.com/hajimetwi3/status/2132131703481360391), a loose request to polish the face for over two hours [made parts of it worse](https://x.com/hajimetwi3/status/2132230693589757973). On the [second](https://x.com/hajimetwi3/status/2132300395330580546) †, the front face took 4 prompts, and [6 prompts took 4–5 hours](https://x.com/hajimetwi3/status/2132329432807592019) | Short passes on a named fault. Always keep the best version |
| Hajime Tsui, 2026-12-13, [repair notes](https://x.com/hajimetwi3/status/2132072769601094064) | The front looks right while the cheeks look hollow at an angle or from above. A general review did not fix it. A picture drawn from that exact angle did | Check from above, and draw the missing angle |
| アリス, 2026-12-13, [head from one illustration](https://x.com/AIiswonder/status/2132037140984860883) † | Astra 6.3 through Codex and Blender 5.3.1. The first head was too dense to animate. Edge loops around the eyes and mouth took it from 24,428 to 5,210 vertices, with 11 separate eye, brow, cheek and mouth meshes. A person directed the shape and density. Head only, no rig | Face loops come first. The kit head already has them |
| posi_posi8, 2026-09-05, [build log](https://x.com/posi_posi8/status/2096190894403952869) | An earlier Astra, from one angled picture. Fitting that view alone gave a thin head and legs that were wrong from the side. A 45% overlay of the picture showed where the cheeks were off | Overlay every view. One view never decides |
| Soya, 2026-11-22, [anime rider](https://x.com/soya_da_yoot/status/2124325913147908383) | Astra 6.2, three subagents on one measuring system. Outline overlap of the finished figure: 90.8% front, 93.0% left, 89.8% right. A seam in the hair showed only from the top | A realistic pass mark, and a top camera |
| Superior, 2026-12-12, [texture recipe](https://x.com/andreysuperior/status/2131893138352423210) | Ten clay renders, each painted by the image tool, projected back, blended by how directly the surface faces the camera, baked to one 4096 px texture | The same method as this plan, with cameras from above and below added |
| Kokushin, 2026-10-26, [the kit with Claude Code](https://x.com/kokushing/status/2114643697975648673) | Claude Code did nearly every step and Codex CLI only drew. 500 Tripo credits. The post is marked as promotion | The two agents can share the work, and the Tripo route has a known cost |

**Opus 5.6 has weaker evidence for this job.** The widely shared [Astra 6.3 against Opus 5.6 test](https://x.com/meent0/status/2132477523631948176) † shows Opus far ahead, but its reference turns through 360° like a 3D model, and the step labels match a [prompt that fits clay onto an existing GLB](https://x.com/semichenkko/status/2127108014154920206). That is copying a model, not building one from a picture. From a single picture, the clearest Opus 5.6 case found is a [cave creature](https://x.com/andreysuperior/status/2128619717061677384) † made in 30 minutes; the author scored a run of that prompt 5.5 out of 10. No post was found of Opus 5.6 building an anime face from pictures alone.

**The other side.** [Fini Yang](https://x.com/FiniYang/status/2097527014375002196) (September), [Semichenko](https://x.com/semichenkko/status/2125607927939551327) (November) and [Lumen](https://x.com/lumenxbt/status/2130103290490765788) (8 December) all say to take characters from a mesh service and leave only hard objects to code. All three wrote before Astra 6.3.

**What the plugin adds.** The [SVG & 3D Design plugin](https://chatgpt.com/plugins/Plugin_13c5903473e081919917a1070fad1dd1) is a short written guide, not a modelling tool. For 3D it says to prefer Blender, start from the outline and proportions, compare at the same framing, check a second angle, keep the last good render, and reopen the export. It adds no server or background service, and has no steps for faces, hair, bones or VRM. So the good result above comes mostly from the model and the author's corrections. The Codex head in the pilot uses the plugin; the rules of this plan still decide.

**Looked at and not used:**

- Fitting clay to an existing model: it needs the model first, and remeshing destroys the face loops.
- C++ instead of Blender: good results, but it would bypass the workshop's scripts. Keep it as a fallback for hair and face surfaces.
- [Anyone3D](https://github.com/CharlieDreemur/Anyone3D) (MIT): realistic heads, and it recommends a Tripo mesh. Its test for flipped triangles across expression combinations is worth copying.
- [blender-skills](https://github.com/EL4CTEO/blender-skills) (MIT, 28 skills): only the hair, clothing, face and toon skills were skimmed. The workshop has its own versions; the clothing check during motion is a useful idea.

## Choosing a source

| Situation | Source |
|---|---|
| A new anime character, needed soon | Tripo |
| Clean parts, a fixed face topology, no mesh credits, or many characters in one style | Agent-built. About 1 to 2 hours of agent time per character; good at play distance, not yet for close-ups |
| Tripo keeps getting one part wrong (hair, a garment, an accessory) | Agent-built for that part first; Meshy if the shape is too organic for a script |
| Hard props and weapons | Agent-built |
| A private character | None by default. Every source sends pictures to an outside service: ask the user first |

Limits of the agent-built route: the kit has one adult female base, so other body types need a second base. Heavy folds, fur and very ornate clothing are the hardest shapes to script.

## Agent-built route, step by step

Codex draws the pictures. In the pilot, Codex (Astra 6.3) and Claude Code (Opus 5.6) each built the same head; Claude's was chosen, built the rest, and Codex reviewed it. The agent runs Blender in the background, works in the character's folder and reports through the workshop's requests, one request at a time. This table is the design; how it is done today is in the skill.

| Workshop step | What the agent does | Output |
|---|---|---|
| 1 Nguồn | Reads the source picture and the features to keep | Feature list |
| 2 Ảnh | Draws the usual 8 images and 3 full-body views. Adds a large close-up of the face, the head at 30°, 45° and 60°, and the head from 35° above. One of the angled views is kept aside for checking only. When pictures disagree, the source picture wins | Images on one scale |
| 3 Kiểm mesh, numbers | Measures the pictures before any modelling: crown to sole is one unit; belt, knees, eyes, nose, mouth and chin are fractions of it | Table of landmarks, shared by every part |
| 3 Kiểm mesh, shape | Head first, body only after the head passes. Fits the kit base to the pictures: limb lengths, then the face by landmarks, keeping the face topology. Builds hair from guide curves with the locks joined at the root, clothes from body shells and lofted panels, accessories as hard parts. Removes skin hidden under clothes | Head FBX, body FBX, and a recipe file with every measurement |
| 3 Kiểm mesh, self-check | Renders the same views as the pictures, plus 45° to each side from 35° above and straight down. Compares outline, landmarks and a half-transparent overlay, in clay and in colour. Fixes the worst view, repeats | Comparison sheet: picture, best version, new version |
| 3 Kiểm mesh, review | The other agent gets only the pictures and the renders, not the builder's opinion. It names at most five faults, each with the angle, the place and a number | Fault list |
| 3 → 4 materials | Names the parts itself, so nothing has to be guessed. Unwraps UVs in Blender. Renders ten views in clay, has the image tool paint them, projects the paint back weighted by how directly each surface faces the camera, and bakes one 4096 px texture per group | Assembled model with MToon |
| 4 Tỉ lệ | Nothing: the user sizes and places the head and body | Approved proportions |
| 5 Rig | Exports the fitted base skeleton as the joint source. The file must also hold the character's own dressed meshes, without the hair: the command lines the joints up by the outer size, and a bare skeleton put them 2 cm off and left two fingers without weights. The existing commands then do weights, hair bones and springs | Review VRM |
| 6 Biểu cảm | Runs the existing expression step | 26 expressions |
| 7 Chạy thử | Runs the automatic checks; the user plays the motions and presses Hoàn tất | Final VRM |
| Ending | Makes the LODs, the GLB and the budget table | Files for Three.js |

**Rules the trial and the code set:**

- No loose edges or vertices, no skeleton and no shape keys in the mesh files. Orientation `[0,0,0]`.
- Head, upper body and lower body each need at least one part. Cut the body at a covered seam so skin goes to the right group.
- One square base colour image per group. Below 1024 px is refused; other than 4096 px gives a warning.
- The textured file must keep the vertices and faces of the untextured one.
- The eye surface, iris, pupil, lashes and brows are separate parts of the head, each with its own colour. The kit head has the eye surface joined to the skin: the blink then stops on its accuracy check, and the gaze has nothing to turn. Leave about 5 mm between the iris and the eye white, or the iris sinks in when the eyes turn.
- The mouth needs a real slit with a cavity behind it. The kit head has one.

**Correction rules.**

- One pass fixes one named fault. Never ask for "better quality" in general.
- Keep the best version of the face, the hair and the body. A pass that makes another view worse is dropped. The comparison script `.agents/skills/aaa-character-3d/scripts/review_pack.py` already compares picture, best and new, and warns when the outline gets worse.
- If one angle stays wrong, draw that angle from the source picture and fit to it.
- The face must look right with textures and hair hidden. No picture pasted on the front to hide the shape.
- Stop and report after three corrections of the same fault without improvement. The comparison sheet always shows the worst angle.

## Meshy route

1. Reuse the 8 images. Build the head and the body, export FBX (credit, ask first).
2. The user checks the meshes in Kiểm mesh.
3. The agent splits the parts in Blender. Hair, clothes and skin that came out fused have to be cut or rebuilt with the agent-built tools.
4. UV and textures as in the agent-built route, or with Meshy's retexture (credit, ask first).
5. From Tỉ lệ on, the same as every source.

**Terms** ([terms of use](https://www.meshy.ai/terms-of-use), last updated 2026-12-04, read on 2026-12-23): Meshy may use the pictures and the models of every customer below Enterprise to train and improve its service; the only way out it names is an email to its support. On the free plan Meshy owns the output and gives it under CC BY 4.0 with credit to Meshy; on a paid plan the customer owns it. So: no private character, and no free plan for anything that goes into the game.

**The test, ready to run (round 5).** It costs credits, so it waits for the user.

| | |
|---|---|
| Character | One of the two invented for the pilot, so nothing private leaves the machine and the result can be compared with the agent-built one |
| Input | Two runs, head and body, each with the four pictures front, left, back, right (Meshy takes 1 to 4) |
| Settings | `meshy-7.5`, no texture, `pose_mode: t-pose` for the body, remesh on with `quad` and 30,000 faces, FBX ([reference](https://docs.meshy.ai/en/api/v2/multi-image-to-3d)) |
| Cost | 20 credits per mesh, so 40 for one try; the smaller `meshy-6-lite` costs 5 per mesh ([prices](https://docs.meshy.ai/en/api/pricing)). The API and paid ownership need the Pro plan: 1,000 credits, 527,000 VND a month without a discount ([plans](https://www.meshy.ai/pricing)) |
| How | In Meshy's own web page, by the user or with their go-ahead. Then the two FBX files go in through the source "FBX file" of round 3. No API code before this passes |
| Passes when | The outline is at least 0.90 from the four sides, measured with the same scripts; face, hair and clothes can be separated without rebuilding them; the character reaches Chạy thử |
| Then | Only if it passes: a call from the workshop, with the credits shown before each run, like Tripo |

## Shared ending: LOD, GLB, budget

| Level | Triangles | Notes |
|---|---|---|
| LOD0, close-ups | 60,000–100,000 | The finished VRM. HIYUKI has 82,766 |
| LOD1, play distance | 25,000–45,000 | Same skeleton and expression names |
| LOD2, far | 10,000–20,000 | Fewer spring chains, only blink and mouth shapes |

Built on 2026-12-23 as `pipelines/avatar/lod.mjs`; how to run it and what it writes is in [assets](../production/assets.md#levels-of-a-finished-character).

- **Face:** no lighter head has to be made by hand. The reduction only picks among the model's own vertices and is stricter where shapes move them, so every expression that is kept stays exact. This works for every source.
- **First result:** the round 0 character went from 55,484 to 34,960 and 14,970 triangles in 4 seconds, 4.2, 1.6 and 0.7 MB, with 99.3% of the outline kept in the worst view.
- **With painted textures** (the second character of round 2): 80,166, 34,956 and 14,983 triangles, 13.2, 4.7 and 1.9 MB, 99.6% and 98.5% of the outline kept, in 5 seconds.
- **Not shown yet:** how the lighter levels look while the character moves.

## Rounds

| Round | Work | Done when |
|---|---|---|
| 0 · Unblock | Installed on the Mac on 2026-12-22: [VRM Add-on 4.10.6](https://github.com/saturday06/VRM-Addon-for-Blender/releases/tag/v4.10.6) in Blender 5.3.1, and Pillow and NumPy in `~/.venvs/aaa-studio` for the comparison script. OpenAI's SVG & 3D Design plugin 0.1.2 in Codex, same day. **Passed on 2026-12-23**, with a temporary patch for the loader fault | The scripted test model opens in Chạy thử as a VRM with springs and expressions |
| 0b · Loader fault | Read the unit settings and skip textures again in the two places that need it, with a test that uses a file from the assemble step. **Done on 2026-12-23**, waiting for its pull request | The assembled model has its real size in Tỉ lệ, and `rig.mjs bones` runs with no patch |
| 1a · Head | One character that is not private, in a temporary folder. Codex and Claude Code each build the head, with its hair and a first colour pass, from the same pictures. Limit for each: 6 passes or 5 hours of agent time. No change to the Studio | The user picks a head without being told who made it, from the front, the side, 45°, 45° from above, and the back. Eyes, nose, mouth and chin within 1% of head height from the front. If neither head is good enough, stop here. **Done on 2026-12-23**, see [Round 1a](#round-1a-the-head) |
| 1b · Body | The chosen agent builds the body and clothes, then the final textures, bones, expressions and VRM | Outline overlap of 90% or more from front, both sides and back; the kept-aside view holds; the VRM plays in Chạy thử. The report counts passes, hours, image runs and faults left. **Done on 2026-12-23**, see [Round 1b](#round-1b-the-whole-character) |
| Decision | The user compares the pilot with the source picture, and with a Tripo version if they agree to spend the credits | Continue, continue for parts and props only, or stop. **Continue**, without a Tripo version |
| 2 · Skill | Turn the pilot into a skill in `.agents/skills` and scripts in `pipelines/avatar`, with the recipe format | A second character passes with a new recipe and no script edits. **Done on 2026-12-23**, with one reservation, see [Round 2](#round-2-the-skill-and-a-second-character) |
| 3 · Source choice | A source choice in Ảnh (Tripo, agent-built, FBX file), an upload for FBX files, and requests that do not assume Tripo. **Done on 2026-12-23** | Each source reaches Tỉ lệ in the workshop tests; the Tripo path behaves as before |
| 4 · Shared ending | LOD, GLB and check table for a finished character; LOD levels shown in Nhân vật. **Done on 2026-12-23** | The table passes, and the LOD tab lists three levels |
| 5 · Meshy | One test character through the FBX source, then the API if it passes. **Prepared on 2026-12-23**, waits for the user because it costs credits | The user approves the mesh and the cost |
| 6 · Face details | Each feature of the face measured by itself, from several angles, and the faults this showed on the example corrected in the scripts. **Done on 2026-12-27**, see [Round 6](#round-6-the-face-feature-by-feature) | No fault named by `look` on the example, 26 expressions and the gaze still right |

### Round 1a, the head

A new character, invented for the test, drawn by Codex's image tool: nine head views and four body views. Both agents got the same pictures, the same base, the same measuring scripts and the same brief. The user had handed over the approval, so two fresh judges, one Claude and one Codex, compared unnamed sheets in opposite order.

| | Claude Code (Opus 5.6) | Codex (Astra 6.3) |
|---|---|---|
| Time, passes | 31 min, 6 logged passes with 12 rounds of rendering | 18 min, 6 passes, one dropped |
| Outline: front, left, right, back | 0.948, 0.942, 0.965, 0.937 | 0.973, 0.927, 0.962, 0.964 |
| Outline of the view kept aside (45° right) | 0.926 | 0.931 |
| Outline from above | 0.838 | 0.864 |
| Face landmarks more than 1% off | none | none |
| Triangles, head and hair | 52,840 | 56,744 |
| Claude judge, of 80 | **58** | 45 |
| Codex judge, of 80 | **65** | 58.5 |

- **Chosen: the Claude head.** Both judges called it clearly better and good enough to go on with. The Codex judge did so against its own side.
- **The outline numbers pointed the other way.** Codex was ahead in six of the nine views, yet its hair read as one smooth cap with the braid too short. Outline overlap finds a wrong shape; it does not rank two good ones. A judge who looks at the sheets has to decide.
- **This does not settle which agent is better.** It is one character and one run each. The reports on X pointed to Codex.
- **Faults both judges saw on the chosen head:** the fringe is a narrow block when seen from above, the lower edge of the bob is ragged, the side locks end in needles. They go back to the builder before the bones.

### Round 1b, the whole character

The Claude side first corrected what the judges had named on the head (4 passes, 16 minutes), then a second Claude agent built the dressed body: jacket, trousers, collar, cuffs, belt with buckle, pouch, boots and hands (6 passes, 31 minutes). Every number of both is in one recipe. No image was drawn beyond the pictures of round 1a, and no paid service was called.

| | Head and hair | Dressed body |
|---|---|---|
| Outline: front, left, right, back | 0.942, 0.948, 0.965, 0.943 | 0.970, 0.941, 0.949, 0.969 |
| Kept-aside view (45° right) | 0.921 | none was drawn |
| Triangles | 54,786 | 31,180 |
| Garments cutting through each other | | none |

- **Through the workshop:** export, parts, textures, bones, weights, 14 swaying hair chains, 26 expressions and the review VRM took 96 seconds of commands. The VRM opened in Biểu cảm and Chạy thử in a headless, muted Studio: 54 bones, 36 expressions, walk and idle, 60 frames a second, no page error.
- **Review:** Codex saw only the pictures and the renders. Of 10: outfit 9, figure 9, hair 8, face 7, bending 6, expressions 5. It would show this version to the user, and would not use it for close-ups.
- **Corrected after the review,** in the scripts, so every character gets it: teeth and tongue in the mouth, brows that no longer cross the lids when she is angry, smoother shoulders with the arms up and a rounder hip in a deep bend.
- **Left:** some volume is lost in a deep hip bend, the hands are stiff, the lashes are a little thick, the braid reads less clearly than drawn, and the fringe ends are cut too evenly. Close-up cutscenes need another pass.

**Decision: continue** (2026-12-23, taken by the agent, as the user had handed over the approvals). The pilot passes every mark of round 1b. No Tripo version was made for comparison, because it costs credits.

### Round 2, the skill and a second character

The skill is [`agent-built-character`](../../.agents/skills/agent-built-character/SKILL.md): one recipe file per character, one command for every step, the same scripts for all. The second character was chosen to be different: combed-back lilac hair with a high ponytail, a turtleneck, an open waistcoat, a skirt over tights, ankle boots. Two fresh agents, one for the head and one for the body, had only the skill and the pictures.

| | Head and hair | Dressed body |
|---|---|---|
| Outline: front, left, right, back | 0.934, 0.909, 0.934, 0.902 | 0.971, 0.942, 0.924, 0.971 |
| Kept-aside view | 0.94 (45° right) | none was drawn |
| Triangles | 46,161 | 34,006 |
| Passes | 11, then rebuilt with the shorter hair entries | 20 in 30 minutes |
| Script edits needed | yes, for the hair | none |

- **The reservation.** The first agent got the head right without touching a script, but only by writing its own generator for 1,397 hair points. That is a fault of the scripts, so two entries were added: hair combed back to a tie, and a tied tail. With them the same head is a few lines of recipe, and the final character builds from its recipe alone. Expect the same with the next new kind of hair or garment: the first one costs a script entry.
- **Through the workshop's own requests** (models, materials, rig, expressions) in about 70 seconds of commands, then Chạy thử and Hoàn tất in a headless, muted Studio: 54 bones, 20 swaying chains, 36 expressions, no page error, no credit.
- **The skirt.** At first the legs went straight through it. The rig step now gives each leg a flat wall that the front and back chains lie on: no leg shows during the walk, with a knee up, or sitting. The stances sheet runs the springs, so this is seen before the user sees it.
- **Review:** Codex saw only pictures. Of 10: outfit 8, figure 8, face 7, hair 7, expressions 7, bending 4. It would show this version to the user, and would not use it for close-ups. The 4 was for the skirt. After its correction a second look at the stances and the walk gave bending 8 and cloth 6.
- **Added to the scripts from the agents' lists:** a garment keeps its distance from the one above it, painted areas can be polygons, a WARNING names every place where garments cut, and the build prints how far each joint lies from the drawn limb.
- **Left:** when she sits, the skirt is a stiff flat panel instead of soft folds, fingers are straight and close together, a thin lock crosses the cheek, the ends of the ponytail are heavy points, the chin is a little too sharp, armholes are squarer than drawn, and expressions move the mouth more than the cheeks.

### Round 6, the face feature by feature

The outline of a head says nothing about shapes of one to five millimetres. The way of looking comes from [a study of one anime head](https://note.com/charm_lab/n/n81d6928105bb); the checklist is [its own page of the character skill](../../.agents/skills/aaa-character-3d/references/face-details.md). `run.mjs look F head` now measures the features, draws close-ups at seven angles and prints how far the edge of the face alone is off in every view.

| On the example head | Before | After |
|---|---|---|
| Eye white in front of the iris, from the side | 2.5 mm | none |
| Hole beside the eye white, worst angle | 6.75 mm² | none |
| Inner end of the upper lash, from the side | a lump 9.2 mm high | 1.6 mm |
| Strength of the mouth line, middle against ends | 0.96 | 0.38 |
| Shade above the fold of the lid | lost in the shade of the fringe | a third left 1.5 mm above the fold |
| Dark lines of the fringe, at the border and at the tip | 1.1 and 0.7 mm | 0.9 mm and none |
| Skin triangles that share their place in the texture map with another part of the skin, the mirrored side not counted | 2,358 of 14,668 | none |

- **The last row was the surprise.** A hard dark patch beside the eyes looked like shade from the fringe. It was the shade of the neck: the kit's lowest row of neck faces had no place of its own in the texture map and drew itself across the whole of it. Every character built before this round can carry that patch, also in its finished textures, until it is built again.
- **Always on:** the eye white that goes on behind the lids, and the place of its own for the neck. An old recipe can keep a small hole beside the eye white; `look` then names the key that closes it. Everything else is a key of the recipe, so an old recipe keeps its look otherwise.
- **Left:** the fringe of the example covers a quarter of one brow and almost half of the other. Showing brows through the hair needs a test of its own, because the brows move with the expressions and the hair sways. The numbers of the example are no target for another character.

## Decisions for the user

1. **Merge.** Everything is in one pull request from `feat/agent-built-characters`. It holds the loader fix (round 0b) too, so `fix/avatar-fbx-units` needs no request of its own.
2. **Meshy (round 5):** the Pro plan and 40 credits for one try, on one of the two invented characters.
3. **Where the agent stops.** Built this way, to be confirmed: only at Kiểm mesh, Tỉ lệ and Chạy thử, with a self-check in between. The `aaa-character-3d` skill asks for approval at every one of its 13 steps, so this route is an exception.
4. **Blender by script in free edits:** the `avatar-free-edit` rules ask for Computer Use. The agent-built route runs scripts in the background, so later edits of these characters should be allowed to do the same.
5. **Close-ups:** hands, face finish and hair ends need another round before a cutscene. Worth it only if these characters go into one.

## Parts from guides

For a local study, run `node pipelines/avatar/part.mjs <guide.json> <new-folder>`. Choose an unused folder outside tracked source. A version 1 guide gives a kind (`hair`, `cloth` or `accessory`), anchor-local points in metres, width, thickness, segment count and seed. Optional capsule obstacles describe the available space. The schema and bounds are in `packages/avatar/guide-surface.mjs`. A change of segment count or side count changes vertex order. Repeating the same guide is deterministic.

**Rig → Build a part from a guide** uses that same surface, inspection and GLB writer in a module worker with `?partStudy=1`. A guide can add `knots` (strictly increasing normalized joint locations from 0 to 1, at least 0.005 apart) and spring `dynamics` (stiffness, gravity and drag). Each section blends its adjacent joints. Accessories use one rigid joint. Body capsules approximate the chosen pose. They cannot rule out contact during motion. **Try on rig** fits a disposable model to the normalized anchor. Only the identical VRM can carry that fitting into Review. Removing a fitting, changing steps or closing the page leaves the model bytes intact.

The tab can time manual and guide work including repairs. **Keep guide** records a recipe for that project, character and VRM revision in this browser, with up to 24 recipes per project. **Save review ZIP** contains the guide, decision, timing, per-level reports, eight PGM silhouettes per level and GLBs for levels that passed geometry checks. A saved recipe authorizes no model change.

For a missing corrective, make an artist-owned copy in Blender with `blender --background input.blend --python-exit-code 1 --python pipelines/avatar/corrective-key.py -- --mesh Body --joint LeftForeArm --name Elbow_L --out study.blend`. Substitute the mesh and bone names from the file. The script requires a fresh output, uses weights shared by that bone and its parent and leaves the new key at zero. Inspect the sculpt, UV seams and rest pose before exporting a copy. Record the printed current-pose measurements in Blender units separately from Studio readings. In **Rig → Edit corrective rules**, read the exported rig and bind the unused shape to its normalized joint. Check rest, deep flexion and contact before saving the runtime map. Never attach the same corrective to a baked clip.

The result has three GLBs and views from eight directions per level. Read the generated **report.json** for winding, intersections, UVs, weights, silhouette, triangles, memory and elapsed time. Read **manifest.json** for guide identity, units, output hashes, candidates and pending approval. Passing these checks still requires someone to review the part on the intended body. Only explicit obstacles enter the clearance test. A rigid accessory has no spring. The initial skin and springs on flexible parts are starting points.

A failed geometric check leaves a report and a nonzero exit code. Interrupting generation discards the temporary folder. Open one candidate for inspection with the local workshop's **Preview a part** switch. This tool neither attaches geometry to a character nor approves a workshop step. Compare the time needed for adjustment with a manually made part before adopting it for production.

## Checked before the merge

The full gate of 2026-12-23 has 90 steps. 66 passed in this checkout as it is. The other 24 were run again with the private HIYUKI model copied in for the time of the test:

- All 24 pass. 22 of them are browser tests that cannot run without the model; an unchanged `main` without it fails the same ones.
- The first of these runs found one real fault: the new key Shift+Y was missing from the key table of the [Studio guide](../studio/guide.md). It is there now.
- `tests/studio-vfx.mjs` failed once on a picture that differed in 99 pixels, in effect code this work does not touch, and passed when run again. It passes on `main` too.

## Not checked

- A user's opinion of the two characters. Every approval in rounds 1 and 2 was taken by the agent, at the user's word.
- A male, a child or a very different body: the kit has one adult female base.
- The pilot characters with combat motions. Only the walk, the idle and four stances were seen.
- The source "My FBX files" beyond the workshop tests. Its Rig request still takes the bones from Tripo, which costs credits; the request names Tripo, so the agent has to ask first.
- Tỉ lệ and `rig.mjs bones` with a real Tripo character on this Mac.
- Prices and terms of Tripo Studio; Meshy's quality in the user's style.
