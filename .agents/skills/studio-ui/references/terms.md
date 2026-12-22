# Thuật ngữ của Studio

Giao diện Studio viết tiếng Việt, câu thường, viết hoa chữ đầu câu và tên riêng. Tên riêng của nhân vật, chiêu, clip
và sản phẩm giữ nguyên (HIYUKI, Tacet Construct, Hiyuki_Loi_Giang, Charakuru). Bảng này là nguồn của
`scripts/check-ui.mjs`: một chuỗi trong mã đúng bằng một từ ở cột **Không dùng** bị báo, và một chuỗi chứa một nhãn ở
bảng **Chữ của game cũ** bị báo. Thêm dòng khi có từ mới; giữ mỗi từ trong dấu backtick.

## Bảng thuật ngữ

| Dùng | Không dùng | Ghi chú |
|---|---|---|
| Đấu thủ tạm | `Stand-in`, `Placeholder` | The fight's stand-in fighter since 2026-12-21 (`projects/studio-demo/content/practice/stand-in.ts`), "Chưa có chiêu" under it. Qingxiao and Suhsin, with their entries here, were removed that day. |
| Hình nộm | `Mục tiêu`, `Dummy` | Tacet Construct đứng yên trước mặt, không đánh trả (lệnh `fx.dummy`, chip của Phòng tập). |
| Tacet Construct | `Construct` | Tên riêng, giữ tiếng Anh. |
| Phòng tập | `Practice`, `Luyện tập` | Workspace `arena`; "điều khiển trực tiếp" là lúc Phòng tập giữ phím và chuột. |
| Vào trận | `Điều khiển trực tiếp` (nhãn nút) | Nút vào Phòng tập (lệnh `practice.enter`). |
| Né, Đỡ, Phá thế | `DODGE`, `PARRY`, `BREAK` | Báo trước đỏ, báo trước vàng, đối thủ vỡ thế (HUD trận đấu). |
| Hoạt ảnh | `Animation`, `Hoạt hình` | Workspace `animation`. |
| Kỹ năng VFX | `Skill VFX` | Workspace `vfx`: chiêu của một nhân vật. |
| Thư viện VFX | `VFX Library` | Workspace `library`: phòng thử và 98 thẻ tham khảo. |
| Thư viện SFX | `SFX Library` | Workspace `sfx`. |
| Xưởng nhân vật | `Xưởng Charakuru`, `Xưởng VRM`, `Avatar Studio` | Workspace `charakuru` (vòng A3): nhân vật VRM dựng theo bước. Xưởng VRM cũ (lệnh `vrm.legacy`) đã bỏ ở vòng A9. |
| Nhờ agent | `Gửi agent`, `Ask agent` | Nút tạo lời nhờ ở tab Bước; "Chép lời nhờ" là nút chép và tạo lời nhờ trong hộp thoại. |
| Tiến trình | `Progress`, `Tiến độ` | Tab dock của Xưởng nhân vật: việc đang nhờ và Nhật ký. |
| Làm lại từ bước này | `Remake`, `Làm lại từ đầu` | Đưa nhân vật về bước đang xem lại (trên chính nó hoặc trên bản sao). |
| Tỉ lệ | `Tỷ lệ`, `Proportion` | Bước 4 của Xưởng nhân vật (vòng A5): cỡ và chỗ của đầu và thân, đo bằng thước. |
| Ảnh ba mặt | `Three-view`, `Ảnh 3 mặt` | Ảnh chính diện, bên phải, sau lưng của nhân vật, đặt sau mô hình ở khung Chính diện và Bên phải của bước Tỉ lệ. |
| Ảnh mốc | `Baseline`, `Lưu mốc`, `So với mốc` | Tab So sánh (UX10): ảnh của một chiêu lưu trước khi sửa, để so với bây giờ. "Mốc" một mình là dấu trên dòng thời gian. |
| Ảnh nguồn | `Ảnh gốc`, `Source` | Bước 1 · Nguồn của Xưởng nhân vật (vòng A4): ảnh agent dựa vào để vẽ 8 ảnh. |
| Dấu, Chỗ cần sửa | `Annotation` | Bước 2 · Ảnh: bút, khoanh, mũi tên, ghi chú, làm lại cả ảnh; mỗi dấu có một ghi chú có số. |
| Xương chuẩn, Xương đung đưa | `Humanoid bone`, `Spring bone`, `Xương lò xo` | Bước Rig của Xưởng nhân vật (vòng A6): xương humanoid của VRM và xương tóc, váy... có lò xo. |
| Khẩu hình | `Viseme`, `Nguyên âm` | A I U E O của bước Biểu cảm. |
| Độ xoay mắt | `Gaze range`, `Tầm nhìn` | Mắt xoay xa bao nhiêu (50–250 %), lưu cùng nhân vật và ghi vào lookAt của VRM xuất. |
| Chuyển động | `Motion`, `Hoạt cảnh` | Bước Chạy thử: Đi bộ, Đứng chờ, Đứng yên và VRMA người dùng thêm. |
| Giao diện | `Theme`, `Chủ đề` | Màu của các bảng: **Sáng**, **Tối**, **Theo máy** (lệnh `theme.set`, `theme.next`, UX2). Khác **Phông**, nền của sân 3D. |
| Theo máy | `System`, `Hệ thống` | Giao diện theo cài đặt sáng tối của máy tính. |
| Ngôn ngữ | `Language` | Tiếng của giao diện: **Tiếng Việt**, **English** (lệnh `lang.set`, `lang.next`). Tên mỗi tiếng luôn viết bằng chính tiếng đó. |
| Danh mục | `Browser` | Bảng trái (`data-ui="browser"`). |
| Thuộc tính | `Inspector` | Bảng phải (`data-ui="inspector"`). |
| Công cụ đo | `Dock`, `Lab` | Bảng dưới (`data-ui="dock"`); trong câu có thể gọi "bảng dưới". |
| Lớp nổi | `Popover`, `Ngăn kéo` | Cảnh, Âm thanh: đè lên viewport, Esc đóng. |
| Góc nhìn | `View`, `State`, `Trạng thái` | Chỗ đang xem của dự án: mục, workspace, clip hoặc chiêu, sân, máy quay (U4.5). Lưu cùng dự án. |
| Cửa sổ này, Cửa sổ kia, cửa sổ khác | `Mine`, `Theirs` | Hai cửa sổ trình duyệt cùng mở một dự án (U4.5). |
| Ghi chú | `Notes`, `Note` | |
| Về chỗ ghi chú | `Go to note`, `Mở ghi chú` | Nút đầu của mỗi thẻ ghi chú (lệnh `notes.go`, U1.5): về đúng mục, clip, frame, camera lúc ghi. |
| Viết tiếp, Bỏ ghi chú | `Keep editing`, `Discard` | Hộp hỏi khi đóng một ghi chú đang viết dở (U1.5). |
| Đã sửa, chờ bạn xem | `Fixed`, `Chờ duyệt` | Trạng thái `fixed` sau khi agent sửa; bộ lọc ghi tắt "Chờ bạn xem". |
| Chờ bạn duyệt | `Pending`, `Chờ duyệt` | Bước của tab Hồ sơ (`apps/studio/vfx/dossier.ts`) mà `log.md` ghi là chờ duyệt: bạn duyệt trong chat. Khác "Đã sửa, chờ bạn xem" của ghi chú. |
| Hiệu năng | `Perf`, `Performance` | Tab dock. |
| Hoàn tác, Làm lại | `Undo`, `Redo` | Ctrl+Z, Ctrl+Shift+Z. |
| Ô tìm | `Command palette`, `Palette`, `Bảng lệnh` | Ctrl+K, giữa thanh trên: tìm chiêu, clip, âm, hiệu ứng theo tên và chạy mọi lệnh. Tên hộp là "Tìm". |
| Bố cục bảng | `Layout` | Lớp nổi ở thanh trên: hiện, ẩn từng bảng, "Chữ ở thanh bên", "Ẩn mọi bảng". |
| Tạo hình, Diễn và đánh, Thư viện | `Create`, `Library` | Ba nhóm của thanh bên (`RAIL` trong `apps/studio/workspaces.ts`). |
| Khớp nhất, Vừa dùng | `Best match`, `Kết quả tốt nhất`, `Recent` | Nhóm của Ô tìm: các dòng khớp chữ đang gõ, tốt nhất trước (U3.12); các lệnh vừa chạy, khi chưa gõ gì. |
| Hướng dẫn | `Help`, `Trợ giúp nhanh` | Thẻ của phím ?. Nhóm lệnh vẫn tên "Trợ giúp". |
| Tắt tiếng, Bật tiếng | `Mute`, `Unmute` | Nút `#mute`, phím M. |
| Âm lượng, Tổng, Hiệu ứng, Lời thoại | `Volume`, `Master`, `Voice` | Lớp nổi của nút Bảng âm lượng. |
| Nghe, Nghe như trong trận | `Play`, `Nghe mẫu` | Thư viện SFX (UX12): mẫu gốc; qua bộ trộn của trận đấu với Mức phát của dự án. |
| Mức phát | `Gain`, `Level` | Mức của một âm trong dự án, 0 đến 200 %. |
| Hiển thị | `Display` | |
| Giảm chớp | `Reduce flash` | `#reduceFlash`, lệnh `scene.reduceFlash`. |
| Sân chung, Sáng, Tối | `Studio backdrop`, `Nền studio` | Sân nền của mọi workspace (`apps/studio/stagekit/`). |
| Phông thử | `Arena` | Sân chung, Sân thủy mặc, Đấu trường cũ: chỉ trong Phòng tập. |
| Chiêu | `Move`, `Skill` | Một đòn trong danh sách chiêu (`data-fx`). |
| Nguồn hiệu ứng | `Effect source` | Thứ các công cụ VFX nhận (U2.2, `apps/studio/vfx/sources.ts`): chiêu trận đấu, đoạn có hiệu ứng (take), nguồn thử. Tua tự do, Mô phỏng lại, chạy bằng trận đấu là ba kiểu tua của nó. |
| Clip | `Animation clip` | Mã clip giữ nguyên, gắn `translate="no"`. |
| Frame | `Khung` | "tới 1 frame", "frame đầu". |
| Mốc | `Marker` | Trúng đòn, vung, hit-stop, hủy đòn, cắt máy, ghi chú trên thanh thời gian. |
| Đo tất cả | `Measure all` | Lệnh `perf.measureAll`. |
| Dừng | `Stop` | Nút của việc dài (lệnh `task.cancel`). |
| Về khung, Đang giữ khung, Tiếp | `Hold`, `Resume` | "Về khung N" của chiêu do trận đấu chạy: phát lại theo bước 1/60 s rồi giữ ở bước N; chip ở thanh phát "Đang giữ khung N · Tiếp" (U1.7, lệnh `vfx.resume`). Tên riêng của việc giữ này, ngoài ra vẫn viết "frame". |
| Hủy | `Cancel` | Nút bỏ qua của hộp thoại (ghi chú đang viết, preset, So sánh). |
| Thử lại | `Retry` | Mở lại phần không tải được (lưới thẻ, Hồ sơ, Thư viện SFX, phòng, thẻ tham khảo; U1.2). "Tải lại" là tải lại cả trang (màn khởi động). |
| Phòng thử | `Test room` | Phòng VFX của dự án, là thẻ trong lưới Thư viện VFX (UX11). |
| Thử trên sân, Về lưới | `Try on the stage`, `Back to the grid` | Xem hiệu ứng thay chỗ lưới, và quay lại lưới (UX11). |
| Chép chi tiết | `Copy details`, `Sao chép lỗi` | Nút của thông báo lỗi (U1.1) và của màn lỗi khởi động: nơi, lỗi, địa chỉ, giờ, trình duyệt, stack. |
| Thông báo | `Toast`, `Notification` | Dòng báo ở đầu viewport (`section[data-ui="toasts"]`); lỗi là thông báo lỗi. |
| Workspace | `Workspace:` | Từ đã dùng từ L4; nhãn rail "Không gian làm việc" chỉ là tên vùng cho trình đọc màn hình. Nhóm lệnh có tên ngắn ở ô tìm ("Workspace Kỹ năng VFX"). |

