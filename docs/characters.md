# Characters

Rin and Qingxiao are both characters of the Studio (Studio v2: there is no game any more, and the 2026-12-18 decision to keep Rin out of the game lapsed with it). Rin is on stage on every page whose item needs her (`?item=rin`, a cutscene, `w:eclipse`) and on every page without `?item` (Studio v2 G9b; before it, every page but Qingxiao's own items, plan D1). `src/boot.ts` decides this once from the table in `src/core/items.ts` (`withRin`); without Rin, `src/actors.ts` uses the stand-in `src/rin04/absent.ts` instead of importing `src/rin04/player.ts`, so the page downloads none of her model, code or effect data, `src/team.ts` starts on Qingxiao and refuses every swap, the roster shows one card, and the boss sequences (all staged for Rin, and since Studio v2 G3 only Studio items) cannot play. Choosing a Rin item there loads her in the page (Studio v2 G9c): her model and effects take the stand-in's place, her afterimages and Qingxiao's swap double of her are made again, `src/team.ts` stops refusing swaps (`join()`) and the sequences can play; the roster keeps its one card and the HUD portrait made at start-up. The page does not reload.


Where Rin is on stage, the squad is Rin (1) and Qingxiao (2), managed by `src/team.ts`. Each keeps her own health and cooldowns. Hits fill the active hero's Concerto; at 100 the next swap plays an entrance attack.

User-facing names: the user calls Qingxiao "Xiao".

## Rin (Rin04 + W04)

The arena and Studio share one file, `src/rin04/Rin04.glb`: a 183-bone body rig, the W04 sword on a skin of its own, and 45 clips (the approved kit plus older M05 takes for roles the kit has no clip for). Clips are in place; their root travel and hit frames are in `src/rin04/clips.json`. Rin04 replaced the 08G model on 2026-12-17 (`git show 0d125fa` and earlier for 08G).

- `src/rin04/kit.ts`: every move's clip, wind-up, hits, power, guard, range and hit-stop, plus Hồi Thực, Toàn Thực and the Nhật Quỹ dial.
- `src/rin04/player.ts`, `motion.ts`, `shade.ts`: the mixer, the clip clocks and the M09 look.
- `src/rin04/presentation.ts` and `src/rin04/vfx/`: her effects.

The chain is A1 to A5 on click. E is Nguyệt Hoàn, F is Hồi Thực (Khai Thực when Thực is full), R is Huyết Nhật. The approved kit, with every move's name and frame, is in `work/rin-express/kit/`.

## Qingxiao

`src/team.ts` (controller), `src/stringblade.ts` (body). She does not hold her jian: it flies on a bone of its own, `sword_ctrl`, and her hands direct it.

| Input | On the ground | Riding the sword |
| --- | --- | --- |
| Click | Four-hit chain | Two air attacks, then a plunge |
| E | Severing Note · Judgement, 20 s. During chain hits 2–3 or a counter: Ascendant, which lifts her onto the sword | Plunge |
| Shift | Dodge | Sword Glide, 20 STA |
| Space | Jump | Plunge, 30 STA |
| F | With Qin Heart and Sword Cadence full, 30 STA: Transcendence. Four strikes later, F or click: Heaven's Reckoning | the same |
| R | 125 Energy, 25 s, near the ground: Thiên Sương Vạn Kiếm (the clip is still named `Billows_Beneath_Heaven`) | |

- **The jian** (`src/flysword.ts`) is shown only inside a clip's `swordShow` windows and is aimed at the real target (`swordAim`). She stops `Q_STANDOFF` from the target and lets the sword travel the rest.
- **Small swords** (`src/qingswarm.ts`): one instanced mesh and one trail mesh. Formations (fan, halo, hip ring, arrow) last as long as the state that owns them; moves (volley, rain, orbit, pierce) take their swords from a formation first.

## The scythe

Removed on 2026-12-18 at the user's request, with its studio entry and toon material. It belonged to Kaede, a third hero removed on 2026-12-17. The shipped file and its material are in git (`git show ed0f902:public/assets/weapons/scythe.glb`, `git show ed0f902:src/studio/scythetoon.ts`), Kaede's code and model at `git show ba79aac:src/kaede.ts`.

## Known gaps

- Qingxiao: `Victory_Sheathe` still has the sword in her hand. Nine clips are still motion capture (see [animation.md](animation.md)) and cross-fade with the keyed ones.
