# Dữ liệu và quyền sở hữu

| Loại | Nguồn chính | Quy tắc |
|---|---|---|
| Mã, cấu hình, tài liệu và hợp đồng | Git | Sửa tại chỗ. Dùng Git tra cứu phiên cũ |
| Tệp phân phối | public/assets | Chỉ thay đổi theo quyết định phát hành, giữ giới hạn GLB và giấy phép |
| Nguồn sản xuất | AAAStudio-Data/production bên ngoài repo | Bảo toàn nguồn thô, motion và mốc phục hồi. Không thu gom theo đuôi file |
| Bản nhập qua Studio | AAA_HOME | DB, object và release theo project. Xem [sao lưu và phục hồi](local.md) |
| Ghi chú khung hình của demo | `AAA_HOME/projects/studio-demo/annotations` | Lưu dữ liệu trong notes.json, ảnh trong shots và sinh lại notes.md. Bản sao lưu local gồm cả ghi chú và ảnh |
| Ghi chú cũ | `notes/studio` | Giữ nguyên tại checkout chính. Không tự nhập các ghi chú chưa xác định được dự án |
| Công việc đang chạy | work | Khóa, hàng đợi, bài đo, pipeline và bằng chứng. Chỉ loại đầu ra đã phân loại |
| Công cụ bên thứ ba | vendor và LICENSES | Giữ nguyên byte, tên và giấy phép. Không gộp vào tài sản phát hành |

## Trên máy Windows này

Dữ liệu gốc ở **D:\METAGRIT\AAAStudio-Data\production**. Hai thư mục raw và studio-skills được truy cập qua junction tại các đường dẫn tương ứng trong assets. Đây là một bản vật lý. Bảng production.csv ở thư mục dữ liệu lưu đường dẫn tương đối, kích thước và SHA-256 tại lần chuyển.

Chạy `node tools/test/layout.mjs --data D:/METAGRIT/AAAStudio-Data` sau khi chuyển máy hoặc phục hồi. Đối chiếu khi nguồn thay đổi hợp lệ trước khi cập nhật bảng. Sao lưu thư mục dữ liệu và AAA_HOME riêng, ưu tiên ổ khác. Git không chứa dữ liệu từ junction. Không xóa đệ quy, không chạy dọn tự động xuyên junction.

Để chuyển về thư mục thông thường, dừng tác vụ dùng kho, xác minh bảng và đích thật của từng junction. Đổi tên riêng junction để nhường đường rồi di chuyển từng thư mục thật về vị trí cũ khi đích còn trống. Đối chiếu SHA-256 sau khi chuyển. Không ghi đè nếu vị trí đã thay đổi.

## Trước khi dọn một nhóm

1. Tra [danh mục asset](../production/assets.md). Xác định đường dẫn dùng bởi Blender, import động, bản công bố, scripts và những phiên chưa gộp.
2. Giữ file đang được tham chiếu, nguồn có giấy phép riêng, bản có pin, bằng chứng QA và dữ liệu chưa có trong Git. File trùng hash có thể thuộc hai pipeline khác nhau.
3. Kiểm đường dẫn tuyệt đối, khóa, hardlink, junction và hash ngay trước khi thao tác. Chỉ dọn đúng danh sách đã xác minh. Không dọn dist hoặc public theo tên.
4. Chạy kiểm tài liệu, deadcode, manifest, build riêng và các bài nạp bị ảnh hưởng. Chỉ xác nhận tiết kiệm đĩa nếu đã đo trên ổ thực.
