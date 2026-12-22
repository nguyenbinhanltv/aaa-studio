# Character sources: Tripo, Meshy and the agent-built route

**Plan · not started.** Xưởng nhân vật (character workshop) makes its meshes with Tripo only. This plan adds two more sources and one shared ending:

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
| Nothing in the interface chooses a source, and the mesh and material requests are written for Tripo | `apps/api/avatar/requests/kinds/models.mjs`, `apps/api/avatar/requests/kinds/materials.mjs` |
| No model has LODs. The Studio already shows LOD levels and a model budget table | [Studio guide](../studio/guide.md) |

**A character was made this way before.** Tuyết Ly was built in Blender from a concept, without Tripo or the kit: a VRM 1.0 with MToon, 23 spring chains, expressions and 109,121 triangles. She was removed on 2026-12-21 at the user's word. Her build log and scripts are in the archive on the Windows machine, so this plan has not read them: how long she took, how many corrections she needed and why she was removed are unknown.

## Trial of 2026-12-22

A script built a head (kit head plus 22 hair locks) and a body (kit body plus a shirt shell and a skirt), and the workshop's own commands processed them in a temporary folder on the Mac with Blender 5.3.1. No Tripo, no credit, nothing written to the repo.

| Stage | Result |
|---|---|
| Receive head and body | Passed: 21,157 and 33,809 triangles |
| Split into parts | Passed after removing 2 loose edges of the kit head: 50 parts, 2 of them fragments. The Tripo skill records 551 parts with 499 fragments for one character |
| Classify, export texture groups | Passed, no warnings |
| UV and a 4096 px texture per group from a script | Passed: all four groups matched the original geometry |
| Assemble | Stopped: the VRM Add-on was not installed yet. It is now; the trial has not been run again |
| Joints from the kit skeleton | Read correctly, 17 of 17 required bones (checked with the reader functions, not through the command) |
| Weights, springs, expressions, VRM export | Not run: they come after assembly |

The trial proves the file path, not the look. The hair was a plain row of locks, the textures were flat colours, and nothing was fitted to a picture. **Likeness is the open risk of this route**, and round 1 exists to answer it.

## Choosing a source

| Situation | Source |
|---|---|
| A new anime character, needed soon | Tripo |
| Clean parts, a fixed face topology, no mesh credits, or many characters in one style | Agent-built, once round 1 passes |
| Tripo keeps getting one part wrong (hair, a garment, an accessory) | Agent-built for that part first; Meshy if the shape is too organic for a script |
| Hard props and weapons | Agent-built |
| A private character | None by default. Every source sends pictures to an outside service: ask the user first |

Limits of the agent-built route: the kit has one adult female base, so other body types need a second base. Heavy folds, fur and very ornate clothing are the hardest shapes to script.

## Agent-built route, step by step

Codex draws the pictures; Claude Code or Codex runs Blender. Both work in the character's folder and report through the workshop's requests, one request at a time.

| Workshop step | What the agent does | Output |
|---|---|---|
| 1 Nguồn | Reads the source picture and the features to keep | Feature list |
| 2 Ảnh | Draws the usual 8 images and 3 full-body views. Adds the head at 30°, 45° and 60°, one of them kept aside for checking only | Images on one scale |
| 3 Kiểm mesh, shape | Fits the kit base to the pictures: limb lengths, then the face by landmarks, keeping the face topology. Builds hair from guide curves, clothes from body shells and lofted panels, accessories as hard parts. Removes skin hidden under clothes | Head FBX, body FBX, and a recipe file with every measurement |
| 3 Kiểm mesh, self-check | Renders the same views as the pictures, compares outline and landmarks, fixes the worst view, repeats | Comparison sheet |
| 3 → 4 materials | Names the parts itself, so nothing has to be guessed. Unwraps UVs in Blender. Renders each view in clay, has the image tool paint it, projects the paint back and bakes one 4096 px texture per group | Assembled model with MToon |
| 4 Tỉ lệ | Nothing: the user sizes and places the head and body | Approved proportions |
| 5 Rig | Exports the fitted base skeleton as the joint source. The existing commands then do weights, hair bones and springs | Review VRM |
| 6 Biểu cảm | Runs the existing expression step | 26 expressions |
| 7 Chạy thử | Runs the automatic checks; the user plays the motions and presses Hoàn tất | Final VRM |
| Ending | Makes the LODs, the GLB and the budget table | Files for Three.js |

**Rules the trial and the code set:**

