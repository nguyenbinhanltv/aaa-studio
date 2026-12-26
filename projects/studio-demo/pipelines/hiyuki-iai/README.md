# HIYUKI · Face, idle, walk, cheer, wave and voice

The standalone review versions are built on the actions and the 26 face controls already in `public/assets/hiyuki/HIYUKI.glb` (SHA-256 `06c131c7d3e6df33fb41ba932b5cb6854bc01fa1c3eb71f117844cc23960c68d`; the file is not in Git, rebuild it following [assets](../../../../docs/production/assets.md)). Do not change the model, the actions, the running Studio or the build. Run every command from the project root; you need Chrome, Node and FFmpeg. The contact sheets use Windows' Segoe UI font. The shoe-sole and foot index paths in the scripts are tied to the model hash above: check them again when the topology changes.

## Iai portrait

The approved Iai face layer is the only layer the Studio uses at run time. The arena capture uses the running Iai layer itself; the portrait imports the same TypeScript layer into a temporary, muted browser context. The portrait camera follows the midpoint between the eyes and has its own lighting, backdrop and inner-lip shadow. The eye rotation layer assumes this action's two static eye tracks.

The first two audio commands are only needed when the approved 48 kHz mix is missing (they need the local voice take). Every preview is written to `work/hiyuki-katana/face-p1/out`.

```powershell
node projects/studio-demo/pipelines/audio/hiyuki-katana.mjs
node projects/studio-demo/pipelines/voice/aivis/mix-hiyuki.mjs
node projects/studio-demo/pipelines/hiyuki-iai/shots.mjs
node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs work/hiyuki-katana/face-p1/close.json
node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs work/hiyuki-katana/face-p1/audit.json
node projects/studio-demo/pipelines/hiyuki-iai/stage.mjs
node projects/studio-demo/pipelines/hiyuki-iai/export.mjs
```

The portrait samples from f108 to f159.5 (in 30 Hz units) at 60 fps, once from the front and once at three-quarter view, playing the same audio section. The full action uses the original timeline, with one voice line at f128. The ¼-speed video has no sound. The reverse-order test compares 18 PNG pairs byte for byte.

The lip curves are hand-keyed because the take's query stores every phoneme duration as 0. When acting a new line, align to the take's real vowel changes. At 1×, the voice starts at f128 and fades out before f141. The camera and the mouth-cavity lighting belong only to the close-up.

## Facial expressions

Version C uses one fixed pose at the start of the idle action. The eight expressions are review data.

```powershell
$q = 'work/hiyuki-katana/face-p2'
node projects/studio-demo/pipelines/hiyuki-iai/expression-shots.mjs
node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs "$q/review.json" "$q/C"
node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs "$q/motion.json" "$q/C"
node projects/studio-demo/pipelines/hiyuki-iai/expression-export.mjs
```

Each section is 64 frames long at 30 fps. The front and three-quarter images take frame 26 of the section, except happy (37) and relief (21). The silent film includes both the attack and the release. The control sheet has a blended pose with Iai's two strongest vowels: while speaking, the emotional mouth shape contributes less. The export script checks that the face returns to neutral against the unposed face from one fixed camera angle.

## Idle C

Samples the 368-frame idle loop from the same GLB as expression C. Keeps the original sideways step and the sword in its scabbard. A separate layer drives breathing, gaze, blinking, toe contact and loop closure. The shoe-sole indices are in `projects/studio-demo/pipelines/hiyuki-iai/idle.mjs` and `projects/studio-demo/pipelines/hiyuki-iai/idle-audit.mjs`.

```powershell
$q = 'work/hiyuki-katana/idle-p2'
node projects/studio-demo/pipelines/hiyuki-iai/idle-shots.mjs
node projects/studio-demo/pipelines/hiyuki-iai/idle-audit.mjs
foreach ($job in 'check','movie','stance') {
  node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/C"
}
node projects/studio-demo/pipelines/hiyuki-iai/idle-export.mjs
```

The full loop has 736 samples at 60 fps. The 15 fps playback shows the last and first 1.5 seconds at ¼ speed. The side view uses 30 fps. The contact log records distances in millimeters, with half-frame samples on the 30 Hz source time.

## Walk C

Same GLB as Idle C. The four toe contact points in `projects/studio-demo/pipelines/hiyuki-iai/walk.mjs` are tied to the shoe topology. The review version follows the original root motion of 2.48675 m per 56 source frames. The eyes, upper body and breathing use a 336-frame phrase. The enter and exit tests start and end on the approved idle pose. Nothing is written to the Studio: no animation, mesh or sound.

```powershell
$q = 'work/hiyuki-katana/walk-p2'
node projects/studio-demo/pipelines/hiyuki-iai/walk-shots.mjs
node projects/studio-demo/pipelines/hiyuki-iai/walk-audit.mjs
foreach ($job in 'check','movie','side','blend') {
  node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/C"
}
node projects/studio-demo/pipelines/hiyuki-iai/walk-export.mjs
```

