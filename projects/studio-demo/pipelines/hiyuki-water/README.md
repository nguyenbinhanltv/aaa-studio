# Hiyuki · Thủy Trảm R2

The first 18 seconds of Water Slash (sWmOa9It3bs), 60 frames per second. This set runs on its own and leaves the Lightning version and the Studio unchanged.

## Sections worth watching at 0.25× speed

- F295–342. Shift the shoulder axis, raise the knee, turn the wrist, then sweep low before pulling the water up to the left.
- F515–560. Join an S-shaped water path across two glides. The flash leads the impacts at F527 and F551.
- F576–636. Bend one knee, lean back, hold the sword tip angled down and left. Three water streams gather at the hilt and flash at F609.
- F637–715. Turn through an upside-down pose, wind two water rings over two beats. Water hits the floor at F653. The sword sweeps left at F656. A water column rises, then breaks into drops and mist.
- F865–960. Lower the wrist along a curve, bring the sword to eye level, flip the blade and return to rest.

Keep R1's sound and voice tracks. The original angle uses points measured from the 1280 × 720 video to compute the camera position. The r2_bright_error column in frames.csv measures the total absolute difference between two bright-area masks (green channel above 173, 288 × 162 image, Gaussian blur). The r1_bright_error column exists only while the R1 version is still around. The metric is affected by costume and lighting. Depth, motion-blurred sections and blade direction while hidden are estimates. The procedural water particles have sharper outlines than the source.

## Watching and listening

- Open cinema.mp4 to watch the whole scene with Kohaku's voice. profile.mp4 uses an angle close to the original video. Water-SFX.mp4 keeps the same picture and drops the voice. side.mp4 is a close-up without water or opponents.
- Unzip and open Hiyuki.html in Chrome or Edge with WebGL 2 support. Click **Bật tiếng** (sound on), then **Phát** (play). The space bar plays or pauses. Use ← and → to step one frame. There are five camera angles, three speeds and toggle buttons for water, opponents and voice.
- Kohaku.wav joins the three lines for listening. To edit a film, use audio/mix.wav or the tracks audio/kohaku.wav and audio/sfx.wav, which all start at frame 0. The mix ducks the effects under the voice automatically. The remaining WAV files are 29 effects and three separate lines. audio/cues.json records the start mark, length, voice version and translation. The voice offsets are in samples at 48 kHz.
- Hiyuki-Water.glb has the character, sword, scabbard, facial expressions, one Hiyuki_Water clip and five consecutive sections. The reader needs EXT_texture_webp support. The motion moves the whole character through the scene. Water, opponents, camera and sound are handled separately by the viewer.

| Section | Frames | Motion |
| --- | --- | --- |
| WS01 | 0–294 | Gather water onto the sword |
| WS02 | 295–494 | Spring jump, circular slash, drop low |
| WS03 | 495–575 | Glide and change direction, slashes at 529 and 555 |
| WS04 | 576–835 | High jump, flip at 643, strike down at 656 |
| WS05 | 836–1079 | Spin the sword, settle the stance |

MediaPipe estimates body lean, shoulders and leg bend from a single camera angle. The sword trajectory, the movement path, the parts hidden in the water and the airborne motion are hand-authored with foot locks and IK. Four opponents in training armor stand in for the original targets. The camera and the water are rebuilt approximately. frames.csv compares picture change and bright area for each pair of frames and does not measure absolute pose match. The comparison version contains the reference video and is kept only on this machine, outside the ZIP.

## Local Kohaku voice

Codex → MCP aivis_local over stdio → AivisSpeech Engine 1.3.1 at 127.0.0.1 → WAV → mixing and mouth-open track. kohaku.py calls engine_status, list_voices and render_take through pipelines/voice/aivis/server.py. It uses コハク 1.1.0, ノーマル, ID 1878365376. The engine does not need to run for viewing. New recordings go to work/voice/hiyuki/water_slash. The source set does not include voice weights.

| Voiced frames | Line | Meaning |
| --- | --- | --- |
| 120–211 | 水よ、刃となれ。 | Water, become a blade. |
| 450–484 | 斬り裂け！ | Cut through! |
| 594–632 | 弾けろ！ | Burst! |

Mouth opening follows the voice volume and does not yet separate phonemes. Turning Kohaku off in the viewer only changes the sound track; the expressions stay in the GLB.

## Rebuilding in the source project

Run PowerShell in the project root folder. You need the assets HIYUKI.glb, katana.glb and saya.glb in public/assets/hiyuki, the three, esbuild and playwright-core packages, Chrome, FFmpeg with NVENC and the existing Python environment. If you use the ZIP, copy source/tools to tools, and motion.json and mouth.json from source together with the audio folder into work/hiyuki-water/r2. Reusing these files lets you skip the motion capture and voice generation steps.

```powershell
$d = 'work/hiyuki-water/r2'
$s = 'projects/studio-demo/pipelines/hiyuki-water'
$py = 'D:/METAGRIT/.venvs/mocap/Scripts/python.exe'
New-Item -ItemType Directory -Force $d | Out-Null
# Optional: capture the motion again from the 1280 × 720 copy, at exactly 60 frames per second.
$video = (Get-Item "$HOME/Downloads/*sWmOa9It3bs*.mp4").FullName
ffmpeg -y -i $video -vf scale=1280:720 -frames:v 1140 -an -c:v h264_nvenc -cq 15 -preset p3 "$d/original.mp4"
Push-Location $d
try { & $py -X utf8 ../../../projects/studio-demo/pipelines/hiyuki-water/track.py original.mp4 } finally { Pop-Location }

# Optional: regenerate the voice lines and the mix while AivisSpeech is open.
& work/voice/.venv/Scripts/python.exe -X utf8 "$s/kohaku.py"
& $py -X utf8 "$s/mix.py"

node "$s/bake.mjs"
node "$s/verify.mjs"
node "$s/render.mjs" ui cinema 1440
foreach ($view in 'cinema','profile','side') { node "$s/render.mjs" movie $view 1920 }
ffmpeg -y -i "$d/cinema.mp4" -i "$d/audio/sfx.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -movflags +faststart "$d/Water-SFX.mp4"

# Compare on this machine when original.mp4 and profile.mp4 are present.
& $py -X utf8 "$s/review.py"
node "$s/render.mjs" review profile 1440
```

In So-sanh.html, turn on VFX to see the water too. By default it opens at 0.5× speed and shows both scenes with water. Untick VFX to inspect the pose. The viewer's check commands run hidden Chrome with sound muted.
