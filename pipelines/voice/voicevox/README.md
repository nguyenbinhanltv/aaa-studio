# HIYUKI · VOICEVOX:九州そら

The Studio combat lines use 九州そら, ノーマル, speaker 16, rendered on the local VOICEVOX Engine 0.26.2. Keep the credit **VOICEVOX:九州そら** with media using these lines. The earlier Kohaku master and the isolated preview kits remain available for comparison.

From the project root, run the following with VOICEVOX listening on 127.0.0.1 port 50021, Python, NumPy, SciPy and the two reviewed Foley projects in work/hiyuki-twin.

```powershell
python pipelines/voice/voicevox/sora.py
```

This writes the six battle takes, a dry listening reel, synthesis queries, sample offsets, two full 48 kHz mixes and 60 Hz mouth envelopes under work/voice/hiyuki/sora. The Iai line starts at frame 128 on the 30 Hz clock. The two other skills retain their cue windows in each original voice.json. Only the pause inside 風よ、集え。 is shortened. No engine runs in game.

For a deliberate replacement, check the new cue manifest and WAV before copying sora-freeze.wav into projects/studio-demo/content/characters/hiyuki-katana. Match the offset in sfx.ts and the checked sample metadata in tests/hiyuki-kohaku.mjs to the selected take. Run node pipelines/hiyuki-twin/studio.mjs to package the two other skills with the new mouth envelopes, then run the two muted browser tests individually.

For one-off auditions, the local Codex project has stdio entries named voicevox (50021) and aivisspeech (10101). Both run npx -y @kajidog/mcp-tts-voicevox --url followed by the local engine URL. Use voicevox_get_speakers to look up current IDs and voicevox_synthesize_file with text, speaker, output and optional speedScale to save silently. The batch recipe calls the engine directly to set the approved pitch, intonation, pause and pre-roll.
