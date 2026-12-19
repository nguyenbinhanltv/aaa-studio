# vendor/

Third-party code kept byte for byte. Nothing here is Vesper's own work, and nothing here goes into the production build.

## 00gamedevs/

98 reference effects from [00GameDevs](https://00gamedevs.com/), MIT licensed. The notice is embedded at the top of every
file, and `manifest.json` lists each file's name, category, length, page and sha256.

- **Where it came from:** moved unchanged from `.agents/skills/aaa-combat-vfx/assets/library/00gamedevs/` (tag
  `vfx-library-frozen`) in Studio v2 loop V3, 2026-12-19. `git diff -M100% --name-status vfx-library-frozen HEAD -- vendor`
  shows every file as `R100`.
- **How it is used:** the Studio's reference shelf loads one file at a time with `import()` and draws it in its own room
  (`src/studio/vfx/library.ts`, `src/studio/vfx/adapters/vendor.ts`). Each one is labelled "Tham khảo, không phải hiệu ứng
  của Vesper". None is attached to a character's kit.
- **Served in dev and preview only** (the user's answer to question 5 of `STUDIO_PLAN_V2.md`): `tools/vite-vfx-vendor.ts`
  checks every sha256 and MIT notice when the server or build starts, serves the files in dev and preview, and copies
  none into the build. Redistribution rights have not been checked.
- **Do not edit these files.** `.gitattributes` keeps them out of line-ending conversion. A changed byte stops the dev
  server and the build. To update one, replace the file and its sha256 in `manifest.json` together, in a commit of its own.
- **Check:** `node tests/vfx-vendor.mjs [buildDir]`.
