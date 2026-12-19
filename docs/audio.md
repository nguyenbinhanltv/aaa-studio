# Audio

Combat effects are synthesized from code. HIYUKI's Studio dialogue uses **VOICEVOX:九州そら** (ノーマル, 16). Iai loads a short mono WAV and triggers the line at frame 128. Hồng Tinh and Ngọc Liệt use two offline mixes with the same speaker. See the [voice recipe and credits](../tools/voice/voicevox/README.md).

- **Where.** `src/audio/dsp.ts` is the toolkit and `src/audio/sfxSynth.ts` the sounds. `src/audio/sfxSynth.worker.ts` renders them in a worker while the game loads. If a worker cannot start, the engine does the same work in slices. `src/audio/combatAudioEngine.ts` plays them. `src/sound.ts` exposes the game audio calls.
- **How a sound is built.** Stereo, 48 kHz, in layers: transient, body, tail, sub. Metal, glass and stone are banks of decaying resonators (`modal`) with detuned twins. Air is filtered noise that follows the blade. The guqin is a plucked-string loop with a movable delay. Left and right differ, but fold to mono cleanly.
- **Levels.** The `LOUD` table at the top of `sfxSynth.ts` is the mix: it sets the loudness of each sound's loudest 100 ms. Slot gains in `combatAudioSlots.ts` apply on top.
- **Reverb.** One convolver for all effects. `REVERB` in the engine picks a send level per slot. It returns into the SFX bus, so the SFX slider scales it.
- **No music.** Music playback, the music slider and the synthesized fallback loop were removed on 2026-12-19. The mix has two sliders, master and SFX. A `bgm` value saved by older builds is ignored.

## Listening without the game

```sh
node tools/audio/render-sfx.mjs
python tools/audio/spectro.py
node tools/audio/check-runtime.mjs <build folder>
```

The first writes every sound to `work/audio-preview/` with an `index.html` to play them, and prints length, peak, loudness and left/right correlation. The second draws spectrograms. The third checks in muted Chrome that the worker runs, that no audio file is fetched, and that a played sound reaches the bus and the reverb.

Agents verify by measurement; the user judges by ear. The game must stay silent while testing: see [AGENTS.md](../AGENTS.md).

## Procedural sound update

The [design and original measurements](audio-realism-plan.md) use commit `6f0452c` as the listening reference.

- [Foley](../src/audio/foley.ts) models the strike point, a finite contact pulse, grip damping and resonances of steel, ice, stone and the target. Three noise bands follow the moving blade. Rin has chain recoil. Xiao's floating blade forms in air. Steps draw from four buffers with separate skid and landing cues.
- The 32 public slots now generate 60 variants plus seven extras. Contact uses guard damage for weight and listener range for level, filtering and reverb. Blade speed and camera-relative direction come from tip motion. Parry owns its impact, with guard fracture 32 ms later. A short gain envelope attenuates diffuse returns and secondary effects during accents. Master, SFX and mute controls are unchanged.
- Iai has 59 cues. The player looks ahead 45 ms, stretches air with clip speed and schedules steel, target, ice and dome accents separately. It releases pending sources on pause, seek, speed change and exit. The line stays at natural pitch. Studio uses VOICEVOX:九州そら.
- For Hồng Tinh and Ngọc Liệt, the offline mixer verifies the complete mouth envelope against cached Sora takes before encoding. The commands below replace the corresponding MP3s. Use them after repackaging the motion tracks with the older Studio export script, which also writes audio. They require the original local voice cache, FFmpeg, NumPy and SciPy.

```powershell
python tools/hiyuki-twin/mix.py unity --studio
python tools/hiyuki-twin/mix.py jade --studio
```

### Repeatable checks

```powershell
node tests/audio-clock.mjs
node tools/audio/compare.mjs
node tools/audio/bench.mjs
```

The comparison tool uses muted headless Chrome, OfflineAudioContext and FFmpeg. Open the generated index.html under work/audio-plan/compare. Six blind pairs share the same attack variants and replay levels matched over three repetitions. The page also plays untrimmed mixes and dry layers. The seventh pair, 6-old-match.wav and 6-new-match.wav, is a 30-second stress scene with 20 steps and 12 swings per fighter. The JSON log includes actual scheduling times, variants, rates and gains. The benchmark alternates five renders per revision, including IR synthesis time and excluding IR memory.

### Results from the implementation run

| Check | Before | After |
|---|---:|---:|
| Heavy contact energy below 180 Hz | 85.3–85.5% | 55.5–60.5% |
| Heavy contact RMS loss with a 180 Hz high-pass | 6.7–7.3 dB | 3.4–3.7 dB |
| Decoded stereo PCM, combat | 18.1 MiB | 19.0 MiB |
| Decoded stereo PCM, Iai | 9.2 MiB | 9.6 MiB |
| Median combat synthesis in Node, five runs¹ | 1,916 ms | 1,866 ms |
| Median Iai synthesis in Node, five runs¹ | 1,129 ms | 507 ms |

¹ Measured after the block optimization, before the final Xiao draw revision. Times vary with machine load. The six new mixed scenes peaked at or below −9.3 dBTP. Iai SFX alone measured −17.3 LUFS and −1.4 dBTP. The two encoded Studio tracks both measured −3.4 dBTP. The frame-clock test uses a simulated device at 60 and 120 Hz, including 1×, ½× and ¼× playback. Its results exclude physical output latency. These checks do not establish listener preference, identification scores or a matched before/after frame-time delta.
