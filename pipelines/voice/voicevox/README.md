# HIYUKI · VOICEVOX:九州そら

Combat voice lines in the Studio use 九州そら, ノーマル, speaker 16, built on a local VOICEVOX Engine 0.26.2. Keep the credit **VOICEVOX:九州そら** on every piece of media that uses these lines. The old Kohaku version and the standalone preview sets are still kept for comparison.

From the project root, when VOICEVOX is listening on 127.0.0.1 port 50021, with Python, NumPy, SciPy and the two approved Foley projects in `work/hiyuki-twin`:

```powershell
python pipelines/voice/voicevox/sora.py
```

The command writes to `work/voice/hiyuki/sora`: six combat takes, one dry listening reel, the synthesis queries, sample offsets, two full 48 kHz mixes and a 60 Hz mouth envelope. The Iai line starts at frame 128 on the 30 Hz clock. The other two moves keep the cue windows from each voice's original voice.json, and only the silences in 風よ、集え。 are shortened. The Studio does not run the Engine.

## Replacing a take

1. Check the new cue manifest and the WAV before copying `work/voice/hiyuki/sora/sora-freeze.wav` into `projects/studio-demo/content/characters/hiyuki-katana/`.
2. Match the offsets in `projects/studio-demo/content/characters/hiyuki-katana/sfx.ts` and the checked sample metadata in `projects/studio-demo/tests/browser/hiyuki-kohaku.mjs` to the chosen take.
3. Run `node projects/studio-demo/pipelines/hiyuki-twin/studio.mjs` to package the other two moves with the new mouth envelope, then run each muted browser test on its own.

## Quick listening through MCP

The local Codex project has two stdio entries, `voicevox` (50021) and `aivisspeech` (10101). Both run `npx -y @kajidog/mcp-tts-voicevox --url` with the Engine URL. Use `voicevox_get_speakers` to get the current IDs, and `voicevox_synthesize_file` with text, speaker, output and an optional speedScale to save silently. The batch recipe calls the Engine directly to set the approved pitch, intonation, pauses and pre-roll.