Cách viết hoa: tên workspace, tab và nút viết hoa chữ đầu ("Đo tất cả", "Sổ nhân vật"), không viết hoa mọi chữ, không
`text-transform: uppercase`, không giãn chữ (tiếng Việt có dấu chồng). Tên chiêu tiếng Anh cả câu ("Severing Note (E)")
gắn `lang="en"` (hàm `langOf` của `apps/studio/words.ts`); tên trộn ("Chuỗi Ephemeral 1→4") giữ tiếng Việt.

## Chữ của game cũ

Nhãn tiếng Anh của trang game cũ. Trang `?qa` vẫn giữ chúng (thư mục `projects/studio-demo/studio/arena/`); trong
Studio, `apps/studio/words.ts` dịch các nút được dời vào. Không viết lại chúng ở chỗ khác.

| Chữ | Thay bằng |
|---|---|
| `Combat Test` | Cho boss đánh |
| `Reset Fight` | Đặt lại trận đấu |
| `Fox Incarnate` | (no label: Suhsin was removed on 2026-12-21) |
| `Bloom on`, `Bloom off` | Bloom: bật, Bloom: tắt |
| `Synchronizing` | (màn tải của Studio: các bước khởi động) |
| `Mute Audio`, `Unmute Audio` | Tắt tiếng, Bật tiếng |
| `Audio Mix` | Âm lượng |
| `Resonance Training` | Vesper Studio |
