# Hiyuki · Five Twin sword sets

Each package holds one move. Unzip it and open **Hiyuki.html** in Chrome with WebGL 2. The page runs locally and is muted by default. Click **Bật tiếng** (sound on) to listen, **Space** to play or pause, **←** and **→** to step one frame. Choose a sub-section, one of five camera angles and a speed of 1×, 0.5× or 0.25×. Untick **VFX** to see the hands and the sword tip. Untick **Kohaku** to hear only the effects.

| Package | Source frames at 60 fps | Sub-sections | SFX events | Voice lines |
| --- | --- | --- | ---: | --- |
| Hồng Tinh · unity | 0–424 | U01–U12 | 36 | 見切った。 / 終わりね。 |
| Ngọc Liệt · jade | 146–1137 | J01–J11 | 45 | 風よ、集え。 / 砕け。 / 静かに眠れ。 |

Ngọc Liệt uses the main pass. The repeat and slow-motion passes are for reference. Frame 0 of the clip matches the first frame of the source range. The two original films have no sound. The Japanese voice is generated on this machine through MCP and AivisSpeech, コハク 1.1.0, ノーマル 1878365376. Mouth motion follows the voice amplitude.

## Hồng Tinh and Ngọc Liệt: files in the package

- **cinema.mp4** is the version with camera motion and full sound. **profile.mp4** uses the comparison angle. **side.mp4** shows the motion from the side with VFX off. **SFX.mp4** uses the cinematic angle and drops the voice.
- **Hiyuki.glb** has the continuous clip first, the sub-sections, the character, the katana, the scabbard and facial motion. Use a reader that supports EXT_texture_webp. Shaders, arena, camera and sound live in the viewer and its separate source code. Run only one clip on the same skeleton at a time.
- **audio/** holds the separate sounds plus three 48 kHz stereo files of the same length: mix.wav, sfx.wav and kohaku.wav. Align them with audio/cues.json at 800 samples per frame from the start of the clip. **Kohaku.wav** in the main folder is for listening.
- In the workspace, open **So-sanh.html** next to Hiyuki.html or watch **compare.mp4**. These two files use footage from the video the user supplied and are kept only on this machine.

## Reading the comparison results

MediaPipe Pose Landmarker Heavy extracts landmarks from the original video. Body motion, sword direction, jump distance and landing are adjusted with keyframes and IK on the Hiyuki rig. When the hands or the blade are hidden, the pose is an estimate. There are differences in body shape, trail width, light centers and particle density, especially the Hồng Tinh light sphere at F196 and the Ngọc Liệt flare at F729.

In **analysis/**, frames.csv pairs each frame of the comparison angle with a downscaled copy of the source film. It counts bright areas and colored areas, measures the change from the previous frame and the center of the bright area on a 240 × 135 grid. The grip and tip columns are Hiyuki's 3D coordinates. peaks.csv measures the timing difference of the largest bright area in each window. A positive delta means the build is later. Hồng Tinh is one frame late at F209. Ngọc Liệt is one frame late at F385 and F424, and one frame early at F652. These numbers only measure visual timing. A sword-tip error under 5% of the character's height across the whole film has not been verified.

checks.txt records the GLB checks, foot slip, distance to the head and the difference between the continuous clip and the sub-sections. playback.log checks the state of the two effect sets running together while scrubbing, cancelling and looping at 30, 60 and 120 Hz. perf.json measures the render time of one standalone 1080p scene in headless Chrome on the export machine, in ms. Not yet measured in the Studio or with the game's collision logic.

## In the Studio

Go to **Hoạt ảnh** (animation) and choose **HIYUKI**. Each set's continuous clip is in the **Tuyết Mai · Kiếm** (sword) group, and the sub-sections (U01–U12, J01–J11, D01–D12, N01–N10, L01–L13) are in the **Tuyết Mai · <set name>** group. See also the [HIYUKI page](../../../../docs/production/character/hiyuki.md). Scrub or click a mark on the timeline to see a pose. Both clips use 60 frames per second. You can orbit, zoom, slow down and loop. Turn sound on in the top bar to hear both the effects and the voice lines through the SFX channel.

The Studio uses the existing HIYUKI rig directly. Each set uses one compressed motion file, one MP3 mix and the same VFX code as the viewer. The Studio version from commit `7e8d26c` uses VOICEVOX Kyushu Sora and realigned mouth shapes. The standalone packages above keep the Kohaku voice. At the full-body angle, the camera is raised to show the light trails on the dark floor. Switching to another clip restores the old arena. The Studio needs the local character file as before.

To update after changing the motion or the mix, prepare the mixes and mouth data following the [VOICEVOX process](../../../../pipelines/voice/voicevox/README.md), then run `node projects/studio-demo/pipelines/hiyuki-twin/studio.mjs` from the repo root to update the data in projects/studio-demo/content/characters/hiyuki-twin. Run `node projects/studio-demo/tests/browser/hiyuki-twin.mjs` to check on a temporary dev server, or also pass a build folder path to check the packaged build.

## Rebuilding in the repo

The code is in projects/studio-demo/pipelines/hiyuki-twin. The copy in source/ keeps the matching tools/ structure. You need the repo's Node packages, Chrome, FFmpeg with NVENC and ffprobe, a mocap environment with MediaPipe, OpenCV, NumPy, SciPy, and D:/METAGRIT/.venvs/pose_landmarker_heavy.task. Use the files HIYUKI.glb, katana.glb, saya.glb in public/assets/hiyuki. Start a local AivisSpeech with Kohaku and use the Python environment of the MCP bridge.

Run in PowerShell at the repo root. Set $kit to unity or jade and $inputMovie to the full path of the correct 60 fps source film. The comparison needs the whole film, including the opening.

```powershell
$s = 'projects/studio-demo/pipelines/hiyuki-twin'
$d = "work/hiyuki-twin/$kit"
$py = 'D:/METAGRIT/.venvs/mocap/Scripts/python.exe'
$voice = 'work/voice/.venv/Scripts/python.exe'
New-Item -ItemType Directory -Force work/hiyuki-katana-study
ffmpeg -i $inputMovie -vf scale=960:540 -c:v h264_nvenc -cq 16 -preset p2 -an "work/hiyuki-katana-study/$kit.mp4"
& $py -X utf8 "$s/track.py" $kit $inputMovie
& $voice -X utf8 "$s/kohaku.py" $kit
& $py -X utf8 "$s/mix.py" $kit
node "$s/bake.mjs" $kit
node "$s/verify.mjs" $kit > "$d/checks.txt"
node "$s/playback.mjs" $kit > "$d/playback.log"
& "$s/export.ps1" $kit
```

After building both sets, run `& $py -X utf8 "$s/bundle.py"` to check the video and sound and pack the two ZIP packages in work/hiyuki-twin.

## Tử Đoạn, Hồng Nguyệt and Tinh Liên

The three packages violet, moon and star use the same viewer. Open **Hiyuki.html** from the package's root folder. **cinema.mp4** has the cinematic camera, **profile.mp4** uses the comparison angle. The offline version of Hồng Nguyệt uses V01. The packages have fast flashes, especially Tử Đoạn F198–207 and Tinh Liên F153–169.

| Package | Clip | Sub-sections | Original frames of the main pass | Frames at 60 fps |
| --- | --- | --- | --- | ---: |
| Tử Đoạn · violet | Hiyuki_Violet | D01–D12 | MMSEi_SnSlQ · 0–359 | 360 |
| Hồng Nguyệt · moon | Hiyuki_Moon | N01–N10 | nYz4OSqgwFs · 0–124 (30 fps) | 250 |
| Tinh Liên · star | Hiyuki_Star | L01–L13 | aMqSlPjJdoM · 0–339 | 340 |

- **Hiyuki.glb** holds the character, sword, scabbard, the continuous clip, each sub-section and the expressions. The Three.js effects and the sound are outside the GLB.
- **audio/** has three voice lines, the voice alone, the effects alone, a 48 kHz stereo mix and the playback schedule `audio/cues.json`. The voice is **VOICEVOX:九州そら** · ノーマル · 16, rendered ahead of time on this machine. Keep the credit when using it.
- **checks.txt** checks the GLB, the sword grip points, the standing foot and the sword-tip path of each section. **frames.csv** pairs each source frame with the built frame; **peaks.csv** measures the timing offset of the largest bright area in each window (the `delta60` column is in 60 fps frames). Source analysis: [reference videos](../../../../docs/research/hiyuki-references.md).

Rebuild from the repo root with Node, Chrome, FFmpeg with NVENC and a Python environment with MediaPipe, NumPy, SciPy, OpenCV. Put the three source MP4s in Downloads, point the POSE_TASK variable at the Heavy model and run VOICEVOX locally on port 50021. If the analysis data and Foley are already in `work/hiyuki-slash-study`, skip the first two commands.

```powershell
$s = "projects/studio-demo/pipelines/hiyuki-twin"
python "$s/slash_pose.py"
python "$s/slash_foley.py"
foreach ($k in "violet","moon","star") {
  $dir = "work/hiyuki-twin/$k"
  python "$s/score.py" $k
  node "$s/bake.mjs" $k
  node "$s/verify.mjs" $k > "$dir/checks.txt"
  node "$s/playback.mjs" $k > "$dir/playback.log"
  node "$s/studio.mjs" $k
  node "$s/render.mjs" $k movie profile 1920
  python "$s/compare.py" $k --video
  node "$s/render.mjs" $k review profile 1440 > "$dir/review.log"
  node "$s/render.mjs" $k movie cinema 1920
  node "$s/render.mjs" $k ui cinema 1440 > "$dir/ui.log"
}
node projects/studio-demo/tests/browser/hiyuki-twin.mjs
python "$s/release.py"
```

`release.py` packs each set into `Hiyuki-<tên>.zip` in work/hiyuki-twin, with this README as the package's README. To make a video comparing the previous and the new version, run `python projects/studio-demo/pipelines/hiyuki-twin/revision.py` after exporting all three sets; the command reads the previous versions from `work/hiyuki-twin/refine/<bộ>`.
