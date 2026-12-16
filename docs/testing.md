# Testing

Tests open a finished build in headless Chrome, muted. They never need `dist/`: build aside and point them at it.

## The full gate

```sh
bash tools/test/locked.sh bash tools/test/suite.sh <name> [build|nobuild]
```

It checks the documents, type-checks, builds into `work/<name>`, runs every test below and then the other modes. It takes over ten minutes. The log is `work/logs/<name>.log`. It exits 1 and lists the parts if anything failed.

`locked.sh` holds `work/.perf-lock`, so two sessions do not measure at the same time. Only the owner removes the lock.

## One test

`DIST` is the build to test (default `dist`):

```sh
npx vite build --outDir work/dist-mine --emptyOutDir
DIST=work/dist-mine node tests/dualform.mjs
```

| Test | Covers |
|---|---|
| `tests/combat-assets.mjs` | Clip and event names, travel, hit windows, quaternion sides, effect meshes (no build needed) |
| `tests/smoke.mjs` | The classic kit, dodge, parry, HUD, frame times |
| `tests/team.mjs` | Qingxiao, swapping, music and sound loading |
| `tests/dualform.mjs` | Rin's two forms, every move, bodies and ankles |
| `tests/kaede.mjs`, `tests/kaede-step6.mjs` | Kaede |
| `tests/cutscenes.mjs` | The boss sequences, played, skipped and triggered |
| `tests/studio.mjs` | The studio, about 5 minutes |
| `tools/test/modes.mjs` | `?rin=classic`, `?kit=classic`, `?showcase` and the trailer capture load and play without errors |
| `tools/test/docs.mjs` | Paths, links, switches and counts named in the documents |

Not in the gate: `tests/stress.mjs` (area skills on top of each other), `tests/maps.mjs` (the fox's arenas), `tests/vistas.mjs` (pictures of the arena).

## Reading frame times

- Nothing else may run: no game in a visible browser pane, no second test, no build. On a busy machine the frame-time checks fail at random.
- Before calling something a regression, run the old and the new build in turn, several times.
- Screenshots slow the page down. Leave `SCREENSHOTS` and `SHOTS` unset when timing.

## Probes

| Command | Tells you |
|---|---|
| `node tools/test/loadtime.mjs work/<name> [runs] [mbps]` | Cold load over a throttled link, and megabytes fetched |
| `node tools/test/probe-load.mjs work/<name>` | Failed requests and console errors while loading |
| `node tools/test/probe-frame.mjs [devUrl]` | Programs linked mid-fight (should be 0), texture uploads per frame |
| `node tools/test/profile.mjs [devUrl]` | CPU time per frame by file and function |
| `node tools/probe.mjs`, `node tools/trace.mjs` | Frame times per action; a Chrome trace of one key press. Both read `dist/` |

## URL switches

| Switch | Effect |
|---|---|
| `?boss=fox` | Start on the fox |
| `?story=0` | No automatic cutscenes |
| `?hp=0.52`, `?vib=15` | Start the boss at that health (0–1) or vibration (0–100) |
| `?rate=0.2` | The whole game in slow motion |
| `?kit=classic`, `?rin=classic` | Rin's older moveset; her original body |
| `?blend=classic` | Rin without the runtime smoothing |
| `?cutin=0` | No video overlays |
| `?studio` | Same as `/studio`, developer keys on |
| `?qa` | The test steps the frames (`tools/rig-qa.mjs`) |
| `?formQA`, `?teamQA` | State on `canvas.dataset`, and handles such as `window.__form` and `window.__qingQA` |
| `?showcase=1&ratio=16x9` | Trailer capture, see [trailer.md](trailer.md) |
