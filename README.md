# Vesper • Resonance Training

A third-person action game in the browser: one hero (Qingxiao), two bosses, one arena that changes under them. A second hero, Rin, is kept in the studio for testing. Three.js 0.180 (WebGL2), TypeScript, Vite. Everything runs locally; playing needs no Blender and no account.

## Run it

Node 22.12+ and a desktop browser with hardware acceleration.

```sh
npm install
npm run dev
```

- The game: `http://localhost:5173/`
- The second boss, the Fox Incarnate: `http://localhost:5173/?boss=fox`
- The character studio (every model, clip, effect and cutscene, with notes): `http://localhost:5173/studio`

`npm run build` type-checks and writes `dist/`, which contains the game and the studio.

## Controls

| Input | Action |
|---|---|
| WASD | Move, relative to the camera |
| Shift / right mouse | Dodge; hold Shift to sprint afterwards |
| V | Walk / run |
| Alt | Free look: the mouse turns the camera |
| Tab / middle mouse | Lock on |
| 1 / 2 | Studio and test modes: swap to Rin / Qingxiao. A full Concerto triggers an entrance attack |
| Left click | Attack chain. Click as the gold rings meet to parry; click after a perfect dodge to counter |
| E / Q / F / R / Space | The hero's own moves, see below |
| Hold left click | Same as F, when F is ready |
| M / H | Mute / pause and controls |

| | Rin | Qingxiao |
|---|---|---|
| **Click** | Five-hit chain, A1 to A5 | Four-hit flying-sword chain |
| **E** | Nguyệt Hoàn | Severing Note, which can lift her onto the sword in stages 2–3 or after a counter |
| **Q** | Echo | Echo |
| **F** | Hồi Thực; Khai Thực when Thực is full | Transcendence, once both gauges are full |
| **R** | Huyết Nhật | Thiên Sương Vạn Kiếm at 125 Energy |
| **Space** | Jump | Jump or plunge from the sword |

Rin is not in the game since 2026-12-18: `/` starts on Qingxiao and never downloads Rin's model or effects. Rin and the swap are in the studio and under the test switches `?studio`, `?qa` and `?teamQA`.

There is no story any more: no fight event plays a cutscene, changes phase or ends the fight, and a defeated boss stands up again after 2 s. The four boss cutscenes (Mở màn, Sang pha 2, Clash Finisher, Chiến thắng) are items in the studio's tree, where they play and scrub.

The full rules of each kit are in [docs/characters.md](docs/characters.md). Practice attacks and gauge fillers are developer tools; they live in the studio.


## Where things are

| Folder | What | In git |
|---|---|---|
| `src/` | The game; `src/studio/` is the studio, `src/audio/` the sound | yes |
| `public/assets/` | Everything the game loads | yes |
| `tests/` | Browser tests, run on a build | yes |
| `tools/` | Test gate (`tools/test`), motion audits (`tools/audit`), Blender pipelines (`tools/blender`), small utilities | yes |
| `docs/` | How it works and how to change it | yes |
| `notes/studio/` | Notes written in the studio, with their screenshots | yes |
| `assets/raw/` | Source models, not used by the game | no |
| `work/` | Scratch, side builds, reports, and a few pipeline inputs (listed in [docs/assets.md](docs/assets.md)) | no |
| `dist/` | The build | no |

## Documentation

- [docs/architecture.md](docs/architecture.md): the modules, the frame, bosses and arenas, cutscenes, performance rules
- [docs/characters.md](docs/characters.md): kits, bodies and weapons of Rin and Qingxiao
- [docs/animation.md](docs/animation.md): rigs, clips, events, how to export and how to measure motion
- [docs/vfx.md](docs/vfx.md): effect systems and how to add an effect
- [docs/audio.md](docs/audio.md): synthesized effects, file music
- [docs/assets.md](docs/assets.md): what ships, how it is compressed, what must not be compressed
- [docs/testing.md](docs/testing.md): the test gate, probes, URL switches
- [docs/studio.md](docs/studio.md): using the studio (Vietnamese)

Working on the project: the rules are in [AGENTS.md](AGENTS.md), the user's decisions and the open work in [SESSION-STATE.md](SESSION-STATE.md).
