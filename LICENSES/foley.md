# Recorded Foley sources

All samples in the mono bank and the added Foley layers in the Studio mixes are from [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) releases. The choice of cuts, resampling, filtering, fades, mix and procedural layers are project work. These credits apply to the effects. Dialogue has [its own credits](../tools/voice/voicevox/README.md).

| Source and author | Original download | Bank keys |
|---|---|---|
| [Swishes, artisticdude](https://opengameart.org/content/swishes-sound-pack) | swishes.zip | wind1–13 |
| [Fantasy Weapons and Apparel, Vehicle](https://opengameart.org/content/fantasy-weapons-and-apparel-sfx-library) | weapons-apparel.zip | blade0–3, boot0–3, jump, buckle |
| [Machete vs Spatula, CYBERDEViL](https://opengameart.org/content/machete-vs-spatula) | machete_vs_spatula_4.wav, machete_vs_spatula_9.wav, machete_vs_spatula_14.wav | edge0–2 |
| [Ice breaking/shattering, IgnasD](https://opengameart.org/content/ice-breakingshattering) | IceShatters_0.zip | ice0–4 |
| [Impact Sounds, Kenney](https://kenney.nl/assets/impact-sounds) | impact-sounds.zip | punch0–3, tap0–3, rock0–3, foot0–3 |
| [RPG Audio, Kenney](https://kenney.nl/assets/rpg-audio) | rpg-audio.zip | draw0–2, cloth0–2 |

To reproduce, save the downloads with the names above under work/hybrid/raw and run `python tools/audio/pack-foley.py` from the project root with FFmpeg, NumPy and SciPy. The packer checks the source hashes, selects members without unpacking archives into the project, downmixes, filters, aligns and levels each recording. The result is the checked-in [bank](../src/audio/foley-bank.wav) and [sample offsets](../src/audio/foley-index.json). No downloads, accounts or API tokens are needed at runtime.
