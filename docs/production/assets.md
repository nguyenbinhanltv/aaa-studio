# Tài nguyên

Model nằm trong `public/assets/`. File từ 5 MB trở lên không commit (xem bên dưới). `projects/studio-demo/catalog/assets.json` ghi ID, loại, vị trí, kích thước và SHA-256 của từng file mà bản dựng chép.

## Private Studio Demo character

Tạ Hồi Yến is a private, local VRM. Her [project entry](../../projects/studio-demo/content/characters/ta-hoi-yen.ts) pins the SHA-256 of the approved Charakuru export. The binary is not tracked or copied into the build. In Studio Demo, import the original `Xie-Huiyan-v2.vrm` through the project panel and save. A previous GLB import with identical bytes also works. The project editor accepts self-contained GLB and VRM up to 22 MiB. A reset removes the local reference until the project is restored or the file imported again.

## Những gì có trong bản phát hành

`tools/test/docs.mjs` kiểm số clip và số tam giác trong bảng này.

| File | Clip | Tam giác | Là gì |
|---|---:|---:|---|
| `public/assets/qingxiao-frostblade/qingxiao-frostblade.glb` | 46 (đang đổi) | 336,540 | Thân Qingxiao, vẽ đè lên rig cũ |
| `public/assets/qingxiao/qingxiao.glb` | 47 | 34,431 | Rig cũ của Qingxiao: chạy ẩn và giữ logic trận đấu. Mỗi ảnh chỉ một pixel |
| `public/assets/hiyuki/HIYUKI.glb` | 5 | 82,766 | HIYUKI, avatar VRM của người dùng làm bằng Charakuru: chỉ trong Studio, tải khi được chọn (`apps/studio/avatar.ts`) |
| `public/assets/hiyuki/katana.glb` | 0 | 22,883 | Katana của HIYUKI, trong hệ tọa độ tay cầm (gốc ở chỗ tay phải cầm, lưỡi theo -Z, cạnh sắc theo +Y) |
| `public/assets/hiyuki/saya.glb` | 0 | 16,939 | Vỏ kiếm, cùng hệ tọa độ: cả hai treo trên xương gắn `katana_hip.L` |
| `public/assets/xueli/xueli.vrm` | 0 | 109,121 | Tuyết Ly (VRM 1.0, MToon, 23 chuỗi lò xo, biểu cảm, katana trên `weapon_R`): chỉ trong Studio, tải khi được chọn (`apps/studio/xueli.ts`) |
| `public/assets/boss_fox/boss_fox.glb` | 7 | 28,300 | Suhsin |
| `public/assets/boss_fox/boss_fox_colossal.glb` | 3 | 15,536 | Suhsin khổng lồ |
| `public/assets/dummy.glb` | 0 | 11,708 | Tacet Construct |
| `public/assets/env/sanctuary.glb` | 0 | 55,372 | 18 mảnh dùng lại của sân đấu |
| `public/assets/vfx/vfx_meshes.glb` | 0 | 21,808 | Mesh hiệu ứng |

Kèm theo là các flipbook trong `public/assets/vfx/` (WebP không mất dữ liệu; bản PNG gốc ở `assets/raw/vfx/`, ngoài git và bản dựng). Không có nhạc. Hiệu ứng âm của trận đấu tổng hợp bằng code (xem [audio.md](audio.md)); file âm duy nhất của phần này là kho foley CC0 `projects/studio-demo/content/audio/foley-bank.wav` ([giấy phép](../../LICENSES/foley.md)). Lời thoại và bản phối sẵn của HIYUKI là WAV, MP3, OGG trong `projects/studio-demo/content/characters/hiyuki-*/` (xem [trang HIYUKI](character/hiyuki.md)).

## Model không có trong git

Model từ 5 MB trở lên không commit (`.gitignore` liệt kê chúng). Bản clone mới thiếu chúng: dựng lại mỗi file từ pipeline của nó. Bản sao của phiên bản ngày 2026-12-18 nằm trong `assets/raw/shipped/` (rig cũ ở đó còn ảnh).

| File | Dựng lại bằng |
|---|---|
| `public/assets/qingxiao-frostblade/qingxiao-frostblade.glb` | Pipeline Xiao trong `work/xiao-kit/` và `work/xiao-rig/` (thân từ `work/xiao-frostblade-01/`) |
| `public/assets/qingxiao/qingxiao.glb` | `pipelines/blender/qingxiao.py` và các lượt trong [animation.md](animation.md) |
| `public/assets/hiyuki/HIYUKI.glb` | Ngoài repo này, trong `D:\METAGRIT\charakuru-avatar` (xem bên dưới) |
| `public/assets/xueli/xueli.vrm` | `work/xueli/v01/16/coat_fit.py` ghi `xueli-r11.vrm` ở đó (xem bên dưới) |

