# AivisSpeech auditions

Use Python 3.12 and the existing local AivisSpeech editor. From the project root run

```powershell
uv venv work/voice/.venv --python 3.12
uv pip install --python work/voice/.venv/Scripts/python.exe -r tools/voice/aivis/requirements.lock
$env:PYTHONUTF8 = "1"
work/voice/.venv/Scripts/python.exe tools/voice/aivis/audition.py
```

The check runs an MCP client and server over stdio and tests discovery and rejected inputs. Add `--render` to explicitly create two new local Japanese takes. No player runs. Keep the WAV and JSON together. Measure the actual mix before auditioning because raw speech may reach full scale.

Use the [project configuration example](../../../docs/aivisspeech-mcp-plan.md) with absolute paths for this machine. Verify with `codex mcp get aivis_local` and open a new Codex session to discover the tools. Use `engine_status`, then `list_voices` to resolve the current style IDs. For `render_take` the frame interval is inclusive at 30 fps. The active interval uses a −40 dB threshold relative to sample peak and is a timing estimate. Preserve pre-roll when aligning the first active sample. A new take never replaces an earlier take.

Remove only the local `[mcp_servers.aivis_local]` table to disable the bridge. The editor remains independent.

HIYUKI uses Kohaku ノーマル (1878365376) for 「凍れ。」 in the Studio iai clip and its preview. The runtime asset `src/studio/hiyuki-katana/kohaku-freeze.wav` is the selected local AivisSpeech take `1878365376-bca64f4b4d81` (Kohaku 1.1.0). Only this line is packaged. The clip loads it on first use and skips 7,563 samples at 44.1 kHz to put the first audible sample on frame 128. The dry centre gain matches the preview before the game's master and SFX controls. Run `node tests/hiyuki-kohaku.mjs` to verify the take and playback in muted Chrome.

Keep the source WAV and JSON in `work/voice/hiyuki/ue_katana_iai/freeze/`. Rebuild the 48 kHz offline mix with FFmpeg on PATH. Both commands accept the same optional output directory.

```powershell
node tools/audio/hiyuki-katana.mjs
node tools/voice/aivis/mix-hiyuki.mjs
```

The mix script reads the saved take and the rendered SFX. It records the sample offset and level in `kohaku.json`. No engine or audio device is required during mixing.
