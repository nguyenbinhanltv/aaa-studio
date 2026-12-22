# Recorded Foley sources

Every sample in the mono bank and the Foley layers added to the Studio mix come from releases under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Choosing the cuts, resampling, filtering, fades, mixing and the synthesized layers are the project's own work. This credit applies to the effects. Voice lines have [their own credit](../pipelines/voice/voicevox/README.md).

| Source and author | Original download | Keys in the bank |
|---|---|---|
| [Swishes, artisticdude](https://opengameart.org/content/swishes-sound-pack) | swishes.zip | wind1–13 |
| [Fantasy Weapons and Apparel, Vehicle](https://opengameart.org/content/fantasy-weapons-and-apparel-sfx-library) | weapons-apparel.zip | blade0–3, boot0–3, jump, buckle |
| [Machete vs Spatula, CYBERDEViL](https://opengameart.org/content/machete-vs-spatula) | machete_vs_spatula_4.wav, machete_vs_spatula_9.wav, machete_vs_spatula_14.wav | edge0–2 |
| [Ice breaking/shattering, IgnasD](https://opengameart.org/content/ice-breakingshattering) | IceShatters_0.zip | ice0–4 |
| [Impact Sounds, Kenney](https://kenney.nl/assets/impact-sounds) | impact-sounds.zip | punch0–3, tap0–3, rock0–3, foot0–3 |
| [RPG Audio, Kenney](https://kenney.nl/assets/rpg-audio) | rpg-audio.zip | draw0–2, cloth0–2 |

To rebuild, save the downloads under the exact names above in work/hybrid/raw, then run `python projects/studio-demo/pipelines/audio/pack-foley.py` from the project root; it needs FFmpeg, NumPy and SciPy. The script checks the source hashes, reads the archive members without extracting them into the project, mixes to mono, and filters, aligns and levels each recording. The result is the committed [bank](../projects/studio-demo/content/audio/foley-bank.wav) and [offset table](../projects/studio-demo/content/audio/foley-index.json). The script still writes these two files to `packages/audio/`: copy them to `projects/studio-demo/content/audio/` to replace the bank. No download, account or API token is needed at run time.
