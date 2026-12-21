# Characters

The Studio has the following entries. The **Sổ nhân vật** (character book; `apps/studio/characters/registry.ts`, a tab in the **Nhân vật** (character) workspace) records the file, rig root, attachment points and look-at bones of each entry.

| Entry | Type | Code | Notes |
|---|---|---|---|
| Tạ Hồi Yến | Fighter with a private VRM | `projects/studio-demo/content/practice/ta-hoi-yen.ts` | [Xuyên Vũ motions](animation.md) and [setup](assets.md) |
| Stand-in | Placeholder fighter | `projects/studio-demo/content/practice/stand-in.ts` | Fights for every item but Tạ Hồi Yến. See below |
| HIYUKI | VRM avatar, Studio only | `apps/studio/avatar.ts` | [Own page](character/hiyuki.md) |
| Tacet Construct | Dummy | `public/assets/dummy.glb` | |

HIYUKI is not a fighter: no fight code knows about her. She stands in her own spot on her own floor disc and loads the first time she is selected. Tạ Hồi Yến stands on a spot of her own the same way, and fights as herself in the **Phòng tập**.

## Stand-in

Qingxiao (the default fighter, called "Xiao" by the user), Suhsin (both her duel and colossal forms), Tuyết Ly and Qingxiao's two swords, Kiếm linh and Đại kiếm Thiên Sương, were removed on 2026-12-21 at the user's word, with their files, pipelines, tools and tests (git tag `before-xiao-removal`; models and work folders in `D:\claude-archive\xiao-removed`). The fight layer stays with a stand-in: a grey mannequin about 1.7 m tall in the hero group. WASD walks it (1.6 m/s), Shift runs it (4.5 m/s), the construct can hit it (a short flinch), and Q is still the party's Echo. It has no clips, attacks, skills or gauges: every other move key shows "Chưa có đấu thủ: đấu thủ tạm không có chiêu". The HUD names it "Đấu thủ tạm". It hides while Tạ Hồi Yến fights.

## Still missing

- A real fighter to replace the stand-in.
