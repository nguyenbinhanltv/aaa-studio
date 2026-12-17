# Rin · procedural screen-space study

The offline renderer needs only index.html. It contains Three.js, generated geometric animation keys and GLSL. Space plays or pauses. Left and right arrows step the 60 Hz timeline. No videos, source textures, lighting plates, network fetches or game files are needed at playback. The older mixed-mode preview is superseded. Its extract.py utility is unused.

## Rebuild from the supplied clip

Use Node with Three.js r180, esbuild, playwright-core, Chrome, FFmpeg, Python, NumPy and OpenCV. Run from the repository root. The input must match rin1.mp4 (1920 × 1080, constant 60 Hz, 5773 frames).

~~~powershell
python tools/rin-vfx/analyze.py C:/Users/PC/Downloads/rin1.mp4 work/rin-pure
node tools/rin-vfx/build.mjs work/rin-pure
node tools/rin-vfx/test.mjs work/rin-pure
node tools/rin-vfx/reel.mjs work/rin-pure C:/Users/PC/Downloads/rin1.mp4 --full
python tools/rin-vfx/measure.py work/rin-pure
~~~

The original path in the reel command is only used by FFmpeg for the left-hand view after rendering. Omit the path for a standalone render. Without --full the reel uses ten 90-frame excerpts beginning at 18.75, 23, 31.9, 37, 44.6, 63, 71.25, 75, 82.4 and 89.85 seconds. To compare against the first version, optionally append the path to its 900-frame shader.mp4 to the measure command.

## Data and editing

- analysis.csv records one row per frame. The analyzer measures luminance and applies a manually marked shot schedule. Title, idle and selected face shots are excluded from geometry fitting. It searches the remaining shots for chromatic and high-contrast ridges on a 640 × 360 grid. A fixed HUD exclusion can omit legitimate motion. Enemy glints, costumes and scenery can also be misclassified.
- motion.json contains five sparse lists per eligible frame. These are oriented burst axes, stroke lengths and widths, edge segments, spark positions and quadratic curves. Coordinates use a top-left origin. Palette IDs choose authored violet, rose, gold or ice. These geometric keys carry no image data. They are specific to this camera.
- brushes.js instantiates quads and computes all coverage, color, noise, filaments and star shapes analytically. Adjacent frames provide a short temporal filter. Local accents are timed separately. effects.js supplies continuous sweeps and shards under the 126 hand-authored cue markers in cues.js. Those markers describe visible accents, not confirmed hits.
- To use the procedural sequence, import createStudy from brushes.js with parsed motion.json. Add its mesh to an orthographic scene with left 0, right 1600, top 0, bottom 900, camera Z 2000. Call update(seconds) before rendering over black. Remove the group and dispose() when finished. For new gameplay moves createEffects() can take custom cues without the recorded geometry. Character attachment, occlusion and combat events require separate integration.
- review.csv compares render center to the estimated reference center. The render is downsampled to 160 × 90 with a 16-code-value gray floor. Distances are reported in 640 × 360 units. Frames below 1000 weighted reference pixels are excluded from summary statistics. Baseline figures use the intersection of measurable frames in the two reels. This is an alignment diagnostic using the same source as the fit. It cannot measure pixel identity, artistic quality or device performance.