- No loose edges or vertices, no skeleton and no shape keys in the mesh files. Orientation `[0,0,0]`.
- Head, upper body and lower body each need at least one part. Cut the body at a covered seam so skin goes to the right group.
- One square base colour image per group. Below 1024 px is refused; other than 4096 px gives a warning.
- The textured file must keep the vertices and faces of the untextured one.

**Correction limit.** Stop and report after three corrections of the same fault without improvement. Do not hide a weak view: the comparison sheet always shows the worst angle.

## Meshy route

1. Reuse the 8 images. Build the head and the body, export FBX (credit, ask first).
2. The user checks the meshes in Kiểm mesh.
3. The agent splits the parts in Blender. Hair, clothes and skin that came out fused have to be cut or rebuilt with the agent-built tools.
4. UV and textures as in the agent-built route, or with Meshy's retexture (credit, ask first).
5. From Tỉ lệ on, the same as every source.

Meshy's terms allow training on user data unless the user opts out, while its API page says the opposite (read on 2026-12-22, not checked again). Use only a character that is not private until this is clear.

## Shared ending: LOD, GLB, budget

| Level | Triangles | Notes |
|---|---|---|
| LOD0, close-ups | 60,000–100,000 | The finished VRM. HIYUKI has 82,766 |
| LOD1, play distance | 25,000–45,000 | Same skeleton and expression names |
| LOD2, far | 10,000–20,000 | Fewer spring chains, only blink and mouth shapes |

- **Face:** the existing trial script leaves meshes with expressions unreduced. For agent-built characters the head topology never changes, so a lighter head can be made once and refitted to each character. Other sources need a reduced head per character.
- **Files:** one GLB per level in the character's folder. Nothing goes to `public/` without approval. Compress with `tools/glb-meshopt-lossless.mjs`, which changes no value.
- **Check table:** triangles, bones, draw calls, texture size, bytes, weights that sum to 1, expression names, and the outline against LOD0 from 8 cameras.

## Rounds

| Round | Work | Done when |
|---|---|---|
| 0 · Unblock | Installed on the Mac on 2026-12-22: [VRM Add-on 4.10.6](https://github.com/saturday06/VRM-Addon-for-Blender/releases/tag/v4.10.6) in Blender 5.3.1, and Pillow and NumPy in `~/.venvs/aaa-studio` for the comparison script. Left: run the trial to the end | The scripted test model opens in Chạy thử as a VRM with springs and expressions |
| 1 · Pilot | One character that is not private, agent-built from picture to VRM, in a temporary folder. No change to the Studio | Outline overlap of 95% or more from front, both sides and back; the kept-aside view holds; the user approves the face from five angles. The report counts corrections, image runs and faults left |
| Decision | The user compares the pilot with the source picture, and with a Tripo version if they agree to spend the credits | Continue, continue for parts and props only, or stop |
| 2 · Skill | Turn the pilot into a skill in `.agents/skills` and scripts in `pipelines/avatar`, with the recipe format | A second character passes with a new recipe and no script edits |
| 3 · Source choice | A source choice in Ảnh (Tripo, agent-built, FBX file), an upload for FBX files, and requests that do not assume Tripo | Each source reaches Tỉ lệ in the workshop tests; the Tripo path behaves as before |
| 4 · Shared ending | LOD, GLB and check table for a finished character; LOD levels shown in Nhân vật | The table passes, and the LOD tab lists three levels |
| 5 · Meshy | One test character through the FBX source, then the API if it passes | The user approves the mesh and the cost |

Round 4 does not depend on the pilot and can run beside it. Round 3 touches `apps/studio/avatar/`, so it starts after the two-language interface branch is merged.

## Decisions for the user

1. **Start of round 0:** the tools are installed; the user has not asked to run it yet.
2. **Pilot character:** a source picture that may be sent to the image tool.
3. **Where the agent stops.** Proposed: only at Kiểm mesh, Tỉ lệ and Chạy thử, with a self-check in between. The `aaa-character-3d` skill asks for approval at every one of its 13 steps, so this route needs an exception.
4. **Blender by script in free edits:** the `avatar-free-edit` rules ask for Computer Use. The agent-built route runs scripts in the background, so later edits of these characters should be allowed to do the same.
5. **Tuyết Ly's build log:** reading it on the Windows machine would show the real cost of this route. It does not bring the character back.

## Not checked

- Likeness, and how many corrections a character needs.
- Weights, springs, expressions and export for a scripted mesh.
- Whether Codex's image tool also works when Codex is started from a script, and its usage limits.
- Whether one image tool keeps a face steady across the added head angles.
- Prices and terms of Tripo Studio; Meshy's quality in the user's style.
