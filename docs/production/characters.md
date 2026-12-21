# Characters

The Studio has the following entries. The **Sổ nhân vật** (character book; `apps/studio/characters/registry.ts`, a tab in the **Nhân vật** (character) workspace) records the file, rig root, attachment points and look-at bones of each entry. The Phòng tập starts with Qingxiao by default. Select Tạ Hồi Yến before taking control to use Xuyên Vũ. Each session has one fighter.

| Entry | Type | Code | Notes |
|---|---|---|---|
| Tạ Hồi Yến | Fighter with a private VRM | `projects/studio-demo/content/practice/ta-hoi-yen.ts` | [Xuyên Vũ motions](animation.md) and [setup](assets.md) |
| Qingxiao | Default fighter | `projects/studio-demo/content/practice/team.ts` | The user calls her "Xiao". See below |
| HIYUKI | VRM avatar, Studio only | `apps/studio/avatar.ts` | [Own page](character/hiyuki.md) |
| Tuyết Ly | VRM character, Studio only | `apps/studio/xueli.ts` | Eight VRMA clips and 14 of HIYUKI's Combat moves; see [assets.md](assets.md#tuyết-ly) |
| Suhsin, giant Suhsin | Boss | `projects/studio-demo/content/practice/foxboss.ts` | Built with `pipelines/blender/fox_boss.py`; see [animation.md](animation.md) |
| Tacet Construct | Dummy | `public/assets/dummy.glb` | |

HIYUKI and Tuyết Ly are not fighters: no fight code knows about them. Each stands in her own spot on her own floor disc, only one shows at a time, and each loads the first time she is selected.

## Tạ Hồi Yến

The [controller](../../projects/studio-demo/content/practice/ta-hoi-yen.ts) uses the [local VRM](assets.md) and the same [motions](animation.md) as the timeline. WASD runs, Shift or right click dashes in the input direction or forward, and a left click starts a cut. Click again during a cut to queue the next one or hold for the three-hit chain. Dash travels 2.35 m in open space, grants 340 ms of invulnerability and can chain to an attack after frame 31. A hit from the opponent interrupts the chain.

## Qingxiao

`projects/studio-demo/content/practice/team.ts` is the controller, and `projects/studio-demo/content/vfx/stringblade.ts` is the body. There is no team lineup and no character switching. She does not hold a sword: the jian flies on its own bone `sword_ctrl`, and her two hands command it.

| Key | On the ground | While riding the sword |
| --- | --- | --- |
| Mouse | Four-hit chain | Two air hits, then a dive |
| E | Severing Note · Judgement, 20 s cooldown. During hits 2–3 of the chain or on a counter: Ascendant, lifting her onto the sword | Dive |
| Shift | Dodge | Sword Glide, 20 STA |
| Space | Jump | Dive, 30 STA |
| F | When Qin Heart and Sword Cadence are full, 30 STA: Transcendence. For the next four hits, F or mouse: Heaven's Reckoning | Same as on the ground |
| R | 125 Energy, 25 s cooldown, near the ground: Thiên Sương Vạn Kiếm (the clip is still named `Billows_Beneath_Heaven`) | |

- **The jian** (`projects/studio-demo/content/vfx/flysword.ts`) only shows during the clip's `swordShow` ranges and aims at the real target (`swordAim`). She stops `Q_STANDOFF` from the target and lets the sword fly the rest of the way.
- **Small swords** (`projects/studio-demo/content/vfx/qingswarm.ts`): one instanced mesh and one trail mesh. Formations (fan, halo, hip ring, arrow) exist for as long as the state that owns them; the stances (volley, rain, orbit, pierce) take swords from an earlier formation.
- **Entrance**: the entry attack when Concerto is full, `Intro_Tonality_Shift` ("Ra sân" (entrance) in the Studio's effect list), plays as a stance of its own, without switching characters.
- **Hidden rig**: the old rig `public/assets/qingxiao/qingxiao.glb` runs hidden and keeps the clip clock; the Frostblade body (`projects/studio-demo/content/vfx/frostblade.ts`) is drawn over it.

## Still missing

- Qingxiao: `Victory_Sheathe` still leaves the sword in hand. Nine clips are still motion capture (see [animation.md](animation.md)); smooth transitions between them and the keyframe clips are still missing.
