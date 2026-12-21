# Nhân vật

Studio có các mục sau. Sổ nhân vật (`apps/studio/characters/registry.ts`, tab ở workspace Nhân vật) ghi file, gốc rig, điểm gắn và xương hướng nhìn của từng mục.

| Mục | Loại | Mã | Ghi chú |
|---|---|---|---|
| Qingxiao | Đấu thủ duy nhất | `projects/studio-demo/content/practice/team.ts` | Người dùng gọi là "Xiao". Xem bên dưới |
| HIYUKI | Avatar VRM, chỉ trong Studio | `apps/studio/avatar.ts` | [Trang riêng](character/hiyuki.md) |
| Tuyết Ly | Nhân vật VRM, chỉ trong Studio | `apps/studio/xueli.ts` | Tám clip VRMA và 14 động tác Combat của HIYUKI, xem [assets.md](assets.md#tuyết-ly) |
| Suhsin, Suhsin khổng lồ | Boss | `projects/studio-demo/content/practice/foxboss.ts` | Dựng bằng `pipelines/blender/fox_boss.py`, xem [animation.md](animation.md) |
| Tacet Construct | Hình nộm | `public/assets/dummy.glb` | |

HIYUKI và Tuyết Ly không phải đấu thủ: không mã trận đấu nào biết họ. Mỗi người đứng ở chỗ riêng trên đĩa sàn của mình, chỉ hiện một người mỗi lúc, và tải lần đầu khi được chọn.

## Qingxiao

`projects/studio-demo/content/practice/team.ts` là bộ điều khiển, `projects/studio-demo/content/vfx/stringblade.ts` là thân. Không có đội hình và không đổi nhân vật. Cô không cầm kiếm: thanh jian bay trên xương riêng `sword_ctrl`, hai tay chỉ huy nó.

| Phím | Trên mặt đất | Khi cưỡi kiếm |
| --- | --- | --- |
| Chuột | Chuỗi bốn đòn | Hai đòn trên không rồi lao xuống |
| E | Severing Note · Judgement, hồi 20 s. Trong đòn 2–3 của chuỗi hoặc khi phản: Ascendant, nâng cô lên kiếm | Lao xuống |
| Shift | Né | Sword Glide, 20 STA |
| Space | Nhảy | Lao xuống, 30 STA |
| F | Khi Qin Heart và Sword Cadence đầy, 30 STA: Transcendence. Bốn đòn sau đó, F hoặc chuột: Heaven's Reckoning | Như trên mặt đất |
| R | 125 Energy, hồi 25 s, gần mặt đất: Thiên Sương Vạn Kiếm (clip vẫn tên `Billows_Beneath_Heaven`) | |

- **Thanh jian** (`projects/studio-demo/content/vfx/flysword.ts`) chỉ hiện trong các khoảng `swordShow` của clip và nhắm vào mục tiêu thật (`swordAim`). Cô dừng cách mục tiêu `Q_STANDOFF` và để kiếm bay nốt quãng còn lại.
- **Kiếm nhỏ** (`projects/studio-demo/content/vfx/qingswarm.ts`): một instanced mesh và một mesh vệt. Đội hình (quạt, vầng, vòng hông, mũi tên) tồn tại theo trạng thái sở hữu nó; các thế (loạt bắn, mưa, quỹ đạo, xuyên) lấy kiếm từ một đội hình trước.
- **Ra sân**: đòn vào sân khi đầy Concerto, `Intro_Tonality_Shift` ("Ra sân" trong danh sách hiệu ứng của Studio), phát như một thế riêng, không đổi người.
- **Rig ẩn**: rig cũ `public/assets/qingxiao/qingxiao.glb` chạy ẩn và giữ đồng hồ clip; thân Frostblade (`projects/studio-demo/content/vfx/frostblade.ts`) vẽ đè lên nó.

## Điểm còn thiếu

- Qingxiao: `Victory_Sheathe` vẫn để kiếm trên tay. Chín clip vẫn là motion capture (xem [animation.md](animation.md)) và chuyển mượt sang các clip keyframe.
