# Audio

Combat effects are synthesized from code. HIYUKI's Studio dialogue uses **VOICEVOX:九州そら** (ノーマル, 16). Iai loads a short mono WAV and triggers the line at frame 128. Hồng Tinh and Ngọc Liệt use two offline mixes with the same speaker. See the [voice recipe and credits](../tools/voice/voicevox/README.md).

- **Where.** `src/audio/dsp.ts` is the toolkit and `src/audio/sfxSynth.ts` the sounds. `src/audio/sfxSynth.worker.ts` renders them in a worker while the game loads; if a worker cannot start, the engine does the same work in slices. `src/audio/combatAudioEngine.ts` plays them. `src/sound.ts` exposes the game audio calls.
- **How a sound is built.** Stereo, 48 kHz, in layers: transient, body, tail, sub. Metal, glass and stone are banks of decaying resonators (`modal`) with detuned twins. Air is filtered noise that follows the blade. The guqin is a plucked-string loop with a movable delay. Left and right differ, but fold to mono cleanly.
- **Levels.** The `LOUD` table at the top of `sfxSynth.ts` is the mix: it sets the loudness of each sound's loudest 100 ms. Slot gains in `combatAudioSlots.ts` apply on top.
- **Reverb.** One convolver for all effects; `REVERB` in the engine picks a send level per slot. It returns into the SFX bus, so the SFX slider scales it.
- **No music.** Music playback, the music slider and the synthesized fallback loop were removed on 2026-12-19. The mix has two sliders, master and SFX; a `bgm` value saved by older builds is ignored.

## Listening without the game

```sh
node tools/audio/render-sfx.mjs
python tools/audio/spectro.py
node tools/audio/check-runtime.mjs <build folder>
```

The first writes every sound to `work/audio-preview/` with an `index.html` to play them, and prints length, peak, loudness and left/right correlation. The second draws spectrograms. The third checks in muted Chrome that the worker runs, that no audio file is fetched, and that a played sound reaches the bus and the reverb.

Agents verify by measurement; the user judges by ear. The game must stay silent while testing: see [AGENTS.md](../AGENTS.md).
