# Hiyuki · Lôi Trảm · R3

Open Hiyuki.html directly in Chrome or Edge with WebGL2. Press **Phát** (play) or the space bar. Sound plays only after you choose **Bật tiếng** (sound on). The slider lets you view each frame. Use ← and → to pause and step one frame. There are six camera angles, three speeds and a choice of each section. With **Bia** (target) off, only the swing and charge sounds remain. With VFX off, the picture switches to the clean animation. The demo runs on its own and leaves the Studio unchanged.

- cinema.mp4 is the 1080p60 cinematic version with sound.
- side.mp4 is a fixed side angle with sound and VFX off, for checking the motion.
- Hiyuki-Lightning.glb has the character, the katana in the right hand, the scabbard at the left hip, expressions and motion. Use a reader that supports EXT_texture_webp. The effects, scene, target and sound live in the Three.js viewer.
- audio/ has the mix hiyuki-lightning.wav, two layers swing-only and contact-only, each sound on its own and the cues.json table. All of it is synthesized 48 kHz stereo sound.

| Clip | Source frames at 60 Hz | Hit marks | Motion |
|---|---|---|---|
| Hiyuki_Lightning | 0–325 | 38, 58, 80, 104, 130, 158 | The whole combo |
| LT01 | 0–50 | 38 | Drop low, then slash upward |
| LT02 | 51–93 | 58, 80 | Horizontal slash, pivot and first spring spin |
| LT03 | 94–144 | 104, 130 | Lower the stance, second spring spin, then a high jump |
| LT04 | 145–325 | 158 | Tuck the knee, two-hand downward cut, land and turn the sword back to guard |

The sections have an extra end key equal to the start of the next section, for interpolation. Hip position follows the arena and is not added again when sections are joined. The hit marks are presentation marks. The target is an object animated over time. No combat rules are attached yet.

## Motion

Hiyuki holds the hilt with both hands while spinning. After the horizontal cut, she pivots, springs low twice and drops her center of gravity before launching. She keeps spinning in the air, tucks one knee, leans back and brings the sword tip over her head. The cut hits the target at F158, two frames before her feet land. She lowers her stance, then sweeps the sword forward. The sword trail, the wind sound and the lightning beats use the same clock as the motion.

| Frames | What to watch |
|---|---|
| 58–80 | Pivot, pull the hilt down close to the knee |
| 80–104 and 104–130 | Two slashing spins, keeping the sword tip up while the body changes direction |
| 132–139 | Leave the ground, tuck the left knee and bring both hands over the head |
| 140–154 | Hold the height, lean back and turn to redirect the sword |
| 155–160 | Open the legs, slash in the air, land |
| 161–201 | Brake the momentum, then turn the sword back to a low guard |

Two local comparison versions are outside the ZIP package because they contain footage from the reference video. So-sanh.html has two camera angles and the ← → keys. compare.mp4 plays at 0.5× speed, and each source frame matches one R3 frame. The left video is cropped around the character and brightened. The right camera angle is estimated. The file source/frames.csv records 326 frames per angle, with source frames starting at 0. The light columns measure blue intensity and bright area, and change measures the average image change between two frames. They help compare timing and do not measure joint error. The last two columns measure hip height and the lift of the lower ankle in the GLB, in meters.

The two reference angles are hidden by lightning and motion blur. The spins and heights are set by hand to the observed timing. MediaPipe gives filtered body signals from the first version. The absolute 3D rotation cannot be measured from the video yet.

## Rebuilding in the project

Run from the root folder with the project's Node 24, Three.js, esbuild, playwright-core, Chrome and ffmpeg. The original inputs in public/assets/hiyuki/ are HIYUKI.glb (SHA-256 starting with 06C131C7D3E6), katana.glb and saya.glb. Do not write into that folder. Set $video to the absolute path of the supplied Lightning Slash Combo video. The video has two angles joined at frame 326, and its SHA-256 starts with FA104C70EF98.

~~~powershell
$s = 'projects/studio-demo/pipelines/hiyuki-lightning'
$d = 'work/hiyuki-lightning/r3'
New-Item -ItemType Directory -Force $d
Push-Location $d
try {
  & D:/METAGRIT/.venvs/mocap/Scripts/python.exe ../../../projects/studio-demo/pipelines/hiyuki-lightning/track.py $video
} finally { Pop-Location }
node projects/studio-demo/pipelines/audio/hiyuki-lightning.mjs
node $s/bake.mjs
node $s/verify.mjs
node $s/render.mjs test cinema 1280
node $s/render.mjs ui cinema 1440
node $s/render.mjs perf cinema 1920
node $s/render.mjs movie cinema 1920
node $s/render.mjs movie side 1920
foreach ($view in 'oblique','profile','obliqueFX','profileFX') {
  node $s/render.mjs movie $view 1920
}
& D:/METAGRIT/.venvs/mocap/Scripts/python.exe -X utf8 $s/review.py $video
node $s/render.mjs review profile 1440
~~~

If you reuse motion.json from the handoff package, put it in work/hiyuki-lightning/r3/ and skip the Python command. track.py uses a local Pose Landmarker Heavy and captures body lean, shoulder width projected onto the image, shoulder slope and the hip-to-foot distance. Each angle has 326 frames, of which 115 and 211 frames qualify for body estimation. Weak signals fade toward the hand-authored motion. score.mjs sets the timing, footsteps and sword direction. bake.mjs combines the MediaPipe signals with hand keys, solves IK and creates the hair and clothing motion. pack.mjs writes a separate GLB. Check with verify.mjs after reloading.

lightning.mjs builds the effect from the frame and the real sword trajectory. stage.mjs manages the arena and the target. viewer.mjs syncs playback, scrubbing and the sound layers. render.mjs packages the standalone HTML, exports video and runs the muted headless tests. The perf command measures render time including one pixel read after warm-up over the first 164 frames, not counting the interface or the video encoder.
