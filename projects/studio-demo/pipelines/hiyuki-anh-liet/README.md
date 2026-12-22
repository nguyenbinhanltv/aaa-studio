# HIYUKI · Ảnh Liệt R1

A standalone Three.js scene using the HIYUKI rig (SHA-256 starting with 06C131C7D3E6). The reference is [Student 10](../../../../docs/research/hiyuki-references.md), section F0–450, 60 Hz. The two camera angles use the same motion. The film version follows HIYUKI closely, and the wide version holds the source's wide shot. There are many fast flashes.

## Action timing

| Frames | Animation | Effects and sound |
|---|---|---|
| 0–75 | Sword guard, light breathing, then weight shifts onto the back foot | Steady camera, small cloth sounds |
| 76–134 | Lower the stance, raise both hands, build momentum | A violet ring draws in to the body, with a charge sound |
| 135–165 | Fire through the sword tip, then pull the hands back | The projectile reaches the armor at F144, star at F150, pulse comes back at F165 |
| 166–194 | Load the knees, then dash straight in | Smoke at the starting point and radial blur |
| 195–240 | Six shoulder turns over two gliding spins | F195, 204, 212, 221, 231, 240. Each beat has a lead-in wind, metal and an impact sound |
| 241–285 | Flick cut at F248, draw the legs in, raise the sword and hold in the air | The pink band cuts off, black crack lines linger, the background sound drops |
| 286–317 | Two-hand downward cut with bent knees, the armor is pushed back | Ground contact at F288, big flash at F290, the column breaks and rocks fly |
| 318–450 | Regain balance, step back, return to guard | Debris falls, smoke thins out, a burn mark remains |

The opponent's body is on the +Z axis, 10.5 m away. The glide path is applied after IK is solved. The sword tip is taken at +Y 0.794 m in the katana_gripR frame after the pose updates. Some layers follow the real trajectory, the column and dust use arena coordinates, and the six long cracks use screen coordinates. Each layer can be recomputed when scrubbing. The opponent is a jointed suit of armor built separately to show reactions. The motion and trajectories are hand-authored. Floor color, dust branches, ring size and the camera are adjusted for the new scene.

The GLB has the character, sword, scabbard, expressions and one Hiyuki_Anh_Liet clip. A key at 451 is there for interpolation. The scene, the opponent and the VFX are built in Three.js. SFX use the research's synthesized sound and [Foley CC0](../../../../LICENSES/foley.md). There is no voice. Not yet integrated into the Studio; no hit or cancel rules are set yet.

## Rebuilding

Run in the root folder. You need the project's Node environment, Chrome, Python with NumPy and SciPy, FFmpeg, ffprobe, the Foley bank, and the files Student10.wav, cues.json, reference.mp4 in work/vfx-ref/hiyuki/student10.

~~~powershell
$s = 'projects/studio-demo/pipelines/hiyuki-anh-liet'
$r = 'projects/studio-demo/pipelines/hiyuki-loi-giang/render.mjs'
New-Item -ItemType Directory -Force work/vfx-ref/hiyuki/anh-liet
node projects/studio-demo/pipelines/hiyuki-lightning/bake.mjs "$s/score.mjs"
python "$s/mix.py"
node $r film 960 test "$s/score.mjs"
node $r film 1920 movie "$s/score.mjs"
node $r wide 1280 movie "$s/score.mjs"
node $r clean 1280 movie "$s/score.mjs"
python "$s/review.py"
~~~

The previews are in work/vfx-ref/hiyuki/anh-liet. compare.mp4 puts the source on the left and HIYUKI on the right. half.mp4 plays both picture and sound slowed down, so the pitch drops one octave. clean.mp4 keeps the film angle, the sound and the armor's reactions, and turns off the sword effect set and the crack post-processing. The test task compares pixels after scrubbing. review.py measures foot locks, sword direction and reach, hand joints, frame count, duration, light peaks and audio offset after encoding. These checks are only for the preview.
