# Vesper Studio

A studio in the browser for 3D characters, their animation movesets and their effects: two heroes (Rin and Qingxiao), two bosses (the Tacet Construct and Suhsin), three test arenas, a timeline that steps any clip or effect frame by frame, a Lab of measuring tools, notes on the frame, and a Phòng tập (practice room) where you take the controls and fight. Three.js 0.180 (WebGL2), TypeScript, Vite. Everything runs locally; it needs no Blender and no account. The interface is in Vietnamese.

There is no game any more (Studio v2, 2026-12-19): no title, story, win or loss, music or game HUD. The fight stays as the runtime behind every move in the Studio and behind the Phòng tập.

## Run it

Node 22.12+ and a desktop browser with hardware acceleration.

```sh
npm install
npm run dev
```

- The Studio: `http://localhost:5173/` (`/studio` is the same page)
- Straight into the Phòng tập: `http://localhost:5173/?practice`
- Qingxiao alone, without Rin's 34 MB model and effects: `http://localhost:5173/?item=qing`

`npm run build` type-checks and writes `dist/`. How to use the Studio, its keys and its console commands (`window.__studio`): [docs/studio.md](docs/studio.md).

## The Phòng tập

Press **Phòng tập** in the Cảnh drawer, or open `?practice`. The keyboard, the mouse and the camera go to the fight; the Studio's panels fold away and the speaker button (`#mute`, top right) stays. **Esc** or **Thoát điều khiển** gives back the item, clip, time, speed and camera you had. The bar at the bottom picks the opponent: a dummy that never falls, the Tacet Construct fighting back, or Suhsin.

| Input (only in the Phòng tập) | Action |
|---|---|
| WASD | Move, relative to the camera |
| Shift / right mouse | Dodge; hold Shift to sprint afterwards |
| V | Walk / run |
| Alt | Free look: the mouse turns the camera |
| Tab / middle mouse | Lock on |
| 1 / 2 | Swap to Rin / Qingxiao. A full Concerto triggers an entrance attack |
| Left click | Attack chain. Click as the gold rings meet to parry; click after a perfect dodge to counter |
| E / Q / F / R / Space | The hero's own moves, see below |
| Hold left click | Same as F, when F is ready |
| T / X | Practice attacks on or off / reset the fight |

Outside the Phòng tập these keys do nothing; the Studio's own keys work instead (Space plays, R replays, 1 2 3 switch arenas, M mutes, C changes Rin's palette).

| | Rin | Qingxiao |
|---|---|---|
| **Click** | Five-hit chain, A1 to A5 | Four-hit flying-sword chain |
| **E** | Nguyệt Hoàn | Severing Note, which can lift her onto the sword in stages 2–3 or after a counter |
| **Q** | Echo | Echo |
| **F** | Hồi Thực; Khai Thực when Thực is full | Transcendence, once both gauges are full |
| **R** | Huyết Nhật | Thiên Sương Vạn Kiếm at 125 Energy |
| **Space** | Jump | Jump or plunge from the sword |

There is no story: no fight event plays a cutscene, changes phase or ends the fight, and a defeated boss stands up again after 2 s. The four boss cutscenes (Mở màn, Sang pha 2, Clash Finisher, Chiến thắng) are items in the Studio's tree, where they play and scrub.

The full rules of each kit are in [docs/characters.md](docs/characters.md).

## Where things are

| Folder | What | In git |
|---|---|---|
| `src/` | The fight runtime and the scene; `src/studio/` is the Studio's interface, `src/core/` what both share, `src/audio/` the sound | yes |
| `public/assets/` | Models, textures and data the Studio loads | yes |
| `tests/` | Browser tests, run on a build | yes |
| `tools/` | Test gate (`tools/test`), motion audits (`tools/audit`), Blender pipelines (`tools/blender`), small utilities | yes |
| `docs/` | How it works and how to change it | yes |
| `notes/studio/` | Notes written in the Studio, with their screenshots | yes |
| `assets/raw/` | Source models, not loaded by the Studio | no |
| `work/` | Scratch, side builds, reports, and a few pipeline inputs (listed in [docs/assets.md](docs/assets.md)) | no |
| `dist/` | The build | no |

## Documentation

- [docs/architecture.md](docs/architecture.md): the modules, the frame, bosses and arenas, cutscenes, performance rules
- [docs/characters.md](docs/characters.md): kits, bodies and weapons of Rin and Qingxiao
- [docs/animation.md](docs/animation.md): rigs, clips, events, how to export and how to measure motion
- [docs/vfx.md](docs/vfx.md): effect systems and how to add an effect
- [Hybrid Foley, synthesized effects and listening tests](docs/audio.md)
- [docs/assets.md](docs/assets.md): what ships, how it is compressed, what must not be compressed
- [docs/testing.md](docs/testing.md): the test gate, probes, URL switches
- [docs/studio.md](docs/studio.md): using the Studio and the Phòng tập (Vietnamese)

Working on the project: the rules are in [AGENTS.md](AGENTS.md), the user's decisions and the open work in [SESSION-STATE.md](SESSION-STATE.md).
