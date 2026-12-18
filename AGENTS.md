# Rules for agents working in this folder

## Character and skill VFX

For anime character design, modeling, animation or ability VFX, use the project skill [`$vesper-character-vfx`](.agents/skills/vesper-character-vfx/SKILL.md). Follow the requested stage and the user's latest approvals.

For Vesper combat movesets, attack choreography, combo transitions or combat animation timing, also use [`$vesper-combat-animation`](.agents/skills/vesper-combat-animation/SKILL.md).

For Vesper ability effects, weapon trails, impacts, cinematic VFX or combat effect performance, also use [`$vesper-combat-vfx`](.agents/skills/vesper-combat-vfx/SKILL.md).

## Keep the game silent while testing

The user works next to these sessions and must not hear the game.

- **In a browser you can see or that stays open** (a browser pane, Chrome, a preview): mute before you start the game. Press `M` or click the speaker button in the top bar (`#mute`). The setting is saved per origin in localStorage (`vesper_audio_mix_v1`, field `muted`), so each port (`5173`, `5174`, a preview port) needs it once. Check the button shows muted before starting a fight or a cutscene.
- **Playwright tests and capture scripts** (`tests/*.mjs`, `work/kit/*.mjs`): run them headless, as they are. Headless Chrome is started with `--mute-audio`. If you launch a headed browser, pass `args: ["--mute-audio"]`.
- **When you finish**: close every game tab you opened and stop every dev or preview server you started, and say so in your report. A hidden tab keeps playing music.
- Do not change the game's default audio mix or add a mute switch to the code for this.

## Changing shared code

The folder has local git (no remote). Edit files directly, commit each change on its own with only your own files, and undo with git. The old `wire-*.py` patch scripts were removed on 2026-12-18; they are kept at tag `patches-frozen`.

Models of 5 MB or more (`src/rin04/Rin04.glb`, `qingxiao-frostblade.glb`, the old `qingxiao.glb`) are not committed: they are listed in `.gitignore` and rebuilt from their pipeline (see `docs/assets.md`). Do not force-add them.

## Where things stand

`SESSION-STATE.md` in this folder records the user's standing decisions, what is shipped, what is still open and how changes are tested. Read it before starting work, and keep it current when asked to save state.
