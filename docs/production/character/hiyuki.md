# HIYUKI

HIYUKI is the user's VRM avatar, made with Charakuru and exported as its own GLB. She exists only in the Studio and is not a fighter: she stands in her own spot on her floor disc, does not enter the **Phòng tập** (training room), and has no attack keys or damage. All of her data loads the first time HIYUKI is selected.

**There are fast flashes** in several sword sets. Turn on **Giảm chớp** (reduce flashes) in the **Âm thanh** (audio) panel to lower the light of the trails, particles and flare layers in Iai, Combat, Twin and R1. The Studio must be muted when testing: press `M` or the speaker button before playing.

## Viewing in the Studio

| To view | Workspace → where to select |
|---|---|
| Every clip (acting, sword, Combat) | **Hoạt ảnh** (animation) → the **Nhân vật** (character) box, select HIYUKI → the clip list, by the groups below. The **Tìm clip** (find clip) box accepts "Tuyết Mai" to filter the sword sets |
| Sword moves with contact marks | **Kỹ năng VFX** (VFX skills) → HIYUKI → the move list. The **Chiêu hoàn chỉnh** (complete moves) group has 13 entries: Iai, 7 Twin moves, 2 Hồng Nguyệt variants and 3 R1 moves. The other groups hold Combat moves and sub-segments |
| Iai sound cues | **Thư viện SFX** (SFX library) → the HIYUKI cue, with its start frame on the sword clip |
| Model, rig, attachment points | **Nhân vật** → **Sổ nhân vật** (character book) → HIYUKI |

Open a clip directly by address, for example the Combat routine: `/?project=studio-demo&ws=animation&item=hiyuki&clip=HYK_DEMO&loop=1`. Change `clip` to a clip name from the tables below.

On the transport row, the **Toàn thân** (full body) view follows the move's own camera. **Tại chỗ** (in place) removes the forward travel on the floor but keeps the hip bob and the jump height; turn it off to see the real travel. Uncheck **VFX** in the move's panel to see the hands, feet and sword tip.

## Model and props

