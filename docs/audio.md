# Audio

Every sound effect is computed from code. The only audio files are the four music tracks in `public/assets/bgm/`. This is the user's decision: do not add recorded effects.

- **Where.** `src/audio/dsp.ts` is the toolkit and `src/audio/sfxSynth.ts` the sounds. `src/audio/sfxSynth.worker.ts` renders them in a worker while the game loads; if a worker cannot start, the engine does the same work in slices. `src/audio/combatAudioEngine.ts` plays them. `src/sound.ts` and `src/formsfx.ts` are the calls the game uses. Kaede's are in `src/kaedesfx.ts`.
- **How a sound is built.** Stereo, 48 kHz, in layers: transient, body, tail, sub. Metal, glass and stone are banks of decaying resonators (`modal`) with detuned twins. Air is filtered noise that follows the blade. The guqin is a plucked-string loop with a movable delay. Left and right differ, but fold to mono cleanly.
- **Levels.** The `LOUD` table at the top of `sfxSynth.ts` is the mix: it sets the loudness of each sound's loudest 100 ms. Slot gains in `combatAudioSlots.ts` apply on top.
- **Reverb.** One convolver for all effects; `REVERB` in the engine picks a send level per slot. It returns into the SFX bus, so the SFX slider scales it.
- **Music.** Decoding starts at load. A slot with no file gets a small synthesized loop. The four tracks cross-fade, which is why they are decoded in full.

## Listening without the game

```sh
node tools/audio/render-sfx.mjs
python tools/audio/spectro.py
node tools/audio/check-runtime.mjs <build folder>
```

The first writes every sound to `work/audio-preview/` with an `index.html` to play them, and prints length, peak, loudness and left/right correlation. The second draws spectrograms. The third checks in muted Chrome that the worker runs, that only music files are fetched, and that a played sound reaches the bus and the reverb.

Agents verify by measurement; the user judges by ear. The game must stay silent while testing: see [AGENTS.md](../AGENTS.md).
