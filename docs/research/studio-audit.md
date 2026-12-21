# Rà soát khởi động và workspace

Danh sách lỗi mà bài quét `tests/studio-sweep.mjs` tìm ra trên Studio, và kết quả hiện tại của từng lỗi. Số thứ tự cố định: mã và bài kiểm trích dẫn theo số hàng. Trạng thái chung ở [trang tổng quan](../overview/current-state.md), cách chạy bài quét ở [quy trình kiểm thử](../development/testing.md).

## Bài quét

```
LOCK_NAME=<tên> bash tools/test/queued.sh timeout 2400 node tests/studio-sweep.mjs work/<name> strict boot ui items commands dev
LOCK_NAME=<tên> bash tools/test/queued.sh timeout 900 node tests/studio-sweep.mjs work/<name> record shots --shots work/<name>/shots
```

Cổng chạy bài quét ở chế độ chặn (`strict`): đỏ khi có lỗi trang, lỗi console, HTTP ≥ 400, lệnh ném lỗi hoặc còn chạy sau 25 s, hộp thoại, tải file, lớp nổi bị che, canvas của một bảng vẽ ra ngoài bảng, hay HUD hoặc chữ game cũ hiện ngoài Phòng tập. Bước quá 15 s chỉ được ghi. Lượt quét gần nhất trong cổng: 0 lỗi, một bước chậm được ghi (`fx.again` 15,0 s, phát lại Thiên Sương Vạn Kiếm đang lặp ở tốc độ ¼).

Bài quét không chạy những lệnh vào điều khiển trực tiếp của Phòng tập (`practice.enter`), mở hộp chọn file, tải file, ghi clipboard hoặc chạy script của skill VFX (`dossier.*`, đã kiểm trong `tests/studio-vfx.mjs`).

## Danh sách lỗi