| File | Contents |
|---|---|
| `public/assets/hiyuki/HIYUKI.glb` | 5 original clips (`idle`, `walk`, `cheer`, `wave_goodbye_01`, `ue_katana_iai`), 138 joints, 26 face morphs `EA_*` (blink on both sides and on each side, eyes, brows, mouth corners, vowels `EA_aa/ih/ou/ee/oh`), two attachment bones `katana_grip.R` and `katana_hip.L`. Not in git: rebuild it by the [steps below](#rebuilding-the-model) |
| `public/assets/hiyuki/katana.glb`, `saya.glb` | Sword and scabbard in the grip coordinate frame. The scabbard is always on the left hip. When a clip needs the sword in hand, the sword moves to `katana_grip.R` |

`projects/studio-demo/studio/avatar.ts` loads the model, attaches the sword, builds the clip list and loads the sets below. At load time, `projects/studio-demo/content/characters/hiyuki-katana/fit.ts` adjusts finger angles on the sword-holding channels and interpolates the neck-area weights on the in-memory GLB. When you export the model again, check the mesh names, vertex counts and scale in this file.

### Rebuilding the model

`HIYUKI.glb` is over 5 MB, so it is [not in Git](../assets.md#models-not-in-git): `.gitignore` names it and `projects/studio-demo/catalog/sources.json` lists it in `optional`. Copies of the 2026-12-18 versions are in `assets/raw/shipped/`, and earlier versions are in Git up to commit `b61aad9`. It is built outside this repository, in `D:\METAGRIT\charakuru-avatar`.

The avatar's source is the Charakuru character `c_6omuh0o7` (the original blend file is in the kit's data folder). The pipeline scripts are in `D:\METAGRIT\charakuru-avatar\tools\`; the editable result is `work-local/motion/motion-final.blend`, and the output goes to `export/`. Each step runs as `blender -b <in> --python <script> -- <args>`:

1. **retarget-clip.py**: the four Tripo preset clips (`walk`, `idle`, `wave_goodbye_01`, `cheer`, retargeted by Tripo onto her auto-rig and sampled by **sample-clip.py**) are moved to the VRM rig, with the rest pose matched bone by bone (output `motion.blend`).
2. **motion-finish.py**: raises or lowers the hips per frame so the lower shoe sole touches the floor, then simulates the rig's own VRM 1.0 springs (13 chains, 10 colliders) at 48 Hz and keys them, so the cloak, hair and ribbons hang and sway without a VRM runtime (output `motion-final.blend`). **motion-check.py** measures shoe-sole contact and joint bend.
3. **export-hiyuki.py**: `export/HIYUKI.glb` (MToon replaced by a regular material with the same textures, WebP textures, 26 face morphs) and one VRMA per clip in `export/vrma/`. Copy the GLB into `public/assets/hiyuki/`.

The Studio draws her with a two-tone toon material taken from the original color texture, close to the MToon look in the kit.

The katana and scabbard come from the Shadow Katana the user made with Meshy ([record](../../../LICENSES/user-models.md)), split, scaled down and fitted to her hand in `work/hiyuki-katana/` (`NOTES.md` records every step). `work/hiyuki-katana/tools/fit-shadow.py` adds the attachment bones `katana_grip.R` (right hand) and `katana_hip.L` (left hip) to `motion-final.blend` and saves `hiyuki-shadow.blend`; `work/hiyuki-katana/tools/export-katana.py` exports `katana.glb`, `saya.glb` and HIYUKI.glb (the version with the two attachment bones) from that file. The two props are under 5 MB, so they are committed.

The Iai clip `ue_katana_iai` is in HIYUKI.glb. Her other clips are compressed data in `projects/studio-demo/content/characters/hiyuki-*/`, built by the pipelines listed on this page.

## Acting and dialogue

The approved [locomotion pack](../../planning/gait-motion.md) adds `gait.json.gz` alongside `acting.json.gz`. The original Walk C remains the reference. Studio substitutes the adjusted hips track and registers the jog and two-way transition under **Di chuyển**.

Code: `projects/studio-demo/content/characters/hiyuki-performance/`. Motion, facial expressions and voice marks are in `acting.json.gz`, with one WAV per line. The body is built in code on top of the Idle loop, the face uses the 26 existing morphs, and the mouth shapes follow the vowels of the recording. Scrubbing stops the voice, pausing freezes the mouth, and muting means nothing plays. Rebuild and check: [projects/studio-demo/pipelines/hiyuki-iai](../../../projects/studio-demo/pipelines/hiyuki-iai/README.md).

After the [gait set](../../planning/gait-motion.md) was approved, **HIYUKI → Hoạt ảnh → Di chuyển** (movement) holds Đi bộ (Walk C with the hip height adjusted), Chạy nhẹ (light jog) and Đi bộ → Chạy nhẹ → Đi bộ. The pack `gait.json.gz` adds to `acting.json.gz`. The original Walk C stays as the comparison reference.

| Group | Clip | Label | Length | Line |
|---|---|---|---:|---|
| Biểu cảm (expression) | `idle` | Đứng chờ (standing by) | 12.3 s, loop | |
| Di chuyển (movement) | `walk` | Đi bộ (walk; Walk C with the hip height adjusted) | 11.2 s, loop | |
| Di chuyển | `jog` | Chạy nhẹ (jog) | 2.8 s, loop | |
| Di chuyển | `walk_jog` | Đi bộ → Chạy nhẹ → Đi bộ | 6.53 s, loop | |
| Biểu cảm | `cheer` | Cổ vũ (cheer) | 11.6 s | ありがとう。 |
| Biểu cảm | `wave_goodbye_01` | Ngồi vẫy tay (sitting wave; with chair and footrest) | 5.3 s | またね。 |
| Biểu cảm | `greet` | Chào đón (welcome) | 2.4 s | おかえり。 |
| Biểu cảm | `idle_saya` | Chạm vỏ kiếm (touch scabbard) | 4.8 s | |
| Biểu cảm | `listen` | Lắng nghe (listen) | 2.0 s | うん、聞いてる。 |
| Thế kiếm (sword stance) | `ready` | Vào thế (take stance) | 1.6 s | 行きます。 |
| Thế kiếm | `guard_idle` | Thế thủ (guard) | 3.2 s, loop | |
| Thế kiếm | `evade_side` | Né ngang (side dodge; travels 35.4 cm with Tại chỗ off) | 0.9 s | |
| Thế kiếm | `hit_light` | Trúng đòn nhẹ (light hit) | 0.85 s | |
| Thế kiếm | `victory` | An tâm (at ease) | 3.6 s | もう、大丈夫。 |
| Quyến rũ (allure) | `allure_glance` | Liếc nhìn (glance) | 4.0 s | ふふ…見とれてた？ |
| Quyến rũ | `allure_hair` | Vén tóc (brush hair aside) | 4.65 s | 近くで見ても、いいのよ？ |
| Quyến rũ | `allure_secret` | Bí mật (secret) | 4.23 s | …これは、内緒ね。 |
| Quyến rũ | `allure_tease` | Ngại ngùng (shy) | 4.75 s | そんなに見つめたら、照れちゃう。 |
| Quyến rũ | `allure_lean` | Ở lại thêm (stay a little longer) | 5.72 s | ねえ…もう少しだけ、そばにいて。 |
| Quyến rũ | `allure_bye` | Hẹn gặp lại (see you again) | 4.42 s | また来てね。待ってるから。 |

The first four clips are retargeted Tripo presets. The other clips and every facial expression were made for her. The six Quyến rũ clips are a body layer placed on the end of the Idle loop, so they finish exactly on Idle's first frame. The left sword hand stays still because the scabbard is on the left hip; gestures use the right hand. Content limit: allure means confidence, light teasing, eye contact and slow timing, with no adult content (the 九州そら voice terms forbid use for sexual services and anything against 公序良俗).

## Tuyết Mai sword sets

All sword sets share the rig, sword and scabbard on the HIYUKI stage, run at 60 Hz (Iai at 30 Hz), and use the same Tuyết Mai palette. The orange marks on the timeline are contact beats.

### Iai

Clip `ue_katana_iai`, label **Iai katana (9.9 s)**, group **Tuyết Mai · Kiếm**: 297 frames at 30 Hz, sword in the right hand. The line 「凍れ。」 starts at f128. The effects are in `projects/studio-demo/content/characters/hiyuki-katana/` (`fx.ts`, `prims.ts`, the dummy in `dummy.ts`, marks in `timing.ts`). The sound is a synthesized cue in `sfx-cues.ts`, rendered from the same table in the browser and offline with `node projects/studio-demo/pipelines/audio/hiyuki-katana.mjs`. On localhost, the audition panel (`audition.ts`) lets you compare the local katana takes; without that pack the Studio uses CC0 Foley and synthesized sound.

### Five Twin sets, Lôi Trảm and Thủy Trảm

Code: `projects/studio-demo/content/characters/hiyuki-twin/`. Each set has one continuous clip in the **Tuyết Mai · Kiếm** group and sub-segments in the **Tuyết Mai · <set name>** group. The sub-segments are cut from the same clock as the continuous clip. Each set has its own dark stage, a pre-mixed audio track and VFX code shared with the standalone viewer. Switching to another clip brings back the previous stage.

| Set | Clip | Frames | Sub-segments | Contact marks | Lines |
|---|---|---:|---|---|---|
| Hồng Tinh | `Hiyuki_Rose` | 425 | U01–U12 | 87, 112, 125, 134, 150, 165, 209 | 見切った。 / 終わりね。 |
| Ngọc Liệt | `Hiyuki_Jade` | 992 | J01–J11 | 193, 239, 278, 325, 354, 583, 682 | 風よ、集え。 / 砕け。 / 静かに眠れ。 |
| Tử Đoạn | `Hiyuki_Violet` | 360 | D01–D12 | 61, 99, 120, 156, 179, 196, 208 | 逃がさない。 / 沈め。 / そこまで。 |
| Hồng Nguyệt | `Hiyuki_Moon` | 250 | N01–N10 | 30, 50, 76, 91, 122, 140, 220 | 舞え。 / 三日月。 / さらば。 |
| Tinh Liên | `Hiyuki_Star` | 340 | L01–L13 | 22, 36, 51, 74, 88, 99, 157, 204 | 行け。 / 輝け。 / 終わりよ。 |
| Lôi Trảm R3 | `Hiyuki_Lightning` | 326 | LT01–LT04 | 38, 58, 80, 104, 130, 158 | |
| Thủy Trảm R2 | `Hiyuki_Water` | 1080 | WS01–WS05 | 342, 529, 555, 656 | |

- Hồng Nguyệt also has `Hiyuki_Moon_02` and `Hiyuki_Moon_03` (group **Tuyết Mai · Hồng Nguyệt · Biến thể**): same bones and timing, different scratches, slash rays and halo.
- Tinh Liên switches to a close-up on its own in the Toàn thân view. Strong flashes in Tử Đoạn f198–207 and Tinh Liên f153–169.
- The motion is built with keyframes and IK, taking shoulder and hip direction and leg bend from MediaPipe when detection is reliable enough. Reference video analysis: [reference video research](../../research/hiyuki-references.md).
- Rebuild and standalone packs: [Song kiếm (twin swords)](../../../projects/studio-demo/pipelines/hiyuki-twin/README.md), [Lôi Trảm](../../../projects/studio-demo/pipelines/hiyuki-lightning/README.md), [Thủy Trảm](../../../projects/studio-demo/pipelines/hiyuki-water/README.md). Lôi Trảm and Thủy Trảm enter the Studio through `node projects/studio-demo/pipelines/hiyuki-twin/elements-pack.mjs`.

### Three R1 moves

Code: `projects/studio-demo/content/characters/hiyuki-r1/`, group **Tuyết Mai · Kiếm · R1**. The move's panel has the **Điện ảnh** (cinematic) or **Góc rộng** (wide) view, the **VFX** button, and for Hỏa Luân also the **B · Va chạm** (B · impact; default) or **A · Gió xoáy** (A · whirlwind) sound.

| Move | Clip | Frames | Marks to watch | Line |
|---|---|---:|---|---|
| [Lôi Giáng](../../../projects/studio-demo/pipelines/hiyuki-loi-giang/README.md) | `Hiyuki_Loi_Giang` | 416 | Downward cut at 231, lightning at 238 | 轟け！ |
| [Ảnh Liệt](../../../projects/studio-demo/pipelines/hiyuki-anh-liet/README.md) | `Hiyuki_Anh_Liet` | 451 | Six cuts 195–240, ground hit 288 | これで、終わり！ |
| [Hỏa Luân](../../../projects/studio-demo/pipelines/hiyuki-hoa-luan/README.md) | `Hiyuki_Hoa_Luan` | 251 | Contact 68, flare 72, fire wave 79 | 咲け！ |

Pack the motion, sword paths and sound into the Studio: `node projects/studio-demo/pipelines/hiyuki-student10/studio.mjs`.

### Combat

Code: `projects/studio-demo/content/characters/hiyuki-combat/`, moves and links in `projects/studio-demo/content/effects/hiyuki-combat/kit.mjs`. Full guide: [Kiếm chiến đấu (combat sword)](../../../projects/studio-demo/pipelines/hiyuki-combat/README.md).

- Group **Tuyết Mai · Combat · Phối hợp**: **Bài diễn liên hoàn** (linked routine; `HYK_DEMO`, 18 moves from draw to sheathe), **Tự nối đòn** (link it yourself; `HYK_LINK`) and seven chains: Tam liên, Nhánh nặng, Gạt và phản, Rút tầm và truy kích, Song kích trên không, Lách trái và đánh trả, Cắt chuỗi để né (triple chain, heavy branch, parry and counter, back off and pursue, double air strike, left sidestep and strike back, cancel the chain into a dodge).
- Group **Tuyết Mai · Combat · Động tác**: 16 `HYK_<mã>` clips (`<mã>` = the move code).
- The routine's panel has four target modes (Không bia, Trong tầm, Đỡ kiếm, Ngoài tầm: no target, in range, blocking, out of range), eight camera angles, **Vệt kiếm** (sword trail) and **Điểm khớp** (joint points). **Tự nối đòn** takes commands in the link window shown next to the button; scrub back to branch, and use **Về thế thủ** (back to guard) to start again.

| Code | Name | Frames | Contact | Links |
|---|---|---:|---:|---|
| G | Thủ kiếm (guard, loop) | 120 | | opens every move |
| A1 | Quét ngang (horizontal sweep) | 42 | 16 | A2 f24, dodge f28 |
| A2 | Vớt ngược (reverse upswing) | 40 | 13 | A3 or H1 f23, dodge f27 |
| A3 | Chém hạ gối (low kneeling cut) | 66 | 25 | dodge f50 |
| H1 | Bổ trọng kiếm (heavy downward cut) | 78 | 40 | dodge f59 |
| EL / ER | Lách trái / Lách phải (sidestep left / right) | 32 | | A1 f24 |
| EB | Lùi tránh (back step) | 38 | | S1 f30 |
| D1 | Gạt kiếm (parry) | 34 | | C1 f17 if the parry lands |
| C1 | Phản một tay (one-hand counter) | 46 | 15 | dodge f34 |
| S1 | Xoay áp sát (spin in close) | 52 | 24 | S2 f35, dodge f40 |
| S2 | Bổ chéo (diagonal cut) | 60 | 26 | dodge f46 |
| J1 | Bật bổ (jumping cut) | 68 | 40 | J2 f52, dodge f58 |
| J2 | Bật trả (jumping return) | 58 | 30 | dodge f48 |
| IN / OUT | Tuốt kiếm / Tra kiếm (draw / sheathe) | 70 / 84 | | |

A command is accepted from 6 frames before to 3 frames after the link mark. A missed parry locks C1. Lines: はっ！ (A1), そこっ！ (parry), 遅い！ (C1 alone), 断つ！ (H1), 逃がさない！ (J1).

## Voice

Every line in the Studio is synthesized on the machine with **VOICEVOX:九州そら**: ノーマル (16), except the six Quyến rũ lines, which use あまあま (15). There is no TTS at runtime. A video or release with the voice must credit **VOICEVOX:九州そら**. The standalone Hồng Tinh and Ngọc Liệt packs (outside the Studio) keep the AivisSpeech コハク voice. Workflow: [VOICEVOX](../../../pipelines/voice/voicevox/README.md), [AivisSpeech](../../../pipelines/voice/aivis/README.md).

## Tuyết Mai palette

The colors are set in `projects/studio-demo/content/characters/hiyuki-katana/prims.ts` and in the Combat, Twin and R1 effects.

| Color | Role |
|---|---|
| Snow `#F5FCFF` | Narrow steel core, the brightest cut point |
| Ice blue `#82DEFF` | Trail body, the sword's direction of travel |
| Mist violet `#A69AE8` | Cooling tail and shadow after a change of direction |
| Plum pink `#FF548C` | Accent on finishing cuts (A3, S2, H1, J2, the last stroke of Iai) and plum petals |
| Gold dust `#FFD793` | Steel on steel, block and parry sparks |

## Testing

Run headless and muted from the repo root:

| Command | Checks |
|---|---|
| `node projects/studio-demo/tests/browser/hiyuki-performance.mjs` | Acting and Quyến rũ sets: all clips present, voice marks, scrubbing, pause, mute |
| `node projects/studio-demo/tests/browser/hiyuki-kohaku.mjs` | Iai voice and cues |
| `node projects/studio-demo/tests/browser/hiyuki-twin.mjs` | Five Twin sets, Lôi Trảm, Thủy Trảm |
| `node projects/studio-demo/tests/browser/hiyuki-r1.mjs` | Three R1 moves |
| `node projects/studio-demo/tests/browser/hiyuki-combat.mjs` | Combat: routine switching, scrubbing, links, sword position |
| `node projects/studio-demo/tests/hiyuki-contacts.mjs` | 16 moves, 95 link pairs: fingers on the hilt, wrist, planted foot, neck edge, sword tip |

`projects/studio-demo/tests/browser/hiyuki-twin.mjs` and `projects/studio-demo/tests/browser/hiyuki-r1.mjs` also accept a build folder path to check the packaged build.

## Approved milestones

- Acting set (2026-12-20): the user approved up to Ngồi vẫy tay version D and handed over self-approval for the rest; eight Biểu cảm and Thế kiếm moves and six lines V01–V06 went into the Studio.
- Quyến rũ (2026-12-20): the user chose the あまあま voice for all six lines and approved the body and the full video. Measured: foot slide ≤ 1.3 mm, lips off the voice by ≤ 1 frame at 60 fps.
- Combat: the plan, the standalone version and the Studio version were all approved. Hits the target at f16 when the target is 1.25 m away.
- Tuyết Mai (2026-12-20): the project owner approved and handed over implementation: fix the fingers passing through the hilt (deepest remaining about 1 mm), fix the neck seam, shared palette, eight combat lines.
- Iai: version v12 fixes the landing with two-bone IK; the ice trail, the diagonal cut stroke and the shattering crystals are timed to the reference video.
