# Audio · open work

**Shipped:** CC0 Foley mixed with synthesized sound, VOICEVOX:九州そら voice lines, the AivisSpeech bridge and the **Thư viện SFX** (SFX library) in the Studio. See [audio](../production/audio.md). The shared decision in [current state](../overview/current-state.md) allows mixing high-quality SFX files with code. Add no music, keep the voice lines as they are.

What is left is **choosing whether to replace any CC0 layer with an ElevenLabs sample**. Every trial is already built on the machine. No sound in the product has been replaced yet.

## Listening pages waiting for the user

How to open, rebuild and check them is in the [local listening room](../../projects/studio-demo/pipelines/audio/pilot/README.md). All three pages are in `work/sfx-pilot/`, silent by default, and each page has its own key for saving its ballot.

| Page | What it compares | Status |
|---|---|---|
| `work/sfx-pilot/index.html` | The hybrid `9f58e6b`, the free reworked CC0 version and the two generated ElevenLabs takes (a, b) for X1 (string-head friction of Xiao's guqin), P1 (target body taking a hit), H1 (HIYUKI's cracking ice) | Waiting for ballot |
| `work/sfx-pilot/library.html` | Two free download candidates per layer from the ElevenLabs public library: [Strings](https://elevenlabs.io/sound-effects/strings) for Xiao, [Punch](https://elevenlabs.io/sound-effects/punch) for heavy hits, [Ice](https://elevenlabs.io/sound-effects/ice) for HIYUKI. Nine pairs, including each candidate against the four versions of the first page | Waiting for ballot |
| `work/sfx-pilot/katana.html` | Four [Samurai](https://elevenlabs.io/sound-effects/samurai) samples against four Explore WAVs sent by the user, with a CC0 control | Ballot in: Samurai in the two sword-draw scenes, Explore in the other eight. Listen with the picture using the Iai selector on Vite dev |

R1 (sword chain) on the first page no longer has a target because Xích Kiếm was removed on 2026-12-20. Skip it when scoring.

## How to decide

Change only one layer at a time, with the same schedule, pitch, direction, reverb and voice limit. Comparison WAVs are matched within ±0.5 LU per scene, true peak ≤ −1 dBTP.

1. Compare the two candidates with each other; dropping both is allowed.
2. Compare the winner with the better CC0 of the current version and the reworked version. If they tie, keep CC0.
3. Propose a replacement when ABX reaches at least 7/8, it is preferred over CC0 in both scenes of the group, material scores at least 4/5, and it does not reduce the clarity of hit cues or voice lines. Winning ABX only shows that a difference can be heard.

Hand over a table per layer: **keep CC0**, **library sample**, **generated sample** or **keep looking**. Replace sound in the product only after the user approves.

## If more samples are needed

- **Free library, 0 credits.** Priorities 2 and 3 open only when the ballots show a weak group: sword whoosh and sword parry ([Sword](https://elevenlabs.io/sound-effects/sword), replacing `wind1–13`, `draw0–2`, `blade0–3`, `edge0–2`), cloth ([Cloth](https://elevenlabs.io/sound-effects/cloth)), feet ([Footstep](https://elevenlabs.io/sound-effects/footstep)), stone ([Destruction](https://elevenlabs.io/sound-effects/destruction)). Use only the Download button of existing samples, no Generate or remix. Reject takes with voice, music, several joined hits or long room tone.
- **Generate more, paid.** Three backup prompts have been quoted: X2 (thin passing wind, about 5 credits for two takes), P2 (two steel blades stopped by hand, about 10), H2 (settling ice debris, about 15). Run them only when the ballots show exactly that layer is missing. Before a batch: check the balance once, quote each prompt again, present the total cost and wait for approval. Do not rerun on your own after an error.

## Usage rights

Under [ElevenCreative Terms, Exhibit 4](https://elevenlabs.io/creative-terms), SFX may be combined into a product under the plan's conditions, but providing standalone sounds or a sound library is restricted. This applies to free community samples too.

- Keep samples and trials outside Git, in `work/sfx-pilot/private/`. Record the URL or ID, author, date taken, plan and terms at the time, SHA-256, cut points and target layer.
- Do not put ElevenLabs samples into the CC0 store, the 53-sample listening page, `public/`, stem packs or a public repo. A WAV with an offset table lets each sample be split out; renaming or compressing still exposes the standalone sounds.
- Before integrating, check the rights for the real packaging. If anything is still unclear, keep the trial on the machine and use CC0 plus synthesized sound in the release.

## When integrating a winning layer

- Prebuild in a worker or offline; do not call the service from the browser. If the trial layer fails, fall back to the hybrid; if the CC0 store fails, fall back to synthesized sound as now.
- Iai: p95 scheduling error ≤ one display frame at 60 and 120 Hz, at speeds 1×, 0.5×, 0.25×. Five Studio MP3s: compare peaks with the original schedule after decoding, extra offset ≤ one 60 fps frame. The Studio mixer's `encode` overwrites the source MP3: change the target before a trial run.
- Compare performance on the same machine, five interleaved runs: p95 frame time rises ≤ 0.5 ms, median build time rises ≤ 15 %, PCM rises ≤ 20 % compared with the hybrid.
- Regression in headless muted mode: `projects/studio-demo/tests/audio-foley.mjs`, `projects/studio-demo/tests/audio-clock.mjs`, `projects/studio-demo/tests/browser/hiyuki-kohaku.mjs`, `projects/studio-demo/tests/browser/hiyuki-twin.mjs`, `projects/studio-demo/tests/browser/hiyuki-performance.mjs`, and `projects/studio-demo/pipelines/audio/bench.mjs` for cost. One commit per layer so each can be undone on its own.
