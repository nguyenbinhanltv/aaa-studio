# Twin Casts

Open Twin-Casts.html in Chrome or Edge with WebGL 2. Both scenes and their synthesized sounds are embedded. Click Enable SFX. Drag to orbit, scroll to zoom, press C to reset the view, Space to pause, R to replay, M to toggle sound and the arrow keys to step frames. Each scene loops over 192 frames at 24 fps.

The real-time effects are character-free reconstructions. Camera depth, particle paths, flame shapes and surfaces are estimated from a single view. The default camera targets the original framing at 1280 × 720. Lens effects are screen-space.

- The 3D videos show the procedural effects with new synthesized stereo sound.
- The 1to1 videos retain the supplied video streams, including their characters. New sound plays by default. The second audio track holds the original mix.
- The comparison videos show the reference on the left and the recreation on the right.
- The WAV files contain the new sound alone at 48 kHz.

## Rebuild from the project root

Use Node.js with the project dependencies including Three.js, esbuild and playwright-core, plus installed Chrome and FFmpeg.

```powershell
node pipelines/twin-casts/export.mjs render
./pipelines/twin-casts/compare.ps1 -References "$HOME/Downloads"
```

Output goes to work/twin-casts. Omit render for viewer, WAV and silent headless smoke tests only. The comparison script expects crystal-prism-slash.mp4 and crimson-starburst-leap.mp4 and verifies video stream hashes after remuxing.
