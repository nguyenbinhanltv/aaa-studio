# HIYUKI · Hỏa Luân R1

A standalone Three.js preview. The opening part of Hỏa Luân in [Student 10](../../../../docs/research/hiyuki-references.md) runs from F1537 to the end of F1787 at 60 fps. Frame 0 below matches F1537. The scene has fast flashes.

| Frames | Motion and contact points | Effects and sound |
|---|---|---|
| 0–20 | Spring backward, roll the body one turn, the sword passes overhead | Two separate flame trails, an air-draw sound and a cut |
| 21–31 | Feet land behind, knees drop, the sword comes in close to the hip | Ash and dust at the starting point, flame gathers at the hands |
| 32–67 | Two forward spins over a distance of 6.06 m | A tilted flame ring clings to the hips, the sword trail follows the hand joint, wind sweeps from left to right |
| 68–84 | Left foot plants, the sword touches close to the floor at F68, right foot lands at F72 | Flash from the sword tip, rock breaks at F72, a fire pillar and a shockwave spreading out at F79 |
| 85–164 | Compress the body, lift the sword off the floor, step back | Rock fragments fall, embers rise and coals crackle |
| 165–250 | Hold guard, breathe lightly | The crack cools down, burn marks stay on the floor |

The GLB has the HIYUKI rig (source SHA-256 starting with 06C131C7D3E6), the sword, the scabbard and the Hiyuki_Hoa_Luan clip with an end key for interpolation. The motion is hand-authored. The flip around the hips is applied after the legs and both arms are solved. The sword tip is at +Y 0.794 m in the katana_gripR frame. The explosion center is taken from that position at F68 and projected onto the arena floor. The flame ring, bolts and debris are rebuilt frame by frame in the 3D world. Camera, ground shader, bloom and radial blur are in the Three.js scene. The scene loads only the GLB and needs no source video to run.

The reference source has a silent audio track. The two builds use the research's synthesized sound and [Foley CC0](../../../../LICENSES/foley.md). A stresses wind from the first pass. B joins the opening with the repeat pass and boosts the impact and the rock break. Both share the same contact marks, with no voice. Each frame equals 800 samples at 48 kHz. B is the video's default. Not yet in the Studio; move cancelling and the cost of running many effects at once in the game are not yet tested.

## Rebuilding in the root folder

You need Node and the project dependencies, Chrome, Python with NumPy and SciPy, FFmpeg, ffprobe, the Foley bank and the research files Student10.wav, cues.json, reference.mp4 in work/vfx-ref/hiyuki/student10.

~~~powershell
$s = 'projects/studio-demo/pipelines/hiyuki-hoa-luan'
$r = 'projects/studio-demo/pipelines/hiyuki-loi-giang/render.mjs'
New-Item -ItemType Directory -Force work/vfx-ref/hiyuki/hoa-luan
node projects/studio-demo/pipelines/hiyuki-lightning/bake.mjs "$s/score.mjs"
python "$s/mix.py"
node $r film 960 test "$s/score.mjs"
node $r wide 960 test "$s/score.mjs"
node $r film 1920 movie "$s/score.mjs"
node $r wide 1280 movie "$s/score.mjs"
node $r clean 1280 movie "$s/score.mjs"
python "$s/review.py"
~~~

Results are in work/vfx-ref/hiyuki/hoa-luan. film and film-A use the same picture stream. wide and compare keep the wide camera, with the source on the left of the comparison. clean keeps the film camera and turns off the effects. half plays each frame at 30 fps, and the sound is also stretched to twice the length.
