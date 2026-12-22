# Twin Casts

Open `work/twin-casts/Twin-Casts.html` in Chrome or Edge with WebGL 2. Both scenes and their synthesized sound are already embedded. Click **Enable SFX** to listen. Drag to orbit, scroll to zoom, C resets the view, Space pauses, R replays, M toggles mute, and the arrow keys step one frame. Each scene loops 192 frames at 24 fps.

The real-time effect is a rebuild without the character. Camera depth, particle paths, flame shape and surfaces are estimated from a single view. The default camera aims to match the original 1280 × 720 frame. Lens effects are screen-space.

The output folder also has:

- **3D** video: the procedural effect with new synthesized stereo sound;
- **1to1** video: keeps the supplied picture stream unchanged, character included. The new sound plays by default, and the second audio track is the original mix;
- **compare** video: the reference on the left, the rebuild on the right;
- WAV: the new sound alone, 48 kHz.

## Rebuilding from the project root

You need Node.js with the project's dependencies (Three.js, esbuild, playwright-core), Chrome and FFmpeg.

```powershell
node projects/studio-demo/pipelines/twin-casts/export.mjs render
./projects/studio-demo/pipelines/twin-casts/compare.ps1 -References "$HOME/Downloads"
```

Output goes to `work/twin-casts`. Leave out `render` if you only need the viewer page, the WAV and the silent headless test. The compare script needs crystal-prism-slash.mp4 and crimson-starburst-leap.mp4 in the `-References` folder, and checks the hash of the picture stream after muxing.
