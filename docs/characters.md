# Characters

The squad is Rin (1), Qingxiao (2) and Kaede (3), managed by `src/team.ts`. Each keeps her own health and cooldowns. Hits fill the active hero's Concerto; at 100 the next swap plays an entrance attack.

User-facing names: the user calls Qingxiao "Xiao".

## Rin

`src/dualform.ts`. She has two forms. `?kit=classic` and the showcase play the moveset it replaced (`src/rinclassic.ts`), and `Q`, the dodge, the dash from range and the counter are still shared with it.

| Input | Base form (katana) | Sovereign form (greatsword) |
| --- | --- | --- |
| Click | Four hits. The fourth adds a Gale Scar stack and plants the **Vow** blade | Five stages that build Zeal |
| Hold click or F | Heavy, 20 STA: plants the **Rift** blade | Tidal lunge, 20 STA; click inside the window for the rising cleave |
| E | Skill, 14 s: plants the **Tide** blade. From more than 3.2 m away it is a dash that closes the distance | Maelstrom, then E or R for Tidefall |
| Q | Echo, 9 s: a second attacker strikes without interrupting her | the same |
| Space | Hop. A click in the air plunges and, for 30 STA, recalls every standing blade | Glide, draining STA. Clicks in the air: two sweeps, the second lands |
| R | At 100 Resonance Energy: transform for 12 s; health drops to half | Below 120 Zeal: back to base with the clock held, R again to return. At 120: **Skyrend**, which ends the form |

- **Gale Scar** ticks every 3 s and cannot land the killing blow.
- Each recalled blade leaves a buff until the form ends. **Covenant** (Vow): Gale Scar hits harder and more often. **Sunder** (Rift): hits spread the stack. **Stillwater** (Tide): the dome slows the target's attack clock, and hits no longer stagger her.

**Bodies** (`src/rinforms.ts`). The base and Sovereign bodies have no clips. The rig in `hero.glb` plays every clip, blend and foot plant with its mesh hidden, and the body on show copies the pose: bone rotations away from rest, hips scaled by leg length, then a two-bone solve that puts each ankle over the rig's. With both hands on the grip, the left wrist keeps the rig's offset to the right. Hair and cloth swing on the chains listed in `public/assets/rin/chains.json`. `?rin=classic` and the showcase show the original body; afterimages always use its silhouette.

**Weapons** (`src/rinweapons.ts`). Katana with scabbard, greatsword, its light sheath, and the echo blade used for the planted blades. Their finish is per vertex (`_FINISH`, `_CORE`), not per material.

`src/cutin.ts` can lay prepared video clips over the transformation and Skyrend. The list in `src/cutinfiles.ts` is empty, so nothing is loaded.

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

## Kaede

`src/kaede.ts`. Twenty clips, toon materials of her own (`src/kaedetoon.ts`), a scythe trail and a dissolving afterimage.

| Input | Move |
| --- | --- |
| Click | Four-strike combo, `Scythe_1`–`Scythe_4` |
| E | `Scythe_Heavy` |
| R | Crimson Harvest, once her gauge is full |
| Shift / Space | Dodge back, left or right (no forward roll) / jump |

- She has no F or Q move. Each strike lands from the clip's own hitbox window in `kaede-events.json`.
- Root motion is taken off the skeleton at load and applied to the hero from the events' `root` curves.
- Her sounds come from `src/kaedesfx.ts`, synthesized like all others.

## Known gaps

- Rin: the walk cross-fades into other gaits; pauldrons clip the upper arms when the arms are overhead; straps on the base body stretch in a high leg raise.
- Qingxiao: `Victory_Sheathe` still has the sword in her hand. Nine clips are still motion capture (see [animation.md](animation.md)) and cross-fade with the keyed ones.
- The help card in the game (`H`) lists only Rin and Qingxiao.
