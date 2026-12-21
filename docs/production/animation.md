# Hoạt ảnh

Tài liệu này cho Qingxiao và boss Suhsin. Clip của HIYUKI ở [trang HIYUKI](character/hiyuki.md), của Tuyết Ly ở [assets.md](assets.md#tuyết-ly).

## Trận đấu phát clip thế nào

- Qingxiao là đấu thủ duy nhất. `projects/studio-demo/content/practice/team.ts` gắn phím điều khiển với clip và chạy đồng hồ hành động của cô (gồm hitstop và lúc Studio tua). `projects/studio-demo/content/vfx/stringblade.ts` phát clip trên rig cũ chạy ẩn, rig này điều khiển thân Frostblade.
- Sự kiện của Qingxiao (cửa trúng đòn, cửa hủy, `power`, khóa chân) nằm trong `qingxiao-frostblade-events.json`.

Quy tắc đã rút ra:

- Giữ các kênh xoay trên cùng một nửa mặt cầu quaternion. `tools/glb-quats.mjs` đếm các khóa lệch nửa, `tests/combat-assets.mjs` báo lỗi nếu có. Nén bằng `--level medium`: bộ lọc của mức mặc định làm hỏng điều này.
- Khóa chân là một độ dời tăng dần rồi giảm dần. Bỏ khóa trong một khung trông như cú giật.
- Co giãn clip bắt đầu, dừng và xoay theo thời gian chứ không theo quãng đường, nếu không chân sẽ trượt.

Cách chỉnh từng lần sửa rig và từng clip, kèm số đo trước và sau, nằm trong phần đầu các script và trong git.

## Xuất

Xuất ra thư mục riêng, xem kết quả, rồi mới chép vào `public/`. `B` là `"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"`.

**Qingxiao** (`pipelines/blender/qingxiao.py`), sau đó ba lượt trên file chưa nén, đúng thứ tự:

```sh
QX_OUT="$PWD/work/qx-out" "$B" -b --python pipelines/blender/qingxiao.py
node tools/qx-despike.mjs work/qx-out/qingxiao-anim.glb work/qx-out/a.glb
node tools/qx-arms.mjs work/qx-out/a.glb work/qx-out/b.glb
node tools/qx-polish.mjs work/qx-out/b.glb work/qx-out/c.glb work/qx-out/qingxiao-events.json
npx -y @gltf-transform/cli meshopt work/qx-out/c.glb work/qx-out/d.glb --level medium
node tools/glb-tiny-images.mjs work/qx-out/d.glb work/qx-out/qingxiao.glb
```

Dòng cuối thay sáu ảnh của rig bằng ảnh một pixel: rig này chạy ẩn, mọi lớp đều tắt (`projects/studio-demo/content/vfx/frostblade.ts`), không gì vẽ chúng. Thêm `--magenta` để pixel có màu hồng sẫm, dùng khi cần kiểm trên màn hình.

- Clip có tên trong `KEYED` (`pipelines/blender/qingxiao_keyed.py`) được đặt khóa tay qua bộ giải tư thế chung; `pipelines/blender/qingxiao_polish.py` đặt khóa cho `Walk`. Vẫn là motion capture: `Jump`, `Fall_Loop`, `Land_Soft`, `Sword_Flight_Takeoff`, `Sword_Flight_Land`, `Sword_Glide_Start`, `Sword_Glide_Stop`, `Victory_Sheathe`, `Outro_Depart`.
- `QX_KEYED=0` chỉ xuất motion capture, `QX_KEYED=A,B` chỉ đặt khóa cho các clip đó, `QX_RAW=1` bỏ khóa chân, `QX_FLYSWORD=0` trả kiếm về tay cô.
- Clip đổi nhịp mà có thể hủy muộn hơn thì đánh mạnh hơn theo `power` trong sự kiện, để sát thương mỗi giây không đổi.
- Khi chỉ đổi dáng, giữ nguyên độ dài, thời điểm trúng, cửa hủy và `power`.

**Suhsin**: `pipelines/blender/fox_boss.py -- duel` hoặc `-- colossal` (clip trong `pipelines/blender/fox_clips.py`) ghi vào `tools/blender/out/`; nén bằng meshopt.

## Đo chuyển động

```sh
"$B" -b --python tools/audit/rigaudit.py -- <file.glb> <out.json>
python tools/audit/auditdiff.py before.json after.json plantedPct,slideSpeed,popDeg,lockedFrames
"$B" -b --python tools/audit/popcheck.py -- <file.glb> Clip,Clip
bash tools/audit/board.sh <file.glb> <out.jpg> "ClipA,ClipB" 8
bash tools/audit/look.sh "Stringblade_1,Stringblade_2" side name
```

- `rigaudit` cho từng clip: bàn chân thấp đứng yên bao lâu, chân trên sàn trượt nhanh bao nhiêu, góc xoay lớn nhất của một khớp trong một khung, gối và khuỷu bị khóa, và đường nối của vòng lặp.
- `board.sh` vẽ một dải khung cho mỗi clip. `look.sh` chỉ nướng các clip Qingxiao được nêu tên, mất vài giây.
- Xem từng khung clip của Qingxiao trong Studio: workspace **Hoạt ảnh** → Qingxiao, tab **Soi clip** ở bảng Thuộc tính.
