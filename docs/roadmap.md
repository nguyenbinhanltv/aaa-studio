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

Thứ tự đề xuất: trả nợ trước, rồi P7. P8 và P9 làm sau P7. P10 cần P7–P9. P11 làm cuối.

## Ràng buộc chung

- Mỗi việc trên nhánh và worktree riêng, qua cổng (`bash tools/test/suite.sh <tên>`) và so ảnh chuẩn khi đụng tới hình, rồi mở PR vào `main`. Xem [phối hợp công việc](development/studio-agents.md).
- Chưa chuyển dữ liệu sản xuất sang SQLite. Không bật dịch vụ từ xa hay đổi cấu hình cluster. [Cloud](planning/cloud.md) đang tạm hoãn.
