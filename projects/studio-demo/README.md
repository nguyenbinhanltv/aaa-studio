# Studio demo

[Ranh giới quyền sở hữu và việc còn mở](../../docs/planning/studio-demo.md). Đây là dự án duy nhất cài kèm. Chỉ mở nội dung sau khi chọn dự án. Demo sở hữu nhân vật, model, clip, sân, chiêu, VFX, SFX, cue và dữ liệu mẫu. Không phát kèm ghi chú cá nhân.

Bạn có thể sửa và lưu trực tiếp vào chính studio-demo trên máy, không cần nhân bản. Lần mở sau dùng nội dung đã lưu. Thay đổi chỉ nằm trong kho local, không đồng bộ hoặc phát hành ra ngoài. Đặt lại mẫu ban đầu là thao tác riêng có xác nhận và sao lưu.

## Dữ liệu dự án

- [project.json](project.json) cung cấp metadata cho màn đầu. [index.html](index.html) khởi động phiên khi mở dự án.
- [catalog/assets.json](catalog/assets.json) quản lý ID, loại, vị trí, kích thước và SHA-256 của 88 file. Có 42 file ở public/assets theo [quy trình sản xuất](../../docs/production/assets.md). Bản dựng chỉ sao chép file public có trong catalog. File lớn vẫn dựng bên ngoài Git.
- [content](content) gồm characters, animation, audio, practice, vfx, effects và bảng mục. Trong đó có 38 module và shader phục vụ lúc chạy được tách khỏi pipelines cùng các khai báo kiểu. Các công cụ sản xuất nhập chúng từ dự án.
- Dữ liệu chỉnh sửa nằm trong AAA_HOME. Mỗi lần lưu tạo bản ghi nội bộ cùng ID dự án để kiểm xung đột và phục hồi. Không đặt số phiên bản vào tên thư mục. Gỡ một mục mẫu chỉ thay đổi catalog, không làm hỏng chiêu phụ thuộc.
- Đối chiếu bằng `node tools/studio/project-catalog.mjs`. Chỉ dùng thêm --write sau khi có đủ nguồn và đã xác nhận thay đổi. [Ngân sách](../../tools/studio/budgets.json) kiểm riêng tải demo, còn [kiểm thử dự án](../../tests/project.mjs) đo trang chưa mở.
