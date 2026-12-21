# HIYUKI · Lôi Giáng

A standalone Three.js build on the HIYUKI rig (SHA-256 starting with 06C131C7D3E6). The film is 416 frames long at 60 Hz. Frame 0 matches F2044 of Student 10, and frame 415 matches F2459. Source data and notes are in the [analysis](../../../../docs/research/hiyuki-references.md). The motion is hand-authored. The film's footage is not used as an overlay in the 3D scene.

| Frames | Action | Sound and visual cues |
|---|---|---|
| 0–67 | Raise the sword, open the stance | Electricity from the floor, charge pulse at 45–46 |
| 68–127 | Upward slash, return the sword, pull back | 91, 105, 119. Bolt directions split off from the band that clings to the blade |
| 128–190 | Spin one full turn, low sweep, load the legs | 154 and 162. Left foot locked from 161, right foot from 163 |
| 191–220 | Jump, raise the sword overhead | Electricity in four directions, star flash at 215 |
| 221–237 | Downward cut, hit the ground and load the hips | Contact at 231. Dry metal pulse and shoe sound |
| 238–283 | Hold the pose after the impact | Big thunder at 238, a stray branch at 245 and falling rocks |
| 284–415 | Step back, sheathe, return to guard | Smoke clears, leftover electricity dies out, the ground mark stays |

Uses the two-hand solver and the packager from Lôi Trảm. The GLB holds the character, scabbard, sword, motion and facial expressions. A hold key at 416 is there for interpolation. The katana_gripR bone is the root; the blade tip is 0.794 m from the root along local +Y. The scene samples after the bones update. The lightning column sits in front of the contact point along the +Z forward axis, offset toward the camera. Rock fragments, the ground groove and the column do not follow the feet during recovery. In this preview it is a ground-strike move, with no hit rules, move cancelling or Studio integration yet.

## Exporting from the root folder

You need the analysis files Student10.wav, cues.json and reference.mp4 in work/vfx-ref/hiyuki/student10, the [Foley CC0](../../../../LICENSES/foley.md) sound bank, Python with NumPy and SciPy, Chrome, FFmpeg and ffprobe. The commands open no HTTP port. Headless Chrome is always muted.

~~~powershell
$s = 'projects/studio-demo/pipelines/hiyuki-loi-giang'
New-Item -ItemType Directory -Force work/vfx-ref/hiyuki/loi-giang
node projects/studio-demo/pipelines/hiyuki-lightning/bake.mjs "$s/score.mjs"
python "$s/mix.py"
node "$s/render.mjs" film 960 test
node "$s/render.mjs" film 1920 movie
node "$s/render.mjs" wide 1280 movie
node "$s/render.mjs" clean 1280 movie
python "$s/review.py"
~~~

Output files go to work/vfx-ref/hiyuki/loi-giang. film.mp4 uses a close camera that follows the motion. wide.mp4 keeps a far angle like the reference film and adjusts the light bloom and the size of the electric ring for the wide frame. compare.mp4 puts the source on the left and the wide angle on the right. clean.mp4 uses the film camera, drops the effects and keeps the sound. half.mp4 plays both picture and sound slowed to 30 Hz, so the pitch drops one octave. The original audio is silent. The mix uses the analysis's sound design and recorded layers, with no voice.

To check it, look at frames 91, 162, 205, 231, 238, 245. The main risks are the big flash hiding the character in a few frames and smoke cutting into the arena floor. The test command checks scrubbing backward. review.py checks foot locks, sword distance, grip error, frame count, duration, decoding, repeated frames and white peaks. Film export time does not represent speed in a fight.
