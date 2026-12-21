# AAA Studio

Công cụ biên tập nhân vật, chuyển động, VFX và âm thanh bằng Three.js. Giao diện tiếng Việt, có Phòng tập để kiểm tra trong chiến đấu. Đầu vào của Studio là mô hình và dữ liệu đã được phép sử dụng.

[Đọc tài liệu](docs/README.md) · [Lộ trình](docs/roadmap.md) · [Trạng thái](docs/overview/current-state.md) · [Quy tắc agent](AGENTS.md)

## Chạy trên Windows

Với Node 24.14–24.x, chạy các lệnh sau ở gốc bản clone mới để mở giao diện Studio. Xem [tài sản cần có](docs/production/assets.md) trước khi chạy. Worktree tạo bằng `bash tools/studio/worktree.sh add <tên>` dùng chung `node_modules` và `apps/node_modules` qua junction, nên bỏ qua bước cài.

```powershell
npm.cmd ci
npm.cmd --prefix apps ci --ignore-scripts
npm.cmd run dev
```

Mở địa chỉ Vite in ra. Đường dẫn / và /studio mở danh sách dự án. Chọn **Studio Demo → Mở dự án** để vào bảy không gian làm việc. Chọn **Tài nguyên** để chỉnh trực tiếp catalog trên máy. Trong trình biên tập, mở **Dự án → Lưu trên máy** rồi **Đóng dự án**. Liên kết không kèm `?project=studio-demo` dừng ở trang dự án; chọn **Mở dự án** để đi tiếp. Xem [hướng dẫn sử dụng](docs/studio/guide.md) và [bộ kiểm thử](docs/development/testing.md).

Kho tài nguyên SQLite, worker và MCP chạy độc lập. Xem [cài đặt local](docs/operations/local.md) để nhập, duyệt, xuất và khôi phục gói. Cloud đang tạm hoãn.

Chọn **Phòng tập** để chọn đối thủ, đổi sân và bật hoặc tắt HUD. Bấm **Lên sân** để điều khiển. **Esc** hoặc **Thoát điều khiển** trả lại góc máy và clip đang xem. **Alt+2** mở Xưởng Charakuru.

## Tìm đúng nơi sửa

| Cần làm | Nơi bắt đầu |
|---|---|
| Giao diện và sân xem | [apps/studio](apps/studio) |
| API và kho SQLite | [apps/api](apps/api) |
| Điều khiển bằng MCP hoặc worker | [apps/mcp](apps/mcp) và [apps/worker](apps/worker) |
| Runtime, animation, renderer, âm thanh và hiệu ứng | [packages](packages) |
| Tạo và kiểm tra tài nguyên | [pipelines](pipelines) và [tools](tools) |
| Dữ liệu và nội dung game mẫu | [studio-demo](projects/studio-demo) |
| Hợp đồng game kết nối riêng | [integrations](integrations) |
| Kiểm thử và mẫu | [tests](tests) |
| Dữ liệu gốc, cache và quyền | [Quản lý dữ liệu](docs/operations/data.md) |

Thông tin phiên bản kỹ thuật nằm trong hợp đồng và migration. Dùng Git để tra cứu nội dung cũ. Chỉ giữ một bản mặc định cho mỗi tài liệu và module.
