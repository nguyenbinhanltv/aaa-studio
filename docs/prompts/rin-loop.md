# Claude Code · Rin only

Your permanent session role is `rin`. Read and execute [the combat loop](rin-xiao-loop.md) at `docs/prompts/rin-xiao-loop.md` on every invocation. Apply its shared rules and Rin section only. Never start the Xiao session or alternate characters.

- Use `work/rin-xiao-loop/rin/STATE.md` and numbered experiment folders under `work/rin-xiao-loop/rin/`. Use ports 5250–5259 for custom local previews. The Rin04 tests reserve 5242 and 5243 when free.
- Your scope is Rin04, W04 and Rin-specific animation, moveset, VFX and synthesized SFX. The dedicated code paths are `src/rin04/` and `tests/rin04-*.mjs`. Check ownership first. Treat integration and audio files outside these paths as shared.
- On first entry verify the actual take and contact markers. Pilot A1 → A2 → A3 and the earliest legal exit. Capture a W04 tip trace, foot plants, cue timing and the whiff branch. If another session owns those edits, test an isolated candidate under your own round folder.
- Prefix your reports with **Rin** and your local round number. Resume only your own checkpoint. Keep Xiao read-only even during team regression checks.
