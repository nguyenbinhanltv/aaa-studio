# HIYUKI · P1 · Iai portrait review

This standalone review reads the existing action and 26 facial controls from `public/assets/hiyuki/HIYUKI.glb` (SHA-256 `06c131c7d3e6df33fb41ba932b5cb6854bc01fa1c3eb71f117844cc23960c68d`). It does not edit the model, action, live Studio, or production build. The stage capture uses the live Iai layer. The portrait imports the same TypeScript layer into a temporary muted browser context. The portrait camera follows the eye midpoint and uses its own lighting, background and inner lip shading. The eye rotation layer assumes the two static eye tracks of this action.

Run from the repository root with Chrome, Node, FFmpeg and the local voice take available. The two audio commands only need to run if the approved 48 kHz mix is missing. All previews go to `work/hiyuki-katana/face-p1/out`. The contact sheets use the Segoe UI font on Windows.

```powershell
node pipelines/audio/hiyuki-katana.mjs
node pipelines/voice/aivis/mix-hiyuki.mjs
node pipelines/hiyuki-iai/shots.mjs
node pipelines/hiyuki-iai/capture.mjs work/hiyuki-katana/face-p1/close.json
node pipelines/hiyuki-iai/capture.mjs work/hiyuki-katana/face-p1/audit.json
node pipelines/hiyuki-iai/stage.mjs
node pipelines/hiyuki-iai/export.mjs
```

The portrait samples f108 through f159.5 (30 Hz units) at 60 fps, once from the front and once at three-quarter view. It replays the same audio excerpt. The full action uses the original timeline, including one line at f128. The quarter-speed video is silent. The reverse-order test compares 18 paired PNGs byte for byte.

The lip curves are manually keyed. The take's query stores zeros for per-phoneme duration. Use the actual vowel changes in this take to retime any new performance. At 1×, voice starts at f128 and fades by f141. The camera and cavity light treatment belong only to the close-up preview.

## P2.1 · HIYUKI facial controls

Version C uses a fixed pose from the start of the existing idle action. The eight expressions are review data. The Studio runtime only uses the approved P1 layer. Run these commands from the repository root.

```powershell
$q = 'work/hiyuki-katana/face-p2'
node pipelines/hiyuki-iai/expression-shots.mjs
node pipelines/hiyuki-iai/capture.mjs "$q/review.json" "$q/C"
node pipelines/hiyuki-iai/capture.mjs "$q/motion.json" "$q/C"
node pipelines/hiyuki-iai/expression-export.mjs
```

Each segment lasts 64 frames at 30 fps. The front and oblique sheets sample local frame 26 except for joy (37) and relief (21). The silent movie includes the full onset and release. The control sheet includes mixed poses with the two strongest vowels from Iai. Speech reduces the contribution of the emotional mouth shapes. The exporter checks neutral recovery against the unposed face at a fixed camera angle.

## P2.2 · Idle C

The preview samples the 368-frame idle from the same GLB and the approved P2.1 C expressions. It retains the original lateral step and the sheathed katana. The isolated layer drives breath, gaze, blinks, forefoot contact and loop closure. The sole indices in idle.mjs and idle-audit.mjs are specific to the model hash above. Recheck them after a topology change.

```powershell
$q = 'work/hiyuki-katana/idle-p2'
node pipelines/hiyuki-iai/idle-shots.mjs
node pipelines/hiyuki-iai/idle-audit.mjs
foreach ($job in 'check','movie','stance') {
  node pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/C"
}
node pipelines/hiyuki-iai/idle-export.mjs
```

The full loop uses 736 samples at 60 fps. The 15 fps replay shows the last and first 1.5 seconds at quarter speed. The side view uses 30 fps. The contact log reports distances in millimetres, with half-frame samples in 30 Hz source time. All material stays outside the game.

## P2.3 · Walk C

Use the same GLB as Idle C. The four forefoot contacts in walk.mjs are specific to its shoe topology. The review follows 2.48675 m of root motion per 56 source frames. The eyes, upper body and breathing use a longer 336-frame phrase. The entry and exit study starts and ends with the approved idle pose. No animation, mesh or sound files are written into Studio.

```powershell
$q = 'work/hiyuki-katana/walk-p2'
node pipelines/hiyuki-iai/walk-shots.mjs
node pipelines/hiyuki-iai/walk-audit.mjs
foreach ($job in 'check','movie','side','blend') {
  node pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/C"
}
node pipelines/hiyuki-iai/walk-export.mjs
```

