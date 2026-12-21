# Xưởng Charakuru

**Trạng thái** · Xưởng native đã tích hợp. Kiểm lại các sai khác khi kit thay đổi. Giữ dữ liệu người dùng ngoài repo. Không tạo dự án trên AppData thật khi chạy thử.

## Phạm vi

[Workspace](../../apps/studio/vrm/workspace.ts) nối giao diện với [API dev](../../tools/vite-vrm.ts). Dùng kit ngoài repo đã được cấp phép. Giao diện hỗ trợ tiếng Việt và tiếng Anh. Giữ nhận diện của kit, tài trợ Tripo và chữ ký tác giả. Bản build không mang theo máy chủ kit hay dữ liệu riêng.

Đã có các bước tạo dự án và ảnh nguồn, xem mesh và VRM, chỉnh tỉ lệ, phát hoạt ảnh, bảng tác vụ, nhập dự án, chuyển ngôn ngữ và tương tác agent. Chỉ dùng API của kit để thay đổi dự án. Giữ việc tạo mesh, rig, giọng và các lệnh có phí sau xác nhận riêng.

## Đối chiếu với kit

Các đường dẫn ở cột tham chiếu thuộc repo Charakuru bên ngoài. Bảng giữ các hành vi cần kiểm lại.

Bảng so đầy đủ (153 dòng, ảnh kit từng màn) nằm ở `work/vrm-c9/parity.md` và `work/vrm-c9/rea/` (gitignore). Lúc kê (HEAD `dd64ba5`): giống 47, khác 56, thiếu 38. Làm theo vòng, mỗi vòng một commit:

| Vòng | Nội dung | Chỗ kit | Trạng thái |
|---|---|---|---|
| R4 | Tỷ lệ: khung Tự do + Trước + Bên (trực giao), thước chiều cao, gizmo phần (mũi tên, bi, vòng), rộng vai và dài chân trong, ảnh gốc ở góc, mục gập, khớp ảnh ba mặt | `steps/early-3d.mjs`, `three/part-gizmo.mjs`, `three/views.mjs` | XONG |
| R1 | Vòng nhờ agent: hộp xem và sửa lời nhờ trước khi chép, trạng thái "đã chép" (chép lại, hủy), một nhân vật một lúc, màn chờ agent, dừng có hỏi, toast xong/lỗi, ghi chú lỗi; hỏi trước khi xóa và hoàn thành | `charakuru/main.mjs`, `charakuru/screens.mjs`, `charakuru/state.mjs`, `charakuru/ui.mjs`, `charakuru/late-data.mjs` | XONG (`apps/studio/vrm/request.ts`; kiểm `node work/vrm-c9/request-e2e.mjs`, test đóng vai agent qua API begin/progress/fail) |
| R2 | Thanh trên (đường dẫn, dải bước có chấm), màn nhà có bục 3D, thẻ có chip trạng thái và menu ⋯, bấm chọn / bấm đúp mở | `charakuru/screens.mjs`, `three/home-stage.mjs` | XONG (`apps/studio/vrm/home.ts`; kiểm `node work/vrm-c9/home-e2e.mjs`) |
| R3 | Hộp đổi tên, xác nhận xóa, xác nhận hoàn thành, làm lại theo mặc định kit, Cài đặt, hướng dẫn lần đầu, nhập kit | `charakuru/screens.mjs`, `charakuru/main.mjs` | XONG (`apps/studio/vrm/dialogs.ts`; kiểm `node work/vrm-c9/settings-e2e.mjs`; link Tripo trong Cài đặt đã thêm theo lời user) |
| R5 | Bước sau và nhân vật đã xong: chế độ Xem / Nhờ, thanh phát, tiêu đề khung, thẻ kỹ năng | `steps/late.mjs` | XONG (cột trái, đầu bảng, đảo nút cho mọi bước; kiểm `node work/vrm-c4/late-e2e.mjs`) |
| R6 | Khung 3D chung: gizmo trục kiểu Blender (nhìn trực giao), ống 100 mm, sàn lưới có trục, camera lướt | `three/stage.mjs` | XONG (`apps/studio/vrm/view.ts`; kiểm `node work/vrm-c9/view-e2e.mjs`) |
| R7 | Bước đầu: phóng ảnh nguồn, bảng màu, ô chờ, kiểm mesh hai bàn xoay và phóng to | `charakuru/early.mjs`, `charakuru/early-3d.mjs` | XONG (kiểm `node work/vrm-c9/early7-e2e.mjs`) |
| R8 | Chi tiết: tooltip hai dòng, toast có tiêu đề, trạng thái nạp | `charakuru/ui.mjs` | XONG (kiểm `node work/vrm-c9/notice-e2e.mjs`) |
| R9 | Ngôn ngữ (user 2026-12-20: chỉ tiếng Việt và tiếng Anh), logo kit, dòng **Sponsored by Tripo** (logo sáng/tối), chữ ký **Made by Nano（ナノ）** ở góc màn nhà | `charakuru/i18n.mjs`, `charakuru/screens.mjs` `top()`, `overHome()`, `charakuru/app.css` | XONG (`apps/studio/vrm/lang.ts`: `L(vi, en)`, lưu `localStorage` `vesper_vrm_lang_v1`, không ghi `language` của kit; ô chọn ở thanh trên, dòng Ngôn ngữ trong Cài đặt, góc hộp lần đầu; đổi ngôn ngữ vẽ lại màn đang mở, không nạp lại. Ảnh thương hiệu đọc từ `charakuru/public/brand` của kit qua `/__vrm/brand/<file>`, không chép vào repo. Kiểm `node work/vrm-c9/lang-e2e.mjs`) | Nút ✕ của hộp thoại theo ngôn ngữ (**Đóng** / **Close**, tùy chọn `closeLabel` của `apps/studio/ui/dialog.ts`).

Kiểm R4: `node work/vrm-c9/proportion-e2e.mjs` (bản sao trong `D:/claude-tmp`, cổng 14234, không HMR).


## Kiểm thử

Chạy Vite trên loopback với dữ liệu tạm. Xem [quy trình kiểm thử](../development/testing.md). Tắt âm trước khi tương tác. Kiểm [luồng xưởng](../../tests/studio-charakuru.mjs) và [chặn truy cập sai nguồn](../../tests/studio-guard.mjs). Dừng server và đóng browser sau lượt thử. Không gửi yêu cầu tạo tài nguyên ra dịch vụ bên ngoài.
