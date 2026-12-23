# Studio and retained library

Reopened on 2026-12-19 at the user's explicit request (see `docs/studio/guide.md`): the library moved into the project Studio's "Thư viện VFX" workspace room by room (loops V2 to V9), and each offline page, builder and lab controller left HEAD once its room ran there. Closed in V9: the skill's assets/library folder is empty and gone. The frozen baseline stays reachable as git tag `vfx-library-frozen` (revision 28ceb0b, 238 tracked files under assets/library); read an old file with `git show vfx-library-frozen:<old path>`. Do not rebuild the old shell as a fallback. Treat legacy lab directions in study notes as historical even when they use imperative wording.

## Where each file went

Paths are relative to the skill's assets/library/ folder at the tag. "Removed, see tag" means deleted from HEAD after its room moved; the tag keeps it.

| Old path | New path or fate | Loop |
| --- | --- | --- |
| textures, shaders, slash, particles, impact, cinematic, duel, eclipse-fx `.mjs` (8) | `packages/vfx/library/<same name>.mjs`, unchanged (R100), each with a `.d.mts` | V2 |
| lab.mjs, lab.html, qa.mjs | Removed, see tag (room Nhật thực: `apps/studio/vfx/rooms/eclipse.ts`) | V2 |
| 00gamedevs/ (98 effects, manifest.json, .gitattributes: 100 files) | `vendor/00gamedevs/<same name>`, unchanged (R100) but for `vendor/00gamedevs/ice-shard.js` and `vendor/00gamedevs/manifest.json`, replaced on 2026-12-23 | V3 |
| gallery.mjs, gallery.html, gallery-build.mjs, gallery-test.mjs, collection.mjs, preview.mjs | Removed, see tag (the reference shelf in Thư viện VFX) | V3 |
| arts, arts-primitives, brushes, brush-fx, tempest, bloom, bloom-stage `.mjs` (7) | `packages/vfx/library/<same name>.mjs`, unchanged (R100) | V7 |
| arts-, brush-, tempest-, bloom- lab.mjs, test.mjs and .html (12) | Removed, see tag (rooms Lục thức, Nét chém, Thiên Lôi, Tứ Linh) | V7 |
| moon-field, moon-motion, moon-stage, wyrm-art, wyrm-stage, trinity-art, trinity-stage, koi-runtime, koi-stage `.mjs` (9) | `packages/vfx/library/<same name>.mjs`, unchanged (R100) | V8 |
| moon-, wyrm-, trinity-, koi- lab.mjs, test.mjs and .html (12) | Removed, see tag (rooms Nguyệt Môn, Long Ấn, Tam Ấn, Cẩm Lý) | V8 |
| prism.mjs | `packages/vfx/library/prism.mjs`, unchanged (R100) | V9 |
| prism-lab.mjs, prism.html | Removed, see tag (room Bàn phối: `apps/studio/vfx/rooms/prism.ts`, presets in localStorage and JSON) | V9 |
| studio.html, studio-build.mjs, studio-test.mjs, build.mjs | Removed, see tag (the Studio's Thư viện VFX replaces the shell and its builders) | V9 |
| materials/exports/ (66 samples, shared.js, .gitattributes: 68 files), materials/manifest.json, materials/three-r180.json | `vendor/00gamedevs-materials/<same name>`, unchanged (R100) | V9 |
| materials/lab.mjs, materials/lab.html, materials/build.mjs, materials/check.mjs | Removed, see tag (room Mẫu vật liệu: `apps/studio/vfx/rooms/materials.ts`; checks in `tests/vfx-materials.mjs`) | V9 |

In all: 195 files R100 (25 modules, 170 third-party files) and 43 deleted. The project's Studio imported from this skill only `scripts/spec-core.mjs`, `scripts/seek-core.mjs` and `assets/effect.sample.mjs`. That code now lives in the shared package `packages/vfx/` (`spec.mjs`, `seek.mjs`, `frame-sample.mjs`), which the Studio and this skill both import; the three old paths are re-exports of it until the Studio has switched.

## Boundaries

| Boundary | Dependency observed | Production rule |
| --- | --- | --- |
| Studio | Every room runs in the project Studio's Thư viện VFX; the old shell and its builders are only in the tag | Change a room in `apps/studio/vfx/rooms/`; keep `packages/vfx/library/` byte-identical to the tag (`node tests/vfxlib.mjs`). |
| Third-party | The 100 effects in `vendor/00gamedevs/` and the 66 material samples in `vendor/00gamedevs-materials/`, both MIT, 00GameDevs; Eteru's engine in `vendor/eteru/`, Apache-2.0, SunneV | Served verbatim (Eteru's module with its one placeholder filled) by `tools/vite-vfx-vendor.ts` in dev and preview, and the effects by the hosted Studio (`apps/host/server.ts`; the user, 2026-12-23: they may be distributed), never copied into a build; the server refuses to start when a hash or notice is off. Keep hashes, attribution and licenses intact. Reference only: never attached to a character's kit. |
| Techniques | Rooms import shared primitives, materials, shaders and stage helpers from `packages/vfx/library/` | Read a relevant technique on demand. Trace imports, renderer assumptions, resource ownership and licenses before porting. Keep UI, DOM handlers, editor state and preview dependencies out of gameplay. |
| Evidence | Skill scripts use the effect spec, captures, traces and measurement files independently of the Studio | Use those scripts or a character-specific equivalent. Confirm the real pose, clock, camera and GPU on the target scene when authorized. |

This is a static dependency review of the skill. It establishes no project-wide deletion safety. Check drift from the project root with `git diff -M100% --name-status vfx-library-frozen HEAD -- '.agents/skills/aaa-combat-vfx/assets/library/*' packages/vfx/library vendor` (both sides of a move in the pathspec, or git shows renames as A and D): every library file shows as `R100` or `D`, 195 and 43, and the only additions are the `.d.mts` type files, `vendor/README.md` and the card atlas `vendor/thumbs/00gamedevs.webp` with `vendor/thumbs/thumbs.json`. `node tests/vfxlib.mjs` asserts exactly that. Report differences without reverting other work.
