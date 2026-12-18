# Ghi chú từ studio

Viết từ `/studio`; file này tự sinh lại mỗi lần ghi chú đổi. Dữ liệu đầy đủ: `notes.json`.
Đổi trạng thái: `node tools/studio-note.mjs set <mã> fixed "đã đổi gì, ở file nào"`.

## Rin · Dạng thường

### n20261215-121703-4hk · Xong

Cầm ngược kiếm nên các animation tay phải bị lỗi rất nhiều

- Ở đâu: clip `Idle_Graceful` · nền studio · Azure Tempest
- Ảnh: [shots/n20261215-121703-4hk.jpg](shots/n20261215-121703-4hk.jpg)
- Ghi lúc: 2026-12-15 05:17:03
- Đã sửa: Đã sửa bộ giải tay (tools/blender/rin_rig.py qua tools/patches/rin-grip.py) và xuất lại toàn bộ clip Rin vào game. Cẳng tay không còn vặn quá −78…+90° ở clip nào (trước: 55/60 clip, có clip tới 180°), khuỷu xoay tối đa 95° (trước tới 180°). Đổi lại, ở vài đòn (Katana_Combo_1/3, Heavy, Skill, Sov_Tidefall) lưỡi lệch trung bình 30–37° so với hướng đã dựng. Tư thế nghỉ vẫn kéo mũi kiếm sau hông theo video, nhưng cổ tay giờ tự nhiên; muốn hạ kiếm phía trước thì báo. Ảnh: work/rin-grip/compare-1.jpg. Lui lại: python tools/patches/rin-grip-install.py --remove

### n20261215-123709-s1t · Xong

Tôi muốn cầm thẳng kiếm về phía trước. Hiện tại tay cầm đang sai

- Ở đâu: clip `Idle_Graceful` · 3.22 s · frame 97 · 0.5x · nền studio · Azure Tempest
- Ảnh: [shots/n20261215-123709-s1t.jpg](shots/n20261215-123709-s1t.jpg)
- Ghi lúc: 2026-12-15 05:37:09
- Đã sửa: Idle_Graceful và Walk giờ hạ kiếm thấp, chĩa thẳng phía trước, hơi chếch vào trong. Cổ tay ở tư thế gần như thế thủ, nên khi chuyển giữa nghỉ và đánh hay né, cổ tay không lật (né về nghỉ: 140° xuống 28°). File: tools/patches/rin-grip2.py, đã xuất lại hero.glb. Ảnh: work/rin-grip/compare-pass2.jpg

### n20261215-123800-ior · Xong

Khớp tay xoay như 360 độ vậy

- Ở đâu: clip `Combo_1` · 0.40 s · frame 12 · 0.25x · nền studio · Azure Tempest
- Ảnh: [shots/n20261215-123800-ior.jpg](shots/n20261215-123800-ior.jpg)
- Ghi lúc: 2026-12-15 05:38:00
- Đã sửa: Đã sửa. Bộ giải giờ tính tay cầm kiếm cho cả clip cùng lúc: vai và khuỷu xoay trước, cẳng tay chỉ xoay khi buộc phải, bắt đầu sớm và dàn đều. Combo_1: cổ tay xoay 145° → 40°. Số clip bị xoay nhanh: 37 → 8. Còn lại là lúc chuyển giữa đứng và chạy/lướt (kiếm khi chạy được dựng ngửa tay). Biểu đồ: work/rin-grip/twist-chart.png. Chi tiết: work/rin-grip/PLAN.md

## Rin · Sovereign

### n20261215-121715-hx1 · Mở lại

Cầm ngược kiếm nên các animation tay phải bị lỗi rất nhiều

(2026-12-15) Kiếm hướng ra đằng trước mới đúng

- Ở đâu: clip `Idle_Graceful` · nền studio · Azure Tempest
- Ảnh: [shots/n20261215-121715-hx1.jpg](shots/n20261215-121715-hx1.jpg)
- Ghi lúc: 2026-12-15 05:17:15
- Đã sửa: Đã sửa bộ giải tay (tools/blender/rin_rig.py qua tools/patches/rin-grip.py) và xuất lại toàn bộ clip Rin vào game. Cẳng tay không còn vặn quá −78…+90° ở clip nào (trước: 55/60 clip, có clip tới 180°), khuỷu xoay tối đa 95° (trước tới 180°). Đổi lại, ở vài đòn (Katana_Combo_1/3, Heavy, Skill, Sov_Tidefall) lưỡi lệch trung bình 30–37° so với hướng đã dựng. Tư thế nghỉ vẫn kéo mũi kiếm sau hông theo video, nhưng cổ tay giờ tự nhiên; muốn hạ kiếm phía trước thì báo. Ảnh: work/rin-grip/compare-1.jpg. Lui lại: python tools/patches/rin-grip-install.py --remove

## Qingxiao · Kiếm khách

### n20261215-123210-pes · Xong

Lỗi rig và animation phần 2 cánh tay

- Ở đâu: clip `Run_Loop` · 0.5x · nền studio · Aero
- Ảnh: [shots/n20261215-123210-pes.jpg](shots/n20261215-123210-pes.jpg)
- Ghi lúc: 2026-12-15 05:32:10
- Đã sửa: Đã sửa: tay chạy vung trước-sau theo ngực, khuỷu ra sau, không giơ cánh; xoắn vai 79° → 38°/bước; tay phải không còn chụm vào váy. Sprint, Run_Start/Stop, Turn_Pivot sửa cùng (xoắn vai 253° → 43°). tools/blender/qingxiao_arms.py

### n20261215-123219-wy3 · Đã sửa, chờ bạn xem

Lỗi rig và animation phần 2 cánh tay

(2026-12-15) Tay trái bị lỗi để sau người

- Ở đâu: clip `Idle_Graceful` · 0.5x · nền studio · Aero
- Ảnh: [shots/n20261215-123219-wy3.jpg](shots/n20261215-123219-wy3.jpg)
- Ghi lúc: 2026-12-15 05:32:19
- Đã sửa: Đã sửa: tay trái không còn để sau người. Ở tư thế đứng, đi, né và bị đánh, tay trái buông bên hông trái như tay phải. Trong đòn đánh, khi thân xoay, tay trái được kéo về bên hông. Tay trái còn ra sau người ở 5/47 clip (trước 46): khi tay vung ra sau theo nhịp chạy, tư thế bay ở Sword_Glide_Start/Stop, và 1 khung của MidAir_2. File: tools/blender/qingxiao_arms.py. Ảnh: work/kit/qx-eval/boards2/6-lefthand-a.jpg, 6-lefthand-b.jpg. Lui lại: python tools/patches/wire-qxp7.py --remove

### n20261215-150856-qd2 · Xong

Rig và animation vẫn bị lỗi trang phục

- Ở đâu: clip `Run_Loop` · nền studio · Aero
- Ảnh: [shots/n20261215-150856-qd2.jpg](shots/n20261215-150856-qd2.jpg)
- Ghi lúc: 2026-12-15 08:08:56
- Đã sửa: Đã sửa: lỗi là ống tay áo rộng rủ vào váy ở hông khi chạy. Tay khi chạy giờ cao hơn 6-10 cm, rộng thêm 5 cm, không xoè như cánh. Đo trong game: số khung ống tay chạm váy ở Run_Loop giảm từ 35/44 xuống 22/26 (tay trái/tay phải). Sprint, Run_Start/Stop và Turn_Pivot sửa cùng. File: tools/blender/qingxiao_arms.py. Ảnh: work/kit/qx-eval/boards2/7-run-sleeve.jpg
