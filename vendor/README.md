# vendor/

Third-party code kept byte for byte. Nothing here is Vesper's own work, and nothing here goes into the production build.

## 00gamedevs/

100 reference effects from [00GameDevs](https://00gamedevs.com/), MIT licensed. The notice is embedded at the top of every
file, and `manifest.json` lists each file's name, category, length, page and sha256.

- **Where it came from:** moved unchanged from `.agents/skills/aaa-combat-vfx/assets/library/00gamedevs/` (tag
  `vfx-library-frozen`) in Studio v2 loop V3, 2026-12-19, except those 00GameDevs changed or added since: `ice-shard.js` (a
  new version), `rainbow-flame.js` and `precision-sword-rain.js`, taken from the site's catalogue `82ae71c9…` on 2026-12-23,
  and `manifest.json`. `tests/fixtures/vfx-sealed.json` holds the SHA-256 of every file as it was sealed, and of those four
  under `later`.
- **How it is used:** the Studio's reference shelf loads one file at a time with `import()` and draws it in its own room
  (`apps/studio/vfx/library.ts`, `apps/studio/vfx/adapters/vendor.ts`). Each one is labelled "Tham khảo, không phải hiệu ứng
  của dự án này" (reference, not an effect of this project). None is attached to a character's kit.
- **Never in a build** (the user's answer to question 5 of `STUDIO_PLAN_V2.md`): `tools/vite-vfx-vendor.ts`
  checks every sha256 and MIT notice when the server or build starts, serves the files in dev and preview, and copies
  none into the build. The user said on 2026-12-23 that the site's effects may be distributed; the hosted Studio
  (`apps/host/server.ts`, behind its login) serves them the same way, and not the material samples.
- **Do not edit these files.** `.gitattributes` keeps them out of line-ending conversion. A changed byte stops the dev
  server and the build. To update one, replace the file, its sha256 in `manifest.json` and its
  line in `tests/fixtures/vfx-sealed.json` (under `later`) together, in a commit of its own.
- **Check:** `node tests/vfx-vendor.mjs [buildDir]`.

## eteru/

[Eteru-ThreeJS-VFX](https://github.com/sunnev/Eteru-ThreeJS-VFX) by SunneV, Apache License 2.0, version 2026.12.17: one module
that draws every one of its effects from a preset of settings. `LICENSE`, `NOTICE` and `THIRD_PARTY.md` are its own.

- **Where it came from:** `effect.mjs` is the module the author publishes at the address in `manifest.json`, taken on
  2026-12-23. `presets.json` holds the settings of the 120 presets chosen in `docs/research/vfx-sources.md`, written out once
  by the author's own catalogue in a container without network, then read through: numbers and words only.
- **How it is used:** `manifest.json` lists the effects the library shows, each a number of `presets.json`. The module loads
  when the first of them is tried (`apps/studio/vfx/vendors.ts`, `apps/studio/vfx/adapters/eteru.ts`). None is attached to a character.
- **One change, made as it is served:** the module holds one placeholder that its author's export replaces by a preset.
  `tools/vite-vfx-vendor.ts` fills it with `null` and puts a line at the top that says so. The file here stays as published.
- **Never in a build, never edited**, on the same terms as `00gamedevs/`: its hashes are checked when the server or build
  starts. Its sounds and music, under other licences, are not here. **Check:** `node tests/vfx-vendor.mjs [buildDir]`.

## 00gamedevs-materials/

66 material samples from [00GameDevs](https://00gamedevs.com/), MIT licensed: 42 shader examples and 24 objects.
`manifest.json` lists each sample's kind, name, page, category, origin, animations and sha256; `shared.js` is the runtime 38
of the shader samples import (its sha256 is `sharedSHA256`), and `sourceSHA256` is the sha256 of each original download,
which those 38 give back once shared.js's body is put in place of their import line. `three-r180.json` maps the other 82
shader pages to definitions that ship with three.

- **Where it came from:** moved unchanged from `.agents/skills/aaa-combat-vfx/assets/library/materials/exports/` and its
  two JSON files (tag `vfx-library-frozen`) in Studio v2 loop V9, 2026-12-20. `tests/fixtures/vfx-sealed.json`
  holds the SHA-256 of each.
- **How it is used:** the Studio's room **Mẫu vật liệu** (material samples) (`apps/studio/vfx/rooms/materials.ts`,
  `apps/studio/vfx/adapters/material.ts`) loads one sample at a time with `import()`, labelled "Tham khảo, không phải hiệu
  ứng của dự án này". None is attached to a character's kit.
- **Served in dev and preview only**, by the same plugin and on the same terms as `00gamedevs/`: it checks every sha256,
  `sharedSHA256`, each `sourceSHA256` and the MIT notices when the server or build starts, and copies nothing into the build.
- **Do not edit these files**, for the same reasons. **Check:** `node tests/vfx-vendor.mjs [buildDir]` (hashes, nothing in
  the build) and `node tests/vfx-materials.mjs <buildDir>` (every sample in the room).
