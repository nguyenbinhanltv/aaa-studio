# Studio and retained library

Reopened on 2026-12-19 at the user's explicit request (Studio v2, `STUDIO_PLAN_V2.md` question 4): the library moves into the project Studio's "Thư viện VFX" workspace room by room (loops V2 to V9), and each offline page, builder and lab controller is deleted from HEAD once its room runs there. The frozen baseline stays reachable as git tag `vfx-library-frozen` (revision 28ceb0b, 238 tracked files under assets/library). Until a room has moved, its files stay byte-identical. Do not open the old shell as a fallback. Treat legacy lab directions in study notes as historical even when they use imperative wording.

| Boundary | Dependency observed | Production rule |
| --- | --- | --- |
| Studio | studio-build.mjs reads studio.html and embeds ten bundled rooms plus the gallery | Each room moves into the project Studio as one loop; shell, builder and the room's own test leave HEAD together once the room runs there. |
| Gallery | gallery-build.mjs reads the pinned 00gamedevs manifest and third-party modules | Served verbatim in local builds only (question 5) until redistribution rights are checked. Keep hashes, attribution and licenses intact. |
| Techniques | Room controllers import shared primitives, materials, shaders and stage helpers | Read a relevant technique on demand. Trace imports, renderer assumptions, resource ownership and licenses before porting. Keep UI, DOM handlers, editor state and preview dependencies out of gameplay. |
| Evidence | Skill scripts use the effect spec, captures, traces and measurement files independently of the shell | Use those scripts or a character-specific equivalent. Confirm the real pose, clock, camera and GPU on the target scene when authorized. |

This is a static dependency review of the skill. It establishes no project-wide deletion safety. Check drift from project root with `git diff -M100% --name-status vfx-library-frozen HEAD -- .agents/skills/aaa-combat-vfx/assets/library`: library files may only show as `R100` (moved unchanged) or `D` (deleted after their room moved). Check untracked files separately. Report differences without reverting other work.
