# Showcase trailer

`npm run trailer` renders a 35-second, 60 fps trailer frame by frame into `exports/`. **It overwrites the files there, and an unknown option starts a full render**, so do not run it to see what it does. The user has not asked for a new render.

| File | What |
| --- | --- |
| `wuwa_threejs_16x9_clean.mp4` | 2560×1440 master |
| `wuwa_threejs_16x9_hook.mp4` | The same, with an intro badge |
| `wuwa_threejs_9x16_reels.mp4` | 1080×1920, rendered natively in portrait |
| `showcase_audio.wav` | The soundtrack, rendered offline |

Needs `ffmpeg` and `ffprobe` on PATH, and Google Chrome.

- **Capture mode** (`?showcase=1&ratio=16x9` or `9x16`, `src/showcase.ts`): the page does not run itself. Wait for `window.__showcaseReady`, then each `window.__stepFrame(1 / 60)` advances one frame. Randomness is seeded and nothing reads the wall clock, so two runs give the same film.
- **Choreography**: the `steps` list in `src/showcase.ts` is a timed list of key presses. It uses Rin's classic kit and original body.
- **Sound**: cues are logged against the video clock, and `renderCues()` in `src/sound.ts` replays the log offline. It has no reverb send.
- **Script** (`scripts/render-trailer.mjs`): options are described at the top of the file. For a safe look, `--dry` captures nothing and `--stills DIR --every N` writes JPEGs instead of video.