The test measures shoe-sole clearance, the chosen standing-foot sections in world space, the displacement of the hair tips and cloth across the loop, and the largest second-order difference at 60 Hz. The export script tests scrubbing backward with 12 reference frames and checks the encoded frame count.

## Cheer D

The source clip starts and ends mid-motion. This one-shot version keeps the wide cheering stance, adds a lead-in section and lets both arms come down. Only the upper body uses Idle C on entry and exit. The expressions use version C. There is no voice.

```powershell
$q = 'work/hiyuki-katana/cheer-p2'
node projects/studio-demo/pipelines/hiyuki-iai/cheer-shots.mjs
node projects/studio-demo/pipelines/hiyuki-iai/cheer-audit.mjs
foreach ($job in 'review','movie','side') {
  node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/D"
}
node projects/studio-demo/pipelines/hiyuki-iai/cheer-export.mjs
```

The 60 Hz film starts at source frame −24. The ¼-speed section is the second arm raise, source frames 156–200.5 (in 30 Hz units). The original and the proposed version use the same lighting, camera controls and field of view.

## Goodbye wave D

The seated wave uses `wave_goodbye_01` and the C expressions. The chair and footrest are review props. The sheathed sword leans beside the step so it does not catch the forearm. The 60 Hz test samples shoe contact, the sleeve tips against the chair and the floor, secondary motion and the sideways direction changes of the waving hand.

```powershell
$q = 'work/hiyuki-katana/goodbye-p2'
node projects/studio-demo/pipelines/hiyuki-iai/goodbye-shots.mjs
node projects/studio-demo/pipelines/hiyuki-iai/goodbye-audit.mjs
foreach ($job in 'review','movie','side') {
  node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/D"
}
node projects/studio-demo/pipelines/hiyuki-iai/goodbye-export.mjs
```

A fresh export needs VOICEVOX on localhost port 50021; if `work/hiyuki-katana/goodbye-p2/sora.wav` already exists, it is reused. Credit **VOICEVOX:九州そら** for V06 (またね。), speaker 16. The WAV starts at source frame 62, including the pre-roll. Both cuts keep the mouth shapes. The side version and the ¼-speed version have no sound. Output is in `work/hiyuki-katana/goodbye-p2/out`.

## Voice and acting in the Studio

The Studio uses the baked clip library and six offline takes in `projects/studio-demo/content/characters/hiyuki-performance`. Only the command that creates missing takes or query metadata needs the local VOICEVOX Engine on port 50021. Credit **VOICEVOX:九州そら**. The face channel arrays are sampled at 60 Hz. During playback, the voice's sample clock drives the mouth, and the mixer drives the gaze and the body. The overall reel uses the same animation track and WAV under portrait lighting.

```powershell
$q = 'work/hiyuki-katana/performance'
node projects/studio-demo/pipelines/hiyuki-iai/performance-voice.mjs
node projects/studio-demo/pipelines/hiyuki-iai/performance-bake.mjs
node projects/studio-demo/pipelines/hiyuki-iai/performance-shots.mjs
foreach ($job in 'check','reel') {
  node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/C"
}
node projects/studio-demo/pipelines/hiyuki-iai/performance-export.mjs
node projects/studio-demo/tests/browser/hiyuki-performance.mjs
node projects/studio-demo/tests/browser/hiyuki-kohaku.mjs
```

The first test checks scrubbing, root travel, anchor points, voice timing, missing channels, muting and stopping on the podium. The second test uses the full Studio and checks the Iai timing and the new items on the timeline. Both close their own local server and muted headless browser.

### The Quyến rũ group

Six extra lines make up the **Quyến rũ** (allure) group in the Studio: the V2 face (`projects/studio-demo/pipelines/hiyuki-iai/allure-face.mjs`), the V3 body and the chosen あまあま takes, placed on the end of the idle loop. The design is in [HIYUKI](../../../../docs/production/character/hiyuki.md). The bake step replaces only the `allure_*` items; `projects/studio-demo/pipelines/hiyuki-iai/performance-bake.mjs` leaves them unchanged.

```powershell
node projects/studio-demo/pipelines/hiyuki-iai/allure-shots.mjs
node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/face-v2/stills.json work/hiyuki-allure/face-v2/C
node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/face-v2/lines.json work/hiyuki-allure/face-v2/C
node projects/studio-demo/pipelines/hiyuki-iai/allure-export.mjs
node projects/studio-demo/pipelines/hiyuki-iai/allure-bake.mjs
node projects/studio-demo/pipelines/hiyuki-iai/allure-audit.mjs
node projects/studio-demo/pipelines/hiyuki-iai/allure-reel.mjs job
node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/body-v3/reel.json work/hiyuki-allure/body-v3/C
node projects/studio-demo/pipelines/hiyuki-iai/allure-reel.mjs export
```

The body (`projects/studio-demo/pipelines/hiyuki-iai/allure-body.mjs`) is laid over the end of the idle loop and comes to rest before the last frame; the bake step asserts this. The test reports foot slip, a jerk test on the hair tips, the cape and the ribbons, the closest point of the right hand to the head and chest, and the distance to the first frame of the idle loop.
