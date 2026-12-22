# Generated references: keyframes, then a clip

Use this for route R1 of the [workflow](workflow.md), steps 01, 07 and 08. The aim is a target clip that already has the game's camera, the character's scale and the move's own timing, so nothing has to be guessed later.

## Why paint over the clean take

A clip generated from text alone brings its own camera, arena and rhythm, and the real-time version must then imitate a place that does not exist in the game. Painting the effect over stills of the approved clip fixes the camera, the character and the arena before any pixel of effect exists. The camera record replaces camera estimation in [reference matching](reference-matching.md).

## 01 · Clean take

1. Play the approved clip with every effect layer off, the HUD hidden and the game muted. Use the gameplay camera and one fixed design camera that frames the full action and the target. Use `scripts/capture.mjs`, described below. Change nothing in game code for a capture.
2. Write `<take>/camera.json` for each camera: position, target, vertical field of view, aspect, and the space it is expressed in (world, or the actor's frame at clip frame 0).
3. Export one still per key frame named in the brief. Three to five stills is typical: wind-up peak, release, each main contact, the widest moment, the last readable frame.
4. Record the frame rate of the capture and the clip frame of video frame 0.

### The capture tool

```powershell
bash tools/test/locked.sh node .agents/skills/aaa-combat-vfx/scripts/capture.mjs --character <name> --move <move> --out work/vfx-ref/<name>/<move> --frames 14,27,66 --take-name old
```

- `--character` and `--move` are a block of `assets/capture.json`: the name of the character's effect layer in the scene, and per move the fight state to set, the action to press (its name in the fighter's data, such as `attack`) and the distance to the target. No character has a block today (Xiao, whose effects sat under several roots, was removed on 2026-12-21), so add one before the first capture.

- It runs the game headless and muted on its own port, plays the move twice with the character's effect layer off and on, and writes both passes **indexed by clip frame**: video frame n is clip frame n. Ticks held by hit-stop are dropped and listed in `capture.json`.
- It writes `clean.mp4`, `pose-<frame>.png`, `<take>/camera.json` with the camera of every frame, and the effect pass. `--take-name old` names that pass `old.mp4` at step 01, when it shows the effect already in the game. At step 19 use `--pass take` for `take.mp4`.
- `capture.json` holds draw calls and triangles for every pass name captured into the folder. The difference between a pass and `clean` is the effect's share for `baseline.md`. A headless run gives no usable frame time.
- `--design "x,y,z,tx,ty,tz,fov"` takes the pictures from a fixed world camera and prefixes every file with `design-`. The target stands at z = -1.6 and the character at `distance` in front of it. This view is drawn without the stage's screen effects such as dimming.
- It fails when the two passes do not play the same frames, since then the effect layer changes the game's timing.
- The clean pass still shows the game's own hit feedback on the target. That feedback is not part of the character's effect layer.
- Characters and moves come from `assets/capture.json`: the scene object that holds the effect layer, the fight values to set before the move and the action to press, by its name in the fighter's data. Add an entry for a new move there. Pass `--config` for a private copy.

## 07 · Keyframes

Choose a [tool for the current step](vfx-sources.md). Paint over each locked still locally or request an edit with the still as the first reference. Use the following prompt only for generation.

> Edit the supplied game screenshot. Keep the character, pose, costume, weapon, camera, framing and arena exactly as they are. Add only the combat effect: [shape language of this character], [what happens at this beat], originating at [anchor] and reaching [extent in character heights]. Palette: [core], [body], [rim], [dark underlayer]. The effect must leave the character's face and the target's silhouette readable. No text, no interface, no new characters, no change of time of day.

- Vary one thing per direction: shape language, scale, or density. Start with a single direction. Label additional approved variants b to d.
- Write the shape language from the character's own design and the move's name. Do not name another game, its characters or its abilities in a prompt.
- Reject a keyframe when the character's proportions, face, costume or weapon changed, when the camera or horizon moved, when the arena changed, or when the effect hides the contact point.
- Keep the direction consistent across poses: compare later poses against the chosen earlier keyframe. Supply it as a second reference only when supported and approved.

Record in `keys.md` the route, model, prompt, references and the reason each variant was kept or rejected.

## 08 · Reference clip

For manual R1, composite the approved drawings over the clean take at its exact frame rate and inspect each accent. For generated R1 prefer one clip for the whole action when the model supports the inputs: supply `clean.mp4` as the motion reference and the approved keyframes as image references. Use a first-and-last-frame segment only where the stretch between two keyframes is at least as long as the route's shortest clip. Video routes have a shortest duration, often four seconds, that can exceed the action. Then let the clip hold its last pose, never ask for slow motion, and record the pairs of clip frame and video frame in `reference.map`.

> The character performs exactly the motion of the supplied reference video: [one line per beat with its time]. Camera locked, no cut, no zoom, no shake. The effect grows from the first frame to the last frame: [anticipation], [release], [contact at t seconds], [dissipation]. Speed is real time, no slow motion.

- Ask for the shortest duration the route allows that covers the action. Note the generated frame rate.
- Review at speed first, then frame by frame around each accent.
- Reject a clip when the contact lands more than two video frames from the mapped kit frame and no simple offset fixes every accent, when the character changes, when the camera drifts, or when the effect appears before its cause.
- Limit to three separately approved rounds. If no clip passes, show the best keyframes and propose R3 for timing. Wait for an explicit route change before continuing.

Record in `ref.md` the route, model, duration, frame rate, segments, the clip-frame to video-frame pairs at each accent and what remains wrong.

## Routes on this machine

Check the [tool alternatives](vfx-sources.md) at step 04. The following are optional candidates only if installed and available.

- **Image.** The Antigravity CLI (`agy`) through the `generate2dmedia` skill of agent-sprite-forge. Its capability check lists the routes that work and its ledger records what was spent.
- **Video.** Dreamina through the `dreamina-canvas-cli` skill: `dreamina-canvas auth account --format json` for membership and credits, `dreamina-canvas model ls --type video` for models, modes and durations.
- **Other providers** need a key the user sets in the environment, such as `FAL_KEY`. Check only whether the variable exists. Never ask for, print or type a key.

When a requested route is missing, show alternatives and wait for a choice.

## Cost

Apply the [per-operation approval rules](vfx-sources.md) even for free uploads. Report before every run: route, model, number of outputs, resolution, duration and the price or quota it draws on. Prefer a draft tier for early rounds and one final pass at review resolution. Stop when the user has not approved the specific run.

## What the clip is and is not

- It is the target for composition, shape language, layer order and relative timing.
- It is not evidence of depth, range, damage radius or hit timing.
- It never enters the game. The real-time effect is built from geometry, shaders and generated noise.
- The character in the clip may drift. Take the character and the motion from the clean take only.