| # | Lỗi khi phát hiện | Kết quả hiện tại |
|---|---|---|
| 1 | Màn tải là của game ("V E S P E R / Synchronizing…"), Studio không có màn tải riêng. | **Đóng.** Khung Studio tĩnh trong `index.html` hiện ở 0,5 s, màn tải theo bước ở `apps/studio/boot-screen.ts`; `tests/studio-boot.mjs` trong cổng. |
| 2 | Chưa có khung Studio trước khi sẵn sàng: `#studio` không hiện ở 0,5 s, 1,5 s, 3 s. | **Đóng.** `#studio` hiện từ 0,5 s. |
| 3 | Trang game cũ (`#panel`, HUD "Lv. 80", "Lv. 90") hiện sau màn tải trong lúc tải. | **Đóng.** HUD và bảng trận đấu dựng bằng mã, chỉ có ở `?qa` và Phòng tập. |
| 4 | Tải lâu và tải cả trận đấu cũ: `/` sẵn sàng ở 15–18 s. | **Một phần.** `/` là trang dự án, "Mở dự án" hiện ở 0,1–0,2 s, không GLB, không game. `?project=studio-demo` sẵn sàng ở 3,5–11,0 s (trung vị 3,7 s) nhưng vẫn tải chunk trận đấu và Suhsin (`boss_fox.glb`, `boss_fox_colossal.glb`), 46,3 MB, theo `startSet` của `projects/studio-demo/content/items.ts`. `&item=qing` 2,9–3,6 s, 44,1 MB, không trận đấu; `&item=hiyuki` 4,7–7,3 s, 73 MB. **Còn:** cho Studio Demo không chỉ định mục mở như `&item=qing`; đổi kỳ vọng của nhiều bài trong cổng. |
| 5 | Tiêu đề tab là của game trong lúc tải. | **Đóng.** "Vesper Studio" lúc tải, "Vesper Studio · <mục>" khi sẵn sàng. |
| 6 | HUD trận đấu hiện trong Studio trên Đấu trường cũ. | **Đóng.** HUD chỉ hiện trong Phòng tập khi bật "HUD trận đấu". |
| 7 | Nút "Nền tối" của tab Số đo mở Đấu trường cũ thay vì nền tối. | **Đóng.** `measure.dark` đổi sân chung sang Tối. |
| 8 | Lớp nổi Cảnh mang nút trận đấu (chọn boss, Cho boss đánh, Đặt lại trận đấu) ở mọi workspace. | **Đóng.** Các nút này ở ô duyệt của Phòng tập (`tests/practice.mjs`). |
| 9 | Mọi workspace hiện cùng một cây mục. | **Đóng.** Mỗi workspace có hợp đồng ô duyệt riêng (`apps/studio/workspaces.ts`). |
| 10 | Thanh bên thiếu Xưởng Charakuru và Thư viện SFX. | **Đóng.** Bảy workspace; Xưởng Charakuru có chỗ cả trên bản build (báo cần `npm run dev`). |
| 11 | Thư viện VFX: khung xem là nhân vật trên sân chính; thẻ tham khảo vẽ trên nền tối riêng. | **Đóng.** Phòng thử chỉ ở Thư viện VFX. 98 ảnh thẻ chụp lại trên sân chung (Tối) bằng `tools/studio/vfx-thumbs.mjs`, sha256 của 98 hiệu ứng không đổi (`tests/vfx-library.mjs`). Phòng tham khảo có sàn không ghi depth (`solid: false`) nên phần dưới mặt đất của fire-explosion, energy-burst, shockwave hiện lại (`tests/vfx-vendor-all.mjs` 98/98). |
| 12 | Tên thẻ Thư viện VFX bị cắt chân ở 1920x1080. | **Đóng.** Một hàng thẻ vừa dock. |
| 13 | Kỹ năng VFX trùng nút với Thư viện VFX. | **Đóng.** Hai workspace chỉ chung Ghi chú và Hiệu năng (`tests/lib/studio-ui-workspaces.mjs`). |
| 14 | Tab Shader mở trên vật liệu không thuộc mục đang xem. | **Đóng.** Tab Shader mở trên vật liệu đang hiện của mục. |
| 15 | Sổ nhân vật: cột nhãn quá hẹp, nhãn bẻ từng chữ. | **Đóng.** Không nhãn nào bẻ dòng ở 1366x768 và 1920x1080 (`tests/studio-character.mjs`). |
| 16 | Nhân vật chưa có tab Vật liệu và LOD. | **Đóng.** Có cả hai; `__studio.ui.list()` liệt kê mọi tab trong hợp đồng workspace nên bài quét mở chúng. |
| 17 | Chưa có Thư viện SFX. | **Đóng.** Thư viện SFX: 146 âm, nghe dưới `#mute`, đo ngoại tuyến (`tests/studio-sfx.mjs`). |
| 18 | Mỗi nơi một phông: cảnh chính, thẻ thư viện, phòng VFX, xưởng VRM. | **Đóng.** Sân chung cho mọi mục, xưởng VRM, phòng tham khảo và mọi phòng VFX (`apps/studio/vfx/labhost.ts` dựng sân bằng `look`). `tests/studio-stagekit.mjs` phần 7 (`__studio.vfx.roomStage()`): 12 phòng ở Tối và Sáng lệch góc khung 0–2 mức so với cảnh chính, trừ Tứ Linh. Ngoài sân theo thiết kế: cảnh duel của Nhật thực và ba phòng phim. |
| 19 | Phòng tập: ô duyệt là cây mục đầy đủ, chưa có chọn đối thủ, phông thử, công tắc HUD. | **Đóng.** Ô duyệt là bảng điều khiển: đấu sĩ, đối thủ, phông thử, nút trận đấu, "HUD trận đấu". |
| 20 | Xưởng Charakuru đè lên khung xem nhưng không làm chủ khung Studio, giao diện và sân riêng. | **Đóng.** Xưởng là workspace, mở dưới thanh trên, sân qua `look`; lớp Cảnh và Âm thanh mở đè lên xưởng. |
| 21 | Cây mục trên máy dev có thêm nhóm "Skill của tôi" và "Công cụ". | **Đóng.** Nhóm "Công cụ" đã bỏ. "Skill của tôi" chỉ có trên máy dev theo thiết kế, trong cây của Kỹ năng VFX. |

## Chưa quét được

- 52 lệnh không bao giờ mở: cần tham số mà bảng lệnh không đưa lựa chọn (`item.choose`, `skill.layer`, `rig.mode`, `ref.mode`, `vfx.pick`, `notes.accept`…) hoặc chỉ bật khi có thứ đang mở (`time.mark*`, `anim.markers.*`, `practice.leave`, `task.cancel`…). Danh sách đầy đủ ở dòng "not run" của log và `commands.disabled` trong báo cáo JSON.
- Thao tác trong tab ngoài bảng lệnh: kéo thả, thanh trượt, nút mang tham số.
- Phòng tập ở chế độ điều khiển trực tiếp, hộp chọn file, tải file, clipboard.
- Bên trong Xưởng Charakuru: bài quét chỉ mở xưởng và trả lời hộp chọn agent lần đầu; các bước của xưởng thuộc `tests/studio-charakuru.mjs`.