The audit checks sole clearance, selected planted intervals in world space, secondary tip displacement across the loop and the largest 60 Hz second difference. The exporter tests reverse seeks against twelve reference renders and verifies the encoded frame counts.

## P2.4 · Cheer D

The source begins and ends mid-gesture. This isolated one-shot keeps the wider cheering stance, adds a lead-in and settles both arms. Only the upper body uses Idle C on entry and exit. The new expression passes use P2.1 C. This review has no dialogue.

```powershell
$q = 'work/hiyuki-katana/cheer-p2'
node pipelines/hiyuki-iai/cheer-shots.mjs
node pipelines/hiyuki-iai/cheer-audit.mjs
foreach ($job in 'review','movie','side') {
  node pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/D"
}
node pipelines/hiyuki-iai/cheer-export.mjs
```

The 60 Hz movie starts at source frame −24. The quarter-speed excerpt covers the second lift at source frames 156–200.5. Source frame times are in 30 Hz units. The original and candidate use the same lighting, camera controls and field of view.

## P2.5 · Wave Goodbye D

The seated wave uses `wave_goodbye_01` and the P2.1 expressions. The seat and footrest are review props. The sheathed sword rests by the step to clear the forearm. The 60 Hz audit samples the shoe contacts, sleeve vertices against the seat and floor, secondary motion and the lateral reversals of the waving hand.

```powershell
$q = 'work/hiyuki-katana/goodbye-p2'
node pipelines/hiyuki-iai/goodbye-shots.mjs
node pipelines/hiyuki-iai/goodbye-audit.mjs
foreach ($job in 'review','movie','side') {
  node pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/D"
}
node pipelines/hiyuki-iai/goodbye-export.mjs
```

For a fresh export, start VOICEVOX on localhost port 50021. The exporter reuses `sora.wav` if present. Credit **VOICEVOX:九州そら** for V06 (またね。), speaker 16. The WAV starts at source frame 62 including pre-roll. Both cuts retain the mouth animation. The side and quarter-speed exports are silent. Outputs stay under `goodbye-p2/out`.

## P2–P4 · Performance C

Studio uses the baked clip library and six offline takes in `projects/studio-demo/content/characters/hiyuki-performance`. Only the authoring command for missing takes or query metadata needs a local VOICEVOX engine on port 50021. Credit **VOICEVOX:九州そら**. The facial channel arrays are sampled at 60 Hz. During playback the dialogue sample clock controls the mouth, while the mixer drives gaze and body motion. The master reel uses the same animation tracks and WAV files under portrait lighting.

```powershell
$q = 'work/hiyuki-katana/performance'
node pipelines/hiyuki-iai/performance-voice.mjs
node pipelines/hiyuki-iai/performance-bake.mjs
node pipelines/hiyuki-iai/performance-shots.mjs
foreach ($job in 'check','reel') {
  node pipelines/hiyuki-iai/capture.mjs "$q/$job.json" "$q/C"
}
node pipelines/hiyuki-iai/performance-export.mjs
node tests/hiyuki-performance.mjs
node tests/hiyuki-kohaku.mjs
```

### Allure lines

Six more lines form the Studio group **Quyến rũ**: the V2 faces (`allure-face.mjs`), the V3 body and the picked あまあま takes over the end of the idle loop (plan: `docs/production/character/hiyuki/allure.md`). The bake replaces only the `allure_*` entries; `performance-bake.mjs` keeps them.

```powershell
node pipelines/hiyuki-iai/allure-shots.mjs
node pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/face-v2/stills.json work/hiyuki-allure/face-v2/C
node pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/face-v2/lines.json work/hiyuki-allure/face-v2/C
node pipelines/hiyuki-iai/allure-export.mjs
node pipelines/hiyuki-iai/allure-bake.mjs
node pipelines/hiyuki-iai/allure-audit.mjs
node pipelines/hiyuki-iai/allure-reel.mjs job
node pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/body-v3/reel.json work/hiyuki-allure/body-v3/C
node pipelines/hiyuki-iai/allure-reel.mjs export
```

The body (V3, `allure-body.mjs`) layers over the end of the idle loop and settles before the last frame; the bake asserts it. The audit reports foot slide, the jump test on hair, cape and ribbon tips, the right hand's nearest approach to head and chest, and the gap to idle's first frame.

The first test exercises seek, root travel, anchors, voice timing, missing channels, mute and pause on the stand. The second uses the full Studio and checks the Iai timing plus the new timeline entries. Both close their local server and muted headless browser. The original P2.4 and P2.5 exporters remain usable independently.
