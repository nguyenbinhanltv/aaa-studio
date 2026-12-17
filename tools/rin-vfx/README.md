# Rin · isolated screen-space VFX study

Run from the repo root with Three.js r180, esbuild, playwright-core, Chrome, FFmpeg, Python with NumPy and OpenCV. Use a fresh output directory. The source recording for this study is rin1.mp4, 1920 × 1080, 5773 frames at 60 Hz.

~~~powershell
python tools/rin-vfx/extract.py C:/Users/PC/Downloads/rin1.mp4 work/rin-fx
node tools/rin-vfx/build.mjs work/rin-fx C:/Users/PC/Downloads/rin1.mp4
node tools/rin-vfx/test.mjs
node tools/rin-vfx/reel.mjs
~~~

On later builds omit the MP4 argument to retain the existing reference. Open work/rin-fx/index.html locally beside rin1.mp4 and light.mp4. The preview is muted. The CSV lists visual accents, not combat hit events. The comparison clips concatenate ten 90-frame selections starting at 18.75, 23, 31.9, 37, 44.6, 63, 71.25, 75, 82.4 and 89.85 seconds. The left pane is source footage. The right pane of code-compare.mp4 uses the procedural geometry only. In compare.mp4 the right pane also uses a chroma and luminance extraction from the source. This extraction retains some character and background detail and has missing areas around the HUD. No clean gameplay plate exists.

For standalone use, import createEffects from effects.js and cues from cues.js. Add the returned mesh to a dedicated orthographic scene with left 0, right 1600, top 0, bottom 900 and camera Z 2000. Call update(seconds, cues) before rendering. Pass an empty array to clear or a custom list with local time values to replay a subset. The preview uses a small position adjustment from the measured centroid track. Geometry itself needs no video or textures. Use dispose() and remove the mesh on teardown. The shader outputs artistic display intensities for a standalone canvas. Recalibrate color and exposure before blending into an HDR scene.

This is a view-dependent reconstruction. Screen positions and accents are hand estimated. The title, character close-ups and pauses are mostly blank in the isolated passes. No skeleton, event authority, game integration or camera reconstruction is included.
