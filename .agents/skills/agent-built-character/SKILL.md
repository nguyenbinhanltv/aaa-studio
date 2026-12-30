---
name: agent-built-character
description: Build a whole workshop character (Xưởng nhân vật) from its pictures with Blender scripts and a recipe file, without Tripo. Read it for the requests models, regenerate, materials, rig and expressions of a character whose mesh source is "agent", and for materials of a character whose mesh source is "file" (the user's own FBX). Covers measuring the pictures, the recipe, the build and compare loop, export, parts, bones, swaying hair and cloth, expressions and the checks before a request is completed.
---

# Agent-built character

The pictures decide, the recipe describes, the scripts build. You write one file, `F/recipe.json`. If a character needs a script to be changed, say so in the report: that is a fault of the scripts.

Everything goes through one command, `node pipelines/avatar/scripted/run.mjs <step> …`. It needs Blender 5.2 or newer and, for `measure` and `look`, a Python with Pillow and NumPy (`AVATAR_PYTHON` can name it). Nothing calls a service and nothing costs credit. The one exception is drawing pictures with your image tool.

| File | Read it when |
|---|---|
| [references/recipe.md](references/recipe.md) | You write or change the recipe: pictures, face, hair |
| [references/recipe-body.md](references/recipe-body.md) | You build the body, the clothes, or set what sways |
| [references/pictures.md](references/pictures.md) | Pictures are missing or disagree |
| `pipelines/avatar/scripted/example.json` | You want a whole recipe that builds |

## Rules that do not bend

- The source picture wins over every other picture, and the pictures win over your taste.
- `Head` keeps the vertices and faces of the kit's head. The 26 expressions depend on it.
- One pass corrects one named fault. Never "make it better". Write each pass in `passes.md`: fault, numbers before and after, kept or dropped.
- Keep the best version. A pass that makes another view worse is dropped.
- Look at the sheet with your own eyes after every pass. The outline number finds a wrong shape; it does not see flat hair, a gap or a broken eye. In the pilot the head with the better numbers lost.
- Stop after three passes on the same fault without improvement, or after one hour on one part (10 to 12 passes of a minute each, plus thinking), and report what is left.
- Do not paste a picture on the front of the face to hide a wrong shape. Judge the clay column too.
- The kit's body is never shown without clothes, and its mesh is not given to anyone (`LICENSES/charakuru.md`).
- Ask the user before pictures of a private character go to any image tool.

## The build folder

`CHAR/work/scripted-build/` (call it `F`): `pictures/`, `F/recipe.json`, `passes.md`, and what the steps write. `CHAR` is the character's folder; the start command of the request prints it.

Pictures are named `head-front`, `head-left`, `head-right`, `head-back`, `head-left45`, `head-above`, … and `body-front`, `body-left`, `body-right`, `body-back`, all `.png`. "Left" is her left side. Copy the approved images of the character there. Keep one angled view of the head out of `pictures/` until the end: it shows whether the shape holds where nobody aimed.

## Request `models` (4 Kiểm mesh)

1. **Measure.** Write `pictures` of the recipe (scale, landmarks, colours). `run.mjs base F`, then `run.mjs measure F head` and `run.mjs measure F body --step 20`. Every number of the recipe comes from here or from a picture you looked at.
2. **Head.** Face first (`run.mjs head F --no-hair`), until the landmarks are within 1% of the head height and front and side outlines of the face agree. Then the hair, from the large masses to the small locks. `run.mjs head F`, `run.mjs look F head`, open `F/look/head/sheet.png`, correct, repeat. The third column shows the differences: red is only in the picture, blue only in the model. Fix the largest area first; look at every view, also those without a picture. Combed-back hair and tails have their own short entries (`combs`, `tails`).
   Then the features: open `F/look/head/close.png` (picture, model, both over each other, no drawn edges; pictures named `head-front`, `-left30`, `-left34`, `-left45`, `-left60`, `-left75`, `-left`, `-right45`, `-right` appear in it) and read the `FACE` lines and `F/look/head/features.json`. Go through [the checklist](../aaa-character-3d/references/face-details.md) once: which feature, at which angle, form or paint. `face … mm` in a line of a view is the edge of the face without hair and neck (the recipe needs the colours `skin` and `hair`), `+` where the model stands out. Correct it for all views together.
3. **Body.** Only when the head passes. Read [recipe-body.md](references/recipe-body.md). `run.mjs body F`, `run.mjs look F body`, correct, repeat.
4. **Self-check.** Outline at least 0.90 from the front, both sides and the back. `moved … mm` says how far a picture had to slide before it was scored: up to about 30 mm in a body side view is a drawing that leans; more, or any in the front view, is a wrong scale or place. No `WARNING` lines, also none from `look`. The view you kept aside looks like the picture. Triangles: at most 60,000 for the head and 35,000 for the body. If another agent is at hand, give it only the pictures and the sheets and ask for at most five faults, each with angle and place.
5. **Hand over.** `run.mjs export F`, then `run.mjs models CHAR F`, then `complete`. The user decides on the meshes in the Studio.

`regenerate` is the same for one part: change the recipe, build that part, export, `run.mjs models CHAR F`. When the request says what to change (`input.note`), that comes first: find the entry of the recipe that makes it, and check that very place on the sheet before you hand over. A picture under `attachments` of `begin` is what the user saw when they asked: the mesh, and beside it the approved picture if they had it open.

## Request `materials`

- **Source `agent`:** `run.mjs export F` if anything changed, then `run.mjs materials CHAR F`. It names the parts, makes the four texture groups (hair, head, upper body, lower body), assembles, and puts the head on the body. Read its output: `warnings` must be empty. The user then moves head and body in Tỉ lệ.
- **Source `file`:** the user's FBX has no `F/parts.json`. Open it in Blender in the background, list the loose parts with their boxes, render each kind of part once, and name them. Then follow the steps of `tripo-agent-workflow` from 「パーツを分類する」 on with the local commands: Smart UV in Blender instead of the Tripo call, and your image tool for the colours if the file has none. Vertices and faces of the user's mesh stay as they are.

## Request `rig`

`run.mjs rig CHAR F`: joints from the build, weights, swaying hair and cloth from the recipe (`sway`), springs, review VRM. Then `run.mjs stances CHAR F` and look at `F/look/stances.png`: nothing torn, no part left behind, no skin through the cloth. A little volume lost in a deep hip bend is normal. Then check it as `avatar-rigging`, `avatar-weight-transfer` and `avatar-spring-setup` say: arms down, elbows and knees bent, head turned, hair and skirt moving without going through the body. The stances run the springs and colliders too; look at the skirt when she bends a knee and sits.

## Request `expressions`

`run.mjs face CHAR F`: 26 expressions and the gaze. Look at the captures in `CHAR/work/expression-authoring/captures/`: closed eyes really closed, teeth and tongue inside the open mouth, the brows above the lashes, the irises in front of the eye white when they turn. Corrections as in `avatar-expression-authoring`.

## Report

Passes and minutes per part, the numbers of the last `look`, what you checked, and every fault that is left. A fault you know and do not name is worse than the fault.
