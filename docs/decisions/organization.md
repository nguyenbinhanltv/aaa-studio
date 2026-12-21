# Quy tắc tổ chức dự án

**Đang áp dụng** · 20/12/2026

- Giữ README và AGENTS ở gốc. Mục lục [tài liệu](../README.md) dẫn tới hướng dẫn, trạng thái, quyết định và kế hoạch. Cập nhật đúng trang hiện có trước khi tạo chủ đề mới.
- Mỗi tính năng có một bản mặc định. Không gắn số phiên bản hoặc hậu tố old, new, final, latest, copy, backup vào tên file để lưu lịch sử. Dùng Git để tra cứu nội dung cũ.
- Khi kế hoạch hoàn tất, chuyển quyết định, cách sử dụng và điều kiện nghiệm thu còn cần thiết vào tài liệu chuẩn. Bỏ kế hoạch dư cùng liên kết đã thay. Không tạo kho lưu trữ kế hoạch trong repo.
- Phiên bản giao thức, thứ tự migration, số revision, ID chiêu, mã model được cấp phép và version của thư viện vẫn có ý nghĩa kỹ thuật. Không đổi các giá trị này theo quy tắc đặt tên.
- Đặt UI trong apps/studio, API trong apps/api, adapter stdio trong apps/mcp, worker trong apps/worker. Backend dùng chung một kho và một tiến trình ghi. Các module trong packages được import bằng đường dẫn nội bộ.
- Nội dung mẫu thuộc [Studio Demo](../../projects/studio-demo/README.md). Chỉ đăng ký file có nguồn xác định trong catalog. Pipeline dựng lại nội dung và dùng chung các module cần thiết với dự án. Đặt hợp đồng game kết nối riêng dưới integrations. Không tự tạo dự án bằng cách quét thư mục.
- Đặt công cụ tạo nội dung theo quy trình ở pipelines. Giữ test gate, audit và plugin phát triển trong tools. Dữ liệu game bên ngoài đi qua profile trong projects và importer của game.
- Đường dẫn ghi trong tài liệu là đường dẫn tương đối từ gốc repo. Đường dẫn bên ngoài ghi rõ repo. Đánh dấu công việc dự kiến bằng mô tả, tránh trỏ liên kết tới file chưa tạo.

Kiểm tra bằng `npm run check:layout`. Người thay đổi cấu trúc chịu trách nhiệm sửa đồng thời nơi gọi và kiểm thử.
