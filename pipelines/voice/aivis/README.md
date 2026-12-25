# AivisSpeech voice audition

An MCP stdio bridge that lets Codex call the AivisSpeech Engine on this machine (`http://127.0.0.1:10101`) and save audition takes. It plays nothing on the speakers, calls no cloud service and installs no model. Keep the user's AivisSpeech running; when the Engine is off, the tool says so clearly and lets you retry.

## Installing and checking

You need Python 3.12, uv and the AivisSpeech app installed. From the project root:

```powershell
uv venv work/voice/.venv --python 3.12
uv pip install --python work/voice/.venv/Scripts/python.exe -r pipelines/voice/aivis/requirements.lock
$env:PYTHONUTF8 = "1"
work/voice/.venv/Scripts/python.exe pipelines/voice/aivis/audition.py
```

`audition.py` runs an MCP client and server over stdio, and checks tool discovery and the rejected inputs. Add `--render` to deliberately create two new Japanese takes. Keep each WAV and its JSON together. Measure the real mix before listening, because the raw voice can clip.

## Connecting to Codex

Add this to the project's local Codex config (kept out of Git), using this machine's absolute paths:

```toml
[mcp_servers.aivis_local]
command = "D:/METAGRIT/aaa-game-threejs/work/voice/.venv/Scripts/python.exe"
args = ["D:/METAGRIT/aaa-game-threejs/pipelines/voice/aivis/server.py"]
enabled_tools = ["engine_status", "list_voices", "render_take"]
tool_timeout_sec = 90
```

Check with `codex mcp get aivis_local`, then open a new Codex session to see the tools. Remove just the `[mcp_servers.aivis_local]` table to turn the bridge off; the AivisSpeech app is not affected.

| Tool | What it does |
|---|---|
| `engine_status` | Reads `GET /version` and tells apart an Engine that is ready, off or timed out |
| `list_voices` | Reads the available voices, reading styles and style IDs. Call it before each render to get the right ID |
| `render_take` | Takes the character id, clip, line, Japanese text, style ID and frame range (30 fps, both ends included). Writes WAV and JSON to `work/voice/<nhân vật>/<clip>/<câu>/` and returns the duration, the voiced frames (threshold −40 dB below peak, an estimate) and the peak level. A new take never replaces an old one |

When aligning the first voiced sample, keep the pre-roll.
