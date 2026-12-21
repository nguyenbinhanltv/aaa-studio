# Xưởng Charakuru

**Shipped:** the **Xưởng Charakuru** (Charakuru workshop) workspace, native in the Studio, runs under `npm run dev`. The [workspace](../../apps/studio/vrm/workspace.ts) connects the interface to the [dev API](../../tools/vite-vrm.ts) of the licensed kit, which lives outside the repo: create projects and source images, view the mesh and the VRM, adjust proportions, play animations, the task board, import projects, the ask-an-agent loop, dialogs and settings. How to use it is in the [Studio guide](../studio/guide.md), section Xưởng Charakuru.

## Rules in force

- The interface has only Vietnamese and English (`apps/studio/vrm/lang.ts`, saved in `localStorage` `vesper_vrm_lang_v1`; it does not write the kit's `language`).
- Keep the kit's identity: the logo, the line **Sponsored by Tripo**, the signature **Made by Nano（ナノ）**. Brand images are read from the kit's `charakuru/public/brand` folder through `/__vrm/brand/<file>`, not copied into the repo.
- Change projects only through the kit's API. The build carries neither the kit server nor private data. Do not copy the kit into Git until there is written permission for public distribution.
- Creating a mesh, a rig, a voice, and every paid command needs its own confirmation each time.
- User data lives outside the repo. When testing, do not create projects in the real AppData.

## Still open

- **Compare again when the kit changes.** The full comparison table (153 rows, kit screenshots of each screen) is in `work/vrm-c9/parity.md` and `work/vrm-c9/rea/`, outside Git. The count at `dd64ba5` had 47 rows the same, 56 different, 38 missing. Later rounds finished every chosen item (proportions, ask-an-agent loop, top bar and home screen, dialogs, next step, 3D frame, first step, notifications, language) but the whole table has not been recounted. Recount it with the REA tools before taking a new kit.
- The workshop's partial e2e tests (`work/vrm-c9/*-e2e.mjs`, `work/vrm-c4/late-e2e.mjs`) are outside Git, run on a separate copy, without HMR.

## Testing

Run Vite on loopback with temporary data, and mute before interacting. Tests in the gate: [workshop flow](../../tests/studio-charakuru.mjs) and [blocking wrong-origin access](../../tests/studio-guard.mjs). See the [testing process](../development/testing.md). Stop the server and close the browser after a test run. Do not send asset-creation requests to outside services.
