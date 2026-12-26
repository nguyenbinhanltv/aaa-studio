# Hiyuki · Combat sword

## In the Studio

Choose **HIYUKI → Hoạt ảnh** (animation), then type **Tuyết Mai** into the **Tìm clip** (find clip) box to see Iai, R1, Combat and Twin. In the **Tuyết Mai · Combat · Phối hợp** (combos) group, choose **Bài diễn liên hoàn** (linked routine). You can also open the [routine in the Studio](http://localhost:5173/?project=studio-demo&ws=animation&item=hiyuki&clip=HYK_DEMO&loop=1) directly when the server runs on the default port.

Combat has 16 single moves, eight combos and the **Tự nối đòn** (auto chain) item. The space bar, the arrow keys, speed, loop and **Tại chỗ** (in place) use the Studio's timeline. Turn **Tại chỗ** off to see the real forward travel. Each move keeps its hip bounce and jump height when forward travel is removed. The left panel has four target modes, eight camera angles, sword trails and joint points.

- Choose **Tự nối đòn**, slow down to ¼ and start with A1. The number next to a chain button is the local frame window in which it can be pressed. Scrub back to an earlier move to branch, and press **Về thế thủ** (back to guard) to start again. A long practice run keeps at most 32 segments, then keeps the last 16 segments to limit memory.
- The orange marks on the timeline are the expected beats when the target is off and the confirmed moments when the target is on. An out-of-range target drops the contact marks and removes C1 after D1. Changing the target mode restarts the routine. The custom camera applies at the full-body angle. Choosing an old routine or switching character removes the target, trails and custom backdrop.
- The new set reuses the Studio's model, materials, sockets and animation player. The compressed package in `projects/studio-demo/content/characters/hiyuki-combat/` contains only the motion channels, the points on the blade and the forward travel. The data loads the first time Hiyuki is chosen.

### Tuyết Mai · Studio version

- Turn on **Giảm chớp** (reduce flashes) in the sound panel to lower the light of the trails, particles and flash layers of Combat, Iai, Twin and R1. The backdrop, costume and volume controls stay unchanged.
- Combat rotates between three playback variants per move. The wind direction follows the sword tip projected onto the camera's horizontal axis. When there is a voice line, the ringing tail drops 2.5 dB after the first 16 ms. Cancelling a move or scrubbing stops the sounds playing for that pass.
- In the six blend frames, both feet keep their contact points and the off hand follows the main wrist's coordinate frame. A3's early dodge branch reuses the authored finger-closing path. C1 opens the hand around f4–5. Hồng Tinh and Thủy Trảm bring the off hand around the blade before splitting into chapters.

- The Studio adjusts finger angles on the sword channels when a clip loads, and interpolates the neck-region weights on the in-memory GLB. When re-exporting the model, check the mesh names, vertex counts and scale in `projects/studio-demo/content/characters/hiyuki-katana/fit.ts`. The standalone HTML and GLB versions exported earlier stay unchanged.
- Sound goes through the Studio mixer. With no target or an out-of-range target there is still sword wind. An in-range target gets cut, block and parry sounds according to the contact result. Iai's separate trial katana samples work on localhost when the local package is present. Without that package, the Studio uses Foley CC0 and synthesized sound.
- The new voice is synthesized on this machine by **VOICEVOX:九州そら** (16), mono 24 kHz WAV. Combat uses はっ！ (A1), そこっ！ (parry), 遅い！ (C1 only), 断つ！ (H1) and 逃がさない！ (J1). R1 uses 轟け！ (Lôi Giáng), これで、終わり！ (Ảnh Liệt) and 咲け！ (Hỏa Luân). The files are in `projects/studio-demo/content/characters/hiyuki-combat/`. When exporting video with the voice, credit **VOICEVOX:九州そら**.
- To check the trajectories against the original build, set `CHECK_TRACE=1` for `projects/studio-demo/tests/browser/hiyuki-combat.mjs` when `work/hiyuki-combat/trace.json` exists. Set `SHOTS` to an image folder path to measure at 720p, and add `HYK_HD=1` to measure at 1080p.

### Self-checks in the Studio

Run `node projects/studio-demo/tests/hiyuki-contacts.mjs` with Node 24 from the root folder. This test uses the GLB in `public/assets/hiyuki` and the Studio's motion data, and checks 16 moves and 95 chain cases at ¼-frame steps. It compares the finger points with the standard guard, the left wrist while gripping, the standing foot, the neck edge and the sword tip. To check the sword path in the browser, use the shared lock like this.

```powershell
$env:LOCK_NAME = 'hiyuki-combat'
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node projects/studio-demo/tests/browser/hiyuki-combat.mjs
```

To export the separate preview once you have `work/hiyuki-combat/Hiyuki.glb` and `trace.json` from the original build step, run `node projects/studio-demo/pipelines/hiyuki-combat/portable.mjs`. The result is in `work/hiyuki-tuyet-mai/`. The GLB has all 16 clips and 26 expression channels. The HTML contains the model, the combo player and the VFX, and plays no sound. Use the Studio to check the voice and sword sounds. Keep the inputs of `studio.mjs` unchanged to avoid applying the corrections twice.

- Uses muted headless Chrome at 1600×900 and 1280×720. Compares the sword tip on the Studio rig with the source data in every played frame of the 16 clips, with **Tại chỗ** off. The largest error is under 0.001 mm. Checks two-way scrubbing of the eight routines, compares A1 f23 alone and in a chain, tests input buffering with both continuous playback and single-frame stepping, scrubbing back to an old branch, a missed parry, a block, looping and switching character.
- The sword routine's own backdrop was changed because the bright backdrop washed out the lines at A1 f17. The labels on the timeline were split apart, and the contact marks kept. Checked the switch back to idle, Iai, the old sword routine and walking. All five old sword sets pass the re-check. One earlier run had the sound out of sync at ½ speed, by about 241 ms. The re-run was off by at most about 12 ms.
- Tried scrubbing **Tam liên** (triple combo) at 1280×720 with an in-range target. Measured the interval between requestAnimationFrame calls after 30 warm-up frames. One 775 ms frame was once recorded with VFX on. Four re-check runs of 120 frames each, with VFX off/on/on/off, had a median of 8.3 ms, a p95 of 8.4 to 8.5 ms and a maximum of 16.7 ms. The cause of the slow frame in the earlier run is not yet known. This is a browser measurement on the test machine.

## Standalone version

Open **Hiyuki.html** in Chrome or Edge with WebGL 2 and press **Phát** (play) or the space bar. The viewer has the model and data embedded. It can be opened offline. Use ← and → to pause and step one frame. The timeline shows F per routine, and the top-left corner shows f per move. Yellow lines mark the expected move beats; blue-gray lines are clip transition points.

## Quick look

| File | Contents |
| --- | --- |
| film.mp4 | The whole routine, 12.33 seconds, 1080p60. Draw, guard, triple combo, dodge, parry and counter, pursuit, heavy branch, twin strike, then sheathe. |
| bia.mp4 | Triple combo hits, heavy branch blocked, missed parry, successful parry then counter, pulled-back pursuit and twin strike. |
| side.mp4 and side-half.mp4 | The same 740 frames from a side angle, without sword trails. Speed 1× and 0.5×. |
| Hiyuki.glb | A copy with the character, sword, scabbard and 16 HYK_ clips at 60 Hz. Sword trails and the target belong to the viewer. |
| moves.json and trace.json | Duration, displacement, chain windows and per-frame samples of the hips, feet, left knee, and the sword's root, middle and tip. Units in meters, forward along +Z. |
| audit.json and runtime.json | Measurements on the reloaded GLB, target tests, scrubbing, frame render time and draw call count. |

## Three ways to try it

1. Choose **Tam liên** and **Bia · Trong tầm** (target · in range). Look at F16, F37 and F72. Switch to **Nhánh nặng** (heavy branch) to compare A3's low finish with H1, which holds the sword high and then cuts down. Turn off **Vệt kiếm** (sword trail) to see the body and legs. **Điểm khớp** (joint points) colors the feet green, the wrists orange and three points on the sword blue. The sword turns pink within ±2 frames of the contact beat, or of the expected beat on a miss.
2. Choose **Gạt và phản** (parry and counter). An in-range target gets a parry at f11 and chains into C1 at f17. An out-of-range target runs only D1. Changing the target resets the routine. Each move can still be chosen on its own to inspect the pose.
3. Turn on **Tự nối đòn** at 0.25×. Choose A1 from G, press A2 within f18–27, then choose A3 or H1 within f17–26 of A2. You can pause and press frame by frame. An early input is held for at most 6 frames, and a late input is accepted for 3 more frames. When two inputs overlap, the dodge takes priority. Scrubbing back to an earlier move clears the later branch so you can choose again.

## Rebuilding from the repo root

Use the project's Node dependencies, Chrome, FFmpeg and the three files HIYUKI.glb, katana.glb, saya.glb in `public/assets/hiyuki/`. The tools write only to `work/hiyuki-combat/`. Run in order.

```powershell
node projects/studio-demo/pipelines/hiyuki-combat/bake.mjs
node projects/studio-demo/pipelines/hiyuki-combat/verify.mjs --full
node projects/studio-demo/pipelines/hiyuki-combat/render.mjs pack
node projects/studio-demo/pipelines/hiyuki-combat/render.mjs test film 1280
node projects/studio-demo/pipelines/hiyuki-combat/render.mjs ui film 1440
node projects/studio-demo/pipelines/hiyuki-combat/render.mjs grid side
node projects/studio-demo/pipelines/hiyuki-combat/render.mjs movie film 1920
node projects/studio-demo/pipelines/hiyuki-combat/render.mjs movie side 1280
node projects/studio-demo/pipelines/hiyuki-combat/render.mjs drill bia 1280
ffmpeg -loglevel error -y -i work/hiyuki-combat/side.mp4 -an -vf "setpts=2*PTS" -r 30 -c:v libx264 -preset veryfast -crf 16 -threads 4 -movflags +faststart work/hiyuki-combat/side-half.mp4
```

## Self-review results and scope

- **Passes for the standalone preview.** Poses created from four videos, IK solved on the existing rig, bones and sockets kept. J1 chosen to chain at f52, with a 6-frame transition layer and a 4-frame sword tail. The sword keeps a fixed parent in the right hand, with the local transform compensated while it is in the scabbard. The real forward motion is kept and the displacement is added once. When using each clip on its own, apply the joining logic in viewer.mjs to get the same transitions.
- **Geometry checks.** The 16 clips were reloaded with Three.js. The reconstruction error of the root and the tip against the build is under 0.01 mm. Slip measured at the foot bone within each clip's lock window is under 2 mm. The floor is checked on the deformed vertices near the feet and widened when the body drops low. Head distance uses representative points. These measurements do not cover every skin contact, the fingers or every blend frame.
- **Things to watch.** Fixed the left wrist flip in C1 and the H1 scrubbing bug. S1 spins a full turn, and in some frames the tips of the hair or clothing move up to 0.31 m in world space. The 50 mm warning flag includes the body's motion. Hair and clothing use lagging bones; there is no cloth collision simulation yet. Check again at 0.25× speed when changing costume or rig.
- **Training target.** The sword path has two segments, sampled every ¼ frame around the move beat. The nearest single contact is chosen. The target stands in one position for each chain and is reset between routines. The parry uses a simulated sword driven by timing and distance. This is a visual test, with no AI, damage or hit resolution against a real opponent yet.
- **Playback checks.** 30 single-target cases, 12 marks in the linked routine, 22 RGBA images from two-way scrubbing and a check of pressing A1 → A2. The mark-counting logic is checked at 30/60/120 Hz. p95 measured over 84 frames at 1280×720 in headless Chrome with pixel readback. The numbers only represent the test scene on the machine recorded in runtime.json.
- All videos are silent. The standalone version still runs on its own after the Studio integration.

## Updating the Studio data

After building and re-checking the GLB, run the commands below from the repo root. The export step overwrites **motion.bin.gz**, which is tracked in git. Do not copy the GLB to public. The default test uses only the integrated data. Turn on CHECK_TRACE when you have a freshly built trace.json, to compare the sword tip in every played frame with the standalone version.

```powershell
node projects/studio-demo/pipelines/hiyuki-combat/studio.mjs
node node_modules/typescript/bin/tsc --noEmit
$env:CHECK_TRACE = "1"
$env:SHOTS = "work/hiyuki-combat"
$env:LOCK_EXCLUSIVE = '1'
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node projects/studio-demo/tests/browser/hiyuki-combat.mjs
& 'C:/Program Files/Git/bin/bash.exe' tools/test/queued.sh node projects/studio-demo/tests/browser/hiyuki-twin.mjs
```
