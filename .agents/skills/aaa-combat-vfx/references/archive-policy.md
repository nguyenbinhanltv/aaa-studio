# Frozen Studio and retained library

Freeze in place. The baseline is Git revision 28ceb0b, with 238 tracked files under assets/library. No migration, deletion, new editors, gallery refresh, bundle or preview server is part of production. Do not open the old shell as a fallback. Treat legacy lab directions in study notes as historical even when they use imperative wording. Reopen tool development only on a separate explicit request.

| Boundary | Dependency observed | Production rule |
| --- | --- | --- |
| Studio | studio-build.mjs reads studio.html and embeds ten bundled rooms plus the gallery | Leave shell, rooms, builders and their own tests together and dormant. |
| Gallery | gallery-build.mjs reads the pinned 00gamedevs manifest and third-party modules | Keep hashes, attribution and licenses intact. Check actual redistribution rights before reuse. |
| Techniques | Room controllers import shared primitives, materials, shaders and stage helpers | Read a relevant technique on demand. Trace imports, renderer assumptions, resource ownership and licenses before porting. Keep UI, DOM handlers, editor state and preview dependencies out of gameplay. |
| Evidence | Skill scripts use the effect spec, captures, traces and measurement files independently of the shell | Use those scripts or a character-specific equivalent. Confirm the real pose, clock, camera and GPU on the target scene when authorized. |

This is a static dependency review of the skill. It establishes no project-wide deletion safety. Check drift from project root with `git diff --exit-code 28ceb0b -- .agents/skills/aaa-combat-vfx/assets/library` and check untracked files separately. Report differences without reverting other work.
