# Xưởng Charakuru

**Đã có:** workspace Xưởng Charakuru native trong Studio, chạy ở `npm run dev`. [Workspace](../../apps/studio/vrm/workspace.ts) nối giao diện với [API dev](../../tools/vite-vrm.ts) của kit ngoài repo đã được cấp phép: tạo dự án và ảnh nguồn, xem mesh và VRM, chỉnh tỉ lệ, phát hoạt ảnh, bảng tác vụ, nhập dự án, vòng nhờ agent, hộp thoại và cài đặt. Cách dùng ở [hướng dẫn Studio](../studio/guide.md), mục Xưởng Charakuru.

## Quy tắc đang áp dụng

- Giao diện chỉ có tiếng Việt và tiếng Anh (`apps/studio/vrm/lang.ts`, lưu ở `localStorage` `vesper_vrm_lang_v1`, không ghi `language` của kit).
- Giữ nhận diện của kit: logo, dòng **Sponsored by Tripo**, chữ ký **Made by Nano（ナノ）**. Ảnh thương hiệu đọc từ thư mục `charakuru/public/brand` của kit qua `/__vrm/brand/<file>`, không chép vào repo.
- Chỉ dùng API của kit để thay đổi dự án. Bản build không mang máy chủ kit hay dữ liệu riêng. Không chép kit vào Git khi chưa có văn bản cho phép phân phối công khai.
- Tạo mesh, rig, giọng và mọi lệnh có phí cần xác nhận riêng từng lần.
- Dữ liệu người dùng ở ngoài repo. Khi chạy thử không tạo dự án trên AppData thật.

## Còn mở

- **Đối chiếu lại khi kit thay đổi.** Bảng so đầy đủ (153 dòng, ảnh kit từng màn) ở `work/vrm-c9/parity.md` và `work/vrm-c9/rea/`, ngoài Git. Lần kê tại `dd64ba5` có 47 dòng giống, 56 khác, 38 thiếu. Các vòng sau đã làm hết những mục được chọn (tỷ lệ, vòng nhờ agent, thanh trên và màn nhà, hộp thoại, bước sau, khung 3D, bước đầu, thông báo, ngôn ngữ) nhưng chưa kê lại toàn bảng. Kê lại bằng công cụ REA trước khi nhận kit mới.
- Bài e2e từng phần của xưởng (`work/vrm-c9/*-e2e.mjs`, `work/vrm-c4/late-e2e.mjs`) nằm ngoài Git, chạy trên bản sao riêng, không HMR.

## Kiểm thử

Chạy Vite trên loopback với dữ liệu tạm, tắt âm trước khi tương tác. Bài trong cổng: [luồng xưởng](../../tests/studio-charakuru.mjs) và [chặn truy cập sai nguồn](../../tests/studio-guard.mjs). Xem [quy trình kiểm thử](../development/testing.md). Dừng server và đóng trình duyệt sau lượt thử. Không gửi yêu cầu tạo tài nguyên ra dịch vụ ngoài.
