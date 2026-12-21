# Lộ trình AAA Studio

Trang này chỉ ghi việc sắp làm. Những gì đã có và các quyết định còn hiệu lực nằm ở [trạng thái](overview/current-state.md). Lịch sử các vòng đã xong có trong Git.

## Đã xong

Studio v3 đã hoàn tất (khởi động và màn lỗi, gỡ game khỏi trang, sân chung, bảy workspace, không lỗi khi quét, tiếng Việt và khả năng tiếp cận, chuyển sang cấu trúc `apps/`, `packages/`, `projects/`). P6 cũng đã xong: Studio mở trống, chỉ kèm studio-demo, dữ liệu lưu trên SQLite theo dự án.

## Tiếp theo

### 1. Trả nợ còn mở

| Việc | Đạt khi |
|---|---|
| Studio Demo không kèm `item` mở trên sân chung, không tải trận đấu và Suhsin | Mở `?project=studio-demo` không tải chunk trận đấu; Phòng tập vẫn nạp nó khi cần; `load-budget` ghi số mới |
| Preset VFX lưu ngay sau khi Studio sẵn sàng không bị `resumeProject` ghi đè | Có bài kiểm lưu preset ngay sau `__studio.ready` rồi mở lại vẫn còn |
| `merge-batch.sh` theo quy tắc chỉ qua PR | Gộp các nhánh vào nhánh lô và chạy cổng; không đụng `main`; in lệnh push và mở PR |
| Mã khớp với tài liệu | `pack-foley.py` ghi kho Foley vào `projects/studio-demo/content/audio/`; `compare.ps1` bỏ `-b:a` với AAC; chú thích đầu file không còn trỏ vào vòng cũ |
| **Xóa** trên bảng Hiệu năng hoàn tác được | Ctrl+Z sau **Xóa** trả lại các dòng |
| Phòng thử VFX dùng chỉnh màu của cảnh chính | Góc khung phòng thử khớp sân chính trong ngưỡng so ảnh |
| Bộ quét đi tới phần còn thiếu | Quét được lệnh có tham số, thao tác trong tab và điều khiển trực tiếp; 0 lỗi |

### 2. Dự án và dữ liệu

| Mốc | Đầu ra |
|---|---|
| P7 | Tạo dự án trống, thư viện asset theo dự án, thumbnail, phụ thuộc, quyền, lịch sử và khôi phục |
| P8 | Worker độc lập cho pipeline được cấp phép, có báo cáo và duyệt từng bước |
| P9 | Cấp quyền ghi cho MCP khi được duyệt, tách việc tạo khỏi việc phát hành |
| P10 | Giao gói sản xuất có quyền cho Tu Tiên, thử offline, thu hồi và rollback |
| P11 | Chuyển dữ liệu theo nhóm có đối chiếu, bỏ nguồn thừa khi không còn phụ thuộc |

### 3. Cấu trúc mã

| Việc | Đạt khi |
|---|---|
| Kiểm hướng import | `layout.mjs` chặn import ngược theo quy tắc trong [kiến trúc](architecture/overview.md); số import ngược hiện có về 0 |
| Tách `apps/studio/studio.ts` (2.243 dòng) | Mỗi phần một module theo workspace hoặc chức năng; ảnh chuẩn và cổng không đổi |
| Bỏ `packages/core` làm nơi gom chung | Mã của nó về đúng gói; không còn vòng import giữa các gói |
| Một khóa GPU chung | `queued.sh` và `work/.perf-lock` dùng chung một khóa |
| Sắp xếp `work/` | Mỗi pipeline một thư mục đầu vào có chủ; thư mục không còn ai đọc được liệt kê để user quyết |

Thứ tự đề xuất: trả nợ trước, rồi P7. P8 và P9 làm sau P7. P10 cần P7–P9. P11 làm cuối.

## Ràng buộc chung

- Mỗi việc trên nhánh và worktree riêng, qua cổng (`bash tools/test/suite.sh <tên>`) và so ảnh chuẩn khi đụng tới hình, rồi mở PR vào `main`. Xem [phối hợp công việc](development/studio-agents.md).
- Chưa chuyển dữ liệu sản xuất sang SQLite. Không bật dịch vụ từ xa hay đổi cấu hình cluster. [Cloud](planning/cloud.md) đang tạm hoãn.
