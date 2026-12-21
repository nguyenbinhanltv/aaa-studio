# Quy tắc tổ chức dự án

**Đang áp dụng** · 21/12/2026

## Cây thư mục

- Ở gốc chỉ có hai tài liệu: README và AGENTS. Không còn `src/`.
- Ứng dụng nằm trong `apps`: giao diện ở `apps/studio`, API ở `apps/api`, adapter stdio ở `apps/mcp`, worker ở `apps/worker`. Backend dùng chung một kho và một tiến trình ghi.
- Module dùng chung nằm trong `packages` (core, renderer, animation, audio, vfx, runtime), import bằng đường dẫn nội bộ.
- Nội dung mẫu thuộc [Studio Demo](../../projects/studio-demo/README.md) trong `projects`. Chỉ đăng ký file có nguồn xác định trong catalog. Không tạo dự án bằng cách quét thư mục. Dữ liệu game bên ngoài đi qua profile trong `projects` và importer của game.
- Hợp đồng với game kết nối nằm trong `integrations`. Công cụ tạo nội dung theo quy trình nằm trong `pipelines`, dùng chung module cần thiết với dự án. Cổng kiểm thử, audit và plugin phát triển nằm trong `tools`; bài kiểm nằm trong `tests`.
- Mã và tài sản bên thứ ba giữ nguyên trong `vendor` và `LICENSES`. Tệp phân phối nằm trong `public`.
- Bản build, log và DB local không vào Git: build vào `work/<name>`, kho Studio ở AAA_HOME. Model từ 5 MB trở lên không commit, dựng lại từ pipeline.

## Tài liệu

- [Mục lục tài liệu](../README.md) liệt kê mọi tài liệu trong `docs`. Mỗi chủ đề có một trang hiện hành; sửa đúng trang đó trước khi tạo chủ đề mới.
- Tài liệu trong `docs` và README của pipelines, projects, integrations, LICENSES viết bằng tiếng Việt. Skill (`.agents/skills`) và AGENTS viết bằng tiếng Anh vì dành cho agent.
- Tài liệu chỉ nói điều đang đúng. Kế hoạch đã xong thành hướng dẫn hoặc kết quả hiện hành, bỏ phần kế hoạch; lịch sử ở Git. Tiêu đề không mang nhãn vòng việc.
- Đường dẫn ghi tương đối từ gốc repo. Đường dẫn ngoài repo ghi rõ repo hoặc ổ đĩa. Việc dự kiến được mô tả bằng lời, không liên kết tới file chưa có.

## Đặt tên và lịch sử

- Mỗi tính năng có một bản mặc định. Không gắn số phiên bản hay hậu tố old, new, final, latest, copy, backup vào tên file để giữ lịch sử. Tra nội dung cũ bằng Git.
- Khi kế hoạch hoàn tất, chuyển quyết định, cách dùng và điều kiện nghiệm thu còn cần vào tài liệu chuẩn. Khi bỏ hoặc gộp một tài liệu, chuyển liên kết đang dùng và quyết định còn mở trước. Không tạo kho lưu kế hoạch trong repo.
- Giữ nguyên các định danh có nghĩa kỹ thuật: phiên bản giao thức, thứ tự migration, số revision, ID chiêu, mã model được cấp phép, phiên bản thư viện và asset đã ghim. Quy tắc đặt tên không áp lên chúng.

## Kiểm tra

Chạy `node tools/test/docs.mjs` và `node tools/test/layout.mjs` sau mỗi lần đổi đường dẫn, hoặc `npm run check:layout` (thêm deadcode và catalog). `layout.mjs` từ chối tài liệu lạ ở gốc, thư mục gốc đã thay thế, tên có hậu tố phiên bản, tài liệu trùng nội dung, tài liệu chưa có trong mục lục, liên kết hỏng và import tương đối tới file không có hoặc tới đường dẫn cũ. Người đổi cấu trúc sửa luôn nơi gọi và bài kiểm.
