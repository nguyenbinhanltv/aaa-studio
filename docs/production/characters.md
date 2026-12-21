# Characters

Qingxiao is the only fighter of the Studio (Studio v2: there is no game any more). `projects/studio-demo/content/practice/team.ts` is her controller and `projects/studio-demo/content/vfx/stringblade.ts` her body; there is no party and no swap. The second hero, her weapon and the four boss cutscenes she performed were removed on 2026-12-20 (round R0); they are in git history.

User-facing names: the user calls Qingxiao "Xiao".

## Qingxiao

`projects/studio-demo/content/practice/team.ts` (controller), `projects/studio-demo/content/vfx/stringblade.ts` (body). She does not hold her jian: it flies on a bone of its own, `sword_ctrl`, and her hands direct it.

| Input | On the ground | Riding the sword |
| --- | --- | --- |
| Click | Four-hit chain | Two air attacks, then a plunge |
| E | Severing Note · Judgement, 20 s. During chain hits 2–3 or a counter: Ascendant, which lifts her onto the sword | Plunge |
| Shift | Dodge | Sword Glide, 20 STA |
| Space | Jump | Plunge, 30 STA |
| F | With Qin Heart and Sword Cadence full, 30 STA: Transcendence. Four strikes later, F or click: Heaven's Reckoning | the same |
| R | 125 Energy, 25 s, near the ground: Thiên Sương Vạn Kiếm (the clip is still named `Billows_Beneath_Heaven`) | |

- **The jian** (`projects/studio-demo/content/vfx/flysword.ts`) is shown only inside a clip's `swordShow` windows and is aimed at the real target (`swordAim`). She stops `Q_STANDOFF` from the target and lets the sword travel the rest.
- **Small swords** (`projects/studio-demo/content/vfx/qingswarm.ts`): one instanced mesh and one trail mesh. Formations (fan, halo, hip ring, arrow) last as long as the state that owns them; moves (volley, rain, orbit, pierce) take their swords from a formation first.
- **Entrance**: her full-Concerto entry, `Intro_Tonality_Shift` ("Ra sân" in the Studio's effect list), plays as a move of its own, without a swap.
- **Hidden rig**: the old rig `public/assets/qingxiao/qingxiao.glb` runs hidden and holds the clip clocks; the Frostblade body (`projects/studio-demo/content/vfx/frostblade.ts`) is drawn over it.

## The scythe

Removed on 2026-12-18 at the user's request, with its studio entry and toon material. It belonged to Kaede, a hero removed on 2026-12-17. The shipped file and its material are in git (`git show ed0f902:public/assets/weapons/scythe.glb`, `git show ed0f902:apps/studio/scythetoon.ts`), Kaede's code and model at `git show ba79aac:src/kaede.ts`.

## Known gaps

- Qingxiao: `Victory_Sheathe` still has the sword in her hand. Nine clips are still motion capture (see [animation.md](./animation.md)) and cross-fade with the keyed ones.
