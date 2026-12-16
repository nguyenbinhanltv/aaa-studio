# Characters

The squad is Rin (1) and Qingxiao (2), managed by `src/team.ts`. Each keeps her own health and cooldowns. Hits fill the active hero's Concerto; at 100 the next swap plays an entrance attack.

User-facing names: the user calls Qingxiao "Xiao".

## Rin Golden Eclipse 03

The arena and Studio share the 08G LOD1 character and its 93-bone rig. The relic follows `J_Bip_R_Hand`. Movement clips keep the hand pose from `Held_Ready`. The game uses the chest and head anchors to frame Rin.

| Input | Action | Animation |
| --- | --- | --- |
| Click | Three-hit chain | `Held_Atk_01` through `Held_Atk_03` |
| Shift | Dash or directional dodge when locked on | `Dash`, `DodgeL`, `DodgeR`, `DodgeBack` |
| E | Eclipse Ring closes the distance. Cooldown 4 s | `Held_Skill_R` |
| F | Eclipse Strike spends 100 charge | `Held_Atk_03` |
| R | Blood Eclipse. Cooldown 18 s | `Held_Burst` |
| Q | Party Echo. Cooldown 9 s | Continues the current take |
| Space | Jump | Vertical motion over the ready pose |

Studio exposes the 18 native takes under Hoạt ảnh. Use the effects tab to preview gameplay actions. The clash and victory scenes reuse `Held_Burst` and `T01` respectively.

## Qingxiao

`src/team.ts` (controller), `src/stringblade.ts` (body). She does not hold her jian: it flies on a bone of its own, `sword_ctrl`, and her hands direct it.

| Input | On the ground | Riding the sword |
| --- | --- | --- |
| Click | Four-hit chain | Two air attacks, then a plunge |
| E | Severing Note · Judgement, 20 s. During chain hits 2–3 or a counter: Ascendant, which lifts her onto the sword | Plunge |
| Shift | Dodge | Sword Glide, 20 STA |
| Space | Jump | Plunge, 30 STA |
| F | With Qin Heart and Sword Cadence full, 30 STA: Transcendence. Four strikes later, F or click: Heaven's Reckoning | the same |
| R | 125 Energy, 25 s, near the ground: Billows Beneath Heaven | |

- **The jian** (`src/flysword.ts`) is shown only inside a clip's `swordShow` windows and is aimed at the real target (`swordAim`). She stops `Q_STANDOFF` from the target and lets the sword travel the rest.
- **Small swords** (`src/qingswarm.ts`): one instanced mesh and one trail mesh. Formations (fan, halo, hip ring, arrow) last as long as the state that owns them; moves (volley, rain, orbit, pierce) take their swords from a formation first.
- The file still contains an unused scabbard, hidden in the game.

## The scythe

`public/assets/weapons/scythe.glb`: 2.4 m, one mesh with its grip bone at the origin and `scythe_tip` / `scythe_hilt` markers. It belonged to Kaede, a third hero removed on 2026-12-17; the user kept the weapon. No hero carries it. The studio shows it on the weapon stand with its own toon material (`src/studio/scythetoon.ts`). Kaede's code and model are in git: `git show ba79aac:src/kaede.ts`.

## Known gaps

- Qingxiao: `Victory_Sheathe` still has the sword in her hand. Nine clips are still motion capture (see [animation.md](animation.md)) and cross-fade with the keyed ones.
