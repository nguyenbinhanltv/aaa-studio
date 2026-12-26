# Audio

Combat sound is pre-recorded Foley mixed with layers synthesized in code. There is no background music; some clips and the cast rooms have a soundtrack of their own. HIYUKI's dialogue in the Studio uses **VOICEVOX:九州そら** (ノーマル, speaker 16): Iai loads one short mono WAV and plays the line at frame 128, and the five Studio sword clips have offline mixes with the same voice. The recipe and credit are in [VOICEVOX](../../pipelines/voice/voicevox/README.md). Work waiting for a decision is in [the audio plan](../planning/audio.md).

What `packages/audio` offers every project, and the general rules, are in [sound](assets.md#sound). Agents check by measurement; the user decides by ear.

## Source code

| Part | File |
|---|---|
| DSP toolkit | `packages/audio/dsp.ts` |
| Recipe for each sound | `projects/studio-demo/content/audio/sfxSynth.ts` |
| Building sounds in a worker at load time | `projects/studio-demo/runtime/audio/sfxSynth.worker.ts`. If a worker cannot be opened, the engine builds in slices |
| Playback, voice limits, reverb | `projects/studio-demo/runtime/audio/combatAudioEngine.ts` |
| Sound calls for the game and the Studio | `projects/studio-demo/runtime/audio/sound.ts` |
| Foley model (contact point, contact pulse, material resonance) | `packages/audio/foley.ts` |
| Mixing recordings with synthesized layers | `projects/studio-demo/runtime/audio/recordings.ts` |
| The sound registry: one row per sound (source, recipe or file, loudness, slot gain and voice rules, reverb send, Foley map, owner, who plays it), read by the engine, the bake, the Foley mix, the Thư viện SFX and the project levels | `projects/studio-demo/content/audio/registry.ts` |
| Foley bank and index | `projects/studio-demo/content/audio/foley-bank.wav`, `projects/studio-demo/content/audio/foley-index.json` |
| Iai cues | `projects/studio-demo/content/characters/hiyuki-katana/sfx-cues.ts`, `projects/studio-demo/content/characters/hiyuki-katana/sfx.ts` |
| Studio SFX library | `apps/studio/sfx/` |

## How a sound is built

- **Format.** Stereo, 48 kHz, in layers: attack, body, tail, sub. Metal, ice and stone are banks of decaying resonators (`modal`) with slightly detuned pairs. Wind is filtered noise that follows the blade, three noise bands driven by the motion. The guqin is a plucked string loop with a movable delay. The two channels differ, but the mono fold-down stays clean.
- **Synthesized Foley.** It models the contact point on the blade, a contact pulse of finite length, the damping of the grip, and the resonance of steel, ice, stone and the struck object. Footsteps come from four buffers, with separate slide and landing sounds.
- **Levels.** Each row's `loud` in `registry.ts` sets the loudness of the loudest 100 ms of the sound; its slot `gain` adds on top at play time. A project's own level per sound (the `cue-levels` part of its working document, set in Thư viện SFX) multiplies in on every play path: slots, extras, clip cues, spoken lines and clip soundtracks.
- **Adding a sound.** One row in `registry.ts`; a new procedural sound also needs its recipe in `sfxSynth.ts` `RECIPES`, and a new Foley layering its map in `recordings.ts` `FOLEY`. A fighter names the sound of each move and action by registry key in its data file (`FighterData.moves` and `actions`, each row's `sound`). `projects/studio-demo/tests/sound-registry.mjs` proves one row is enough.
- **Reverb.** One convolver for every effect. Each row's `reverb` picks the send level and returns to the SFX bus, so the SFX slider controls the reverb too.
- **Controls.** Four sliders, plus the M key or the speaker button `#mute`: Master, Effects, Voice (spoken lines) and Music (the soundtracks of clips and cast rooms). A mix saved before a slider existed starts it at the effects' level, where those sounds played until then. The `bgm` value saved by old builds is ignored.

## Pre-recorded Foley

[The CC0 bank](../../LICENSES/foley.md) has 53 mono 48 kHz clips in one 2.06 MB WAV. `recordings.ts` aligns the peak of each swing sound with the blade motion and the leading edge of each impact with the moment of contact, then mixes them into the same stereo buffer before playback. The combat build replaces 46 of the 67 variants and extra sounds; the rest keep their synthesized recipe. The listening room has two more late-arriving steel sounds, `blade3` and `edge0`, not used in combat. The current bank contains no ElevenLabs output.

Combat and Iai share one cached load. If the bank is missing, broken or longer than 2.2 s, the page uses the synthesized path until it reloads. No account or network is needed. The five Studio mixes use [the offline mixer](../../projects/studio-demo/pipelines/hiyuki-twin/studio_foley.py) before the step that ducks SFX under the dialogue.

## Training room and Iai

- **Phòng tập** (training room). 27 slots produce 50 variants and 7 extra sounds. Impacts take their weight from guard damage, and their level, filtering and reverb from the distance to the listener. Blade speed and direction relative to the camera come from the sword tip's motion. Blocks have their own impact sound; a guard break arrives 32 ms later. A short gain envelope lowers reflections and secondary effects during the hit.
- **Iai.** 59 cues. The player looks ahead 45 ms, stretches the wind sounds with the clip speed, and schedules steel, dummy, ice and dome separately. Stopping, scrubbing, changing speed or leaving releases the pending sources. The dialogue line keeps its natural pitch.
- **Hồng Tinh and Ngọc Liệt.** The offline mixer also checks the mouth envelope against the cached Sora takes before encoding. The commands below replace the matching MP3s. The Studio motion packer runs them on its own for these two sets. You need the original local voice cache, FFmpeg, NumPy and SciPy.

```powershell
python projects/studio-demo/pipelines/hiyuki-twin/mix.py unity --studio
python projects/studio-demo/pipelines/hiyuki-twin/mix.py jade --studio
python projects/studio-demo/pipelines/hiyuki-twin/studio_foley.py violet moon star
```

## Listening and measuring

In the Studio: the **Thư viện SFX** (SFX library) workspace lists 146 sounds (synthesized slots, the Foley bank, HIYUKI cues), plays them through `#mute`, and measures waveform, spectrum and loudness offline. Studio Demo hands the Studio its library in `projects/studio-demo/studio/audio/sounds.ts`: the catalogue, the Foley regions as samples, the cues' clip and frame, each slot's gain, the bank it renders with and the combat mixer it plays through; the Studio's panel knows none of these. Outside the Studio:

```powershell
node projects/studio-demo/pipelines/audio/render-sfx.mjs
python projects/studio-demo/pipelines/audio/spectro.py
node projects/studio-demo/pipelines/audio/check-runtime.mjs <thư mục build>
```

The first command writes every sound to `work/audio-preview/` with an `index.html` for listening, and prints length, peak, loudness and left/right correlation. The second draws spectra. The third checks in muted Chrome that the worker runs, the Foley bank loads once, and a sound has played to the bus and the reverb. (`<thư mục build>` = the build folder.)

### Repeatable checks

```powershell
node projects/studio-demo/tests/audio-clock.mjs
node projects/studio-demo/tests/audio-foley.mjs
node projects/studio-demo/pipelines/audio/compare.mjs
node projects/studio-demo/pipelines/audio/foley-lab.mjs
node projects/studio-demo/pipelines/audio/bench.mjs
```

`foley-lab.mjs` builds `work/hybrid/index.html` to listen to, mark and export the 53 clips. The A/B link opens `work/hybrid/compare/index.html`. The comparison uses muted headless Chrome, OfflineAudioContext and FFmpeg: six blind-listening pairs of the same attack variant, level-matched over three repeats, plus the uncut mix and the dry layer. The seventh pair is a 30-second scene with 20 steps and 12 strikes per fighter. The JSON log records the real playback time, variant, speed and gain. The bench interleaves five builds of each version, including the IR synthesis time.

`compare.mjs` and `bench.mjs` compare against the pure-synthesis version `62b02b3` by default. To compare against the hybrid version with the Foley bank, pass `9f58e6b` as the first argument. `projects/studio-demo/pipelines/audio/reference.mjs` reads that milestone's bank and index from Git. Pass a separate output folder as the second argument to keep the old A/B page.

### Current measurements

The six full mixes peak at ≤ −9.5 dBTP. The Iai SFX measures −19.1 LUFS and −1.6 dBTP. The two encoded Studio versions measure −3.4 dBTP. The frame-clock test tries simulated 60 and 120 Hz devices at 1×, ½× and ¼× speed, and does not include real output latency. These numbers do not replace listening: there are no blind-listening results or before/after frame-time comparisons yet.

## AivisSpeech voice trial

The takes come from [the MCP bridge](../../pipelines/voice/aivis/README.md). The trial 「凍れ。」 in the Kohaku voice is kept as a reference.

The old Iai audition uses Kohaku ノーマル (style 1878365376) for 「凍れ。」. The [archived WAV](../../pipelines/voice/aivis/kohaku-freeze.wav) is take `1878365376-bca64f4b4d81` (Kohaku 1.1.0), with 7,563 samples at 44.1 kHz trimmed so the first voiced sample falls on frame 128. The Studio now uses [VOICEVOX:九州そら](../../pipelines/voice/voicevox/README.md).

The source take is in `work/voice/hiyuki/ue_katana_iai/freeze/`. To rebuild the 48 kHz mix you need FFmpeg on PATH. Both commands take the same optional output folder (default `work/vfx-ref/hiyuki/ue-katana-iai/audio`):

```powershell
node projects/studio-demo/pipelines/audio/hiyuki-katana.mjs
node projects/studio-demo/pipelines/voice/aivis/mix-hiyuki.mjs
```

The second command reads the saved take and the built SFX, and writes the sample offset and levels to `<output>/kohaku.json`. Mixing needs no Engine or audio device.