Các phiên bản trước còn trong git đến commit `b61aad9`. Một worktree mới không có các file này: chép chúng từ thư mục chính trước khi dựng hoặc kiểm.

### HIYUKI

Nguồn của avatar là nhân vật Charakuru `c_6omuh0o7` (file blend gốc trong thư mục dữ liệu của kit). Script pipeline nằm trong `D:\METAGRIT\charakuru-avatar\tools\`; kết quả sửa được là `work-local/motion/motion-final.blend`, đầu ra ở `export/`. Mỗi bước chạy dạng `blender -b <in> --python <script> -- <args>`:

1. **retarget-clip.py**: bốn clip preset của Tripo (`walk`, `idle`, `wave_goodbye_01`, `cheer`, do Tripo retarget lên auto-rig của cô và **sample-clip.py** lấy mẫu) chuyển sang rig VRM, tư thế nghỉ khớp từng xương (ra `motion.blend`).
2. **motion-finish.py**: nâng hoặc hạ hông từng khung để đế giày thấp hơn chạm sàn, rồi mô phỏng lò xo VRM 1.0 của chính rig (13 chuỗi, 10 collider) ở 48 Hz và đặt khóa, để áo choàng, tóc và ruy băng rủ và lắc mà không cần runtime VRM (ra `motion-final.blend`). **motion-check.py** đo tiếp xúc đế giày và độ gập khớp.
3. **export-hiyuki.py**: `export/HIYUKI.glb` (MToon thay bằng material thường cùng texture, texture WebP, 26 morph mặt) và một VRMA cho mỗi clip trong `export/vrma/`. Chép GLB vào `public/assets/hiyuki/`.

Studio vẽ cô bằng material toon hai tông lấy từ texture màu gốc, gần với dáng MToon trong kit.

Katana và vỏ lấy từ Shadow Katana của Meshy, tách, co tỉ lệ và khớp vào tay cô trong `work/hiyuki-katana/` (`NOTES.md` ghi mọi bước). `work/hiyuki-katana/tools/fit-shadow.py` thêm xương gắn `katana_grip.R` (tay phải) và `katana_hip.L` (hông trái) vào `motion-final.blend` và lưu `hiyuki-shadow.blend`; `work/hiyuki-katana/tools/export-katana.py` xuất `katana.glb`, `saya.glb` và HIYUKI.glb (bản có hai xương gắn) từ file đó. Hai đạo cụ dưới 5 MB nên được commit.

Clip Iai `ue_katana_iai` nằm trong HIYUKI.glb. Các clip khác của cô là dữ liệu nén trong `projects/studio-demo/content/characters/hiyuki-*/`, dựng bằng các pipeline nêu ở [trang HIYUKI](character/hiyuki.md).

### Tuyết Ly

Nhân vật nguyên bản dựng trong Blender từ concept (không dùng Tripo hay Charakuru). Mọi bước, phép kiểm và lần duyệt ở `work/xueli/v01/` (`log.md`, và `16/ANIM-PLAN.md` cho hoạt ảnh). `work/xueli/v01/16/grip_fit.py` đặt katana vào nắm tay phải (`xueli-16-r1.blend`); `work/xueli/v01/16/sleeve_fit.py` thêm ba chuỗi lò xo mỗi tay áo cho phần túi rủ của tay áo rộng (`xueli-16-r2.blend`); bước cuối `work/xueli/v01/16/coat_fit.py` cho áo dài bảy chuỗi trên bề mặt, trọng số pha mượt quanh thân, rồi xuất `xueli-r11.vrm`; chép nó thành `public/assets/xueli/xueli.vrm`.

Tám clip của cô là file VRMA dưới 300 KB, commit trong `public/assets/xueli/`. `work/xueli/v01/16/run_clip.sh <clip>` dựng một clip từ `work/xueli/v01/16/anim_gen.py` (khóa, IK hai đoạn ở mọi khung, xuất từ Blender) và kiểm với cách three-vrm phát. `xueli_walk` và `xueli_run` lặp tại chỗ: chân lùi 1 m/s và 3 m/s, đúng tốc độ gốc của cô di chuyển (trong Studio khi tắt "Tại chỗ"). Mười bốn clip `xueli_hyk_<mã>.vrma` là động tác Combat của HIYUKI (`projects/studio-demo/content/effects/hiyuki-combat/kit.mjs`, trừ IN và OUT), chuyển sang ở 60 Hz bằng `work/xueli/v01/16/combat/retarget.py`, chạy trong Blender trên `xueli-16-r1.blend` với `work/hiyuki-combat/Hiyuki.glb`; chép đầu ra vào `public/assets/xueli/`.

## Nén

`node tools/optimize-assets.mjs` đổi texture màu sang WebP; `--check` liệt kê trạng thái. Lệnh chỉ đụng file chưa có WebP, nên chạy lại sau khi pipeline xuất lại một file.

**Không lượng tử hóa vị trí, không chạy gltfpack hay `gltf-transform meshopt`** trên mesh hiệu ứng. Shader của chúng đọc `position` theo mét và các thuộc tính riêng `_CORE`, `_FINISH`, `_INKW`, `_INKC`. Các công cụ đó làm hỏng chúng mà không báo lỗi. Model có hoạt ảnh (`qingxiao`, Suhsin) và sân đấu được nén bằng meshopt, và bộ nạp của chúng cần điều đó.

Để thu nhỏ một model như vậy mà không đổi giá trị nào: `node tools/glb-meshopt-lossless.mjs <in.glb> <out.glb>`. Lệnh nén geometry, morph target và hoạt ảnh, không lượng tử hóa, không lọc, không sắp xếp lại, và kiểm mọi buffer view giải nén ra đúng byte cũ.

`gltf-transform webp` trên file meshopt ghi lại geometry ở dạng chưa nén. Dùng `tools/glb-splice-images.py` để đặt ảnh mới vào file gốc.

## Script ghi đè `public/`

Các script này ghi vào `public/assets/` ngay khi chạy, và vài script cũ hơn file đang phát hành. Kiểm `git status` sau khi chạy và khôi phục bằng git.

| Script | Ghi | Còn dùng? |
|---|---|---|
| `pipelines/blender/vfx_kit.py` | `public/assets/vfx/` | có |
| `tools/bake_flipbooks.py`, rồi `node tools/optimize-assets.mjs vfx/` | PNG vào `assets/raw/vfx/`, rồi WebP vào `public/assets/vfx/` | có |
| `pipelines/blender/sanctuary.py` | `crowns.json` và các ảnh PNG; model ghi ra `work/sanctuary.glb` | có |
| `pipelines/blender/qingxiao.py` | file sự kiện, trừ khi đặt `QX_OUT` | có, xem [animation.md](animation.md) |
| `pipelines/blender/weapons_tripo.py` | thư mục vũ khí trong public/assets, nay không còn | **không**: không còn file vũ khí nào phát hành; `pipelines/blender/jian.py` vẫn dùng hàm trợ giúp của nó |

Kiếm của Xiao dựng bằng code (`projects/studio-demo/content/vfx/spirit-jian.ts`, `packages/animation/sword-rig.ts`). File jian cũ (qingxiao_jian.glb) còn trong git trước 2026-12-18; `pipelines/blender/jian.py` và `pipelines/blender/jian_game.py` là script đã dựng nó.

Sân đấu: `blender -b --python-exit-code 1 -P pipelines/blender/sanctuary.py`, rồi `gltf-transform meshopt work/sanctuary.glb public/assets/env/sanctuary.glb`.

## Đầu vào pipeline giữ trong `work/`

Để thu gọn thư mục của một mốc đã xong (bỏ EXR, cache và chuỗi khung, giữ `.blend`, GLB, ZIP, phim và bảng duyệt): `node tools/work-prune.mjs <thư mục>` liệt kê những gì sẽ xóa, `--apply` xóa hẳn.

`work/` là chỗ làm việc ngoài git, nhưng các mục sau là đầu vào. Không xóa khi dọn dẹp:

- Môi trường Python mà `work/xiao-anim/ruler_x.py` chạy (đường dẫn ghi trong script đó)
- `work/boss_fox/fox-rigged.glb`: Suhsin
- `work/weapons/`: nguồn của jian và các vũ khí khác
- `work/kit/backup-cleanup-2/`: texture trước khi đổi sang WebP
- Các thư mục của Rin: `work/rin04-m04`, `work/rin04-m05`, `work/rin04-m08`, `work/rin04-m08a1`, `work/rin03-eclipse08G`, `work/rin-chain`, `work/rin-pure`, `work/rin-pose` và `work/rin-niji-material05` (có khóa). Người dùng quyết giữ lại (2026-12-18), kể cả sau khi Rin bị gỡ khỏi Studio.
