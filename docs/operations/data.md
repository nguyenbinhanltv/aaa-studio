# Dữ liệu và quyền sở hữu

| Loại | Nguồn chính | Quy tắc |
|---|---|---|
| Mã, cấu hình, tài liệu và hợp đồng | Git | Sửa tại chỗ. Dùng Git tra phiên cũ |
| Tệp phân phối | `public/assets` | Chỉ đổi theo quyết định phát hành, giữ giới hạn GLB và giấy phép. Model từ 5 MB trở lên không vào Git (`.gitignore`), dựng lại từ pipeline theo [danh mục asset](../production/assets.md) |
| Nguồn sản xuất | `D:\METAGRIT\AAAStudio-Data\production`, ngoài repo | Bảo toàn nguồn thô, motion và mốc phục hồi. Không thu gom theo đuôi file |
| Kho của Studio | AAA_HOME | DB, object và release theo dự án. Xem [sao lưu và khôi phục](local.md) |
| Ghi chú khung hình của demo | `AAA_HOME/projects/studio-demo/annotations` | Dữ liệu trong notes.json, ảnh trong shots, notes.md sinh lại từ dữ liệu. Bản sao lưu local gồm cả ghi chú và ảnh |
| Dữ liệu trình duyệt của dự án | localStorage và IndexedDB của trang | Ghi chú, cây, preset, ảnh chuẩn có khóa theo dự án (`studio-demo:<tên>`) qua `apps/studio/project/storage.ts`. Tùy chọn toàn ứng dụng (bố cục, phím, trộn âm và tắt âm, hiển thị) giữ khóa chung |
| Ghi chú cũ | `notes/studio` | Giữ nguyên tại checkout chính. Không tự nhập ghi chú chưa rõ thuộc dự án nào |
| Công việc đang chạy | `work` | Ô kiểm thử, bản build thử, log, bài đo, dữ liệu pipeline. Worktree nối `work` vào checkout chính. Chỉ xóa đầu ra đã phân loại: `node tools/work-prune.mjs <folder>` liệt kê trước, thêm `--apply` mới xóa hẳn |
| Công cụ bên thứ ba | `vendor` và `LICENSES` | Giữ nguyên byte, tên và giấy phép. Không gộp vào tài sản phát hành |

## Trên máy Windows này

`assets/raw` và `assets/studio-skills` là junction tới hai thư mục cùng tên trong **D:\METAGRIT\AAAStudio-Data\production**: chỉ có một bản vật lý. Bảng production.csv trong `D:\METAGRIT\AAAStudio-Data` ghi đường dẫn tương đối, kích thước và SHA-256 của 45 file.

Sau khi chuyển máy hoặc khôi phục, chạy:

```sh
node tools/test/layout.mjs --data D:/METAGRIT/AAAStudio-Data
```

Lệnh chỉ đọc: kiểm từng file nằm đúng chỗ qua junction và còn đúng kích thước, hash ("45 production files verified"). Khi nguồn đổi hợp lệ, đối chiếu trước rồi mới cập nhật bảng. Sao lưu thư mục dữ liệu và AAA_HOME riêng, ưu tiên ổ khác. Git không chứa dữ liệu sau junction. Không xóa đệ quy, không chạy dọn tự động xuyên junction.

Để trả về thư mục thường: dừng mọi tác vụ dùng dữ liệu, xác minh bảng và đích thật của từng junction. Đổi tên riêng junction để nhường đường, rồi chuyển từng thư mục thật về chỗ cũ khi đích còn trống. Đối chiếu SHA-256 sau khi chuyển. Không ghi đè nếu vị trí đã đổi.

## Trước khi dọn một nhóm file

1. Tra [danh mục asset](../production/assets.md). Xác định đường dẫn mà Blender, import động, bản công bố, script và các nhánh chưa gộp đang dùng.
2. Giữ file đang được tham chiếu, nguồn có giấy phép riêng, bản có pin, bằng chứng QA và dữ liệu chưa có trong Git. File trùng hash có thể thuộc hai pipeline khác nhau.
3. Kiểm đường dẫn tuyệt đối, khóa, hardlink, junction và hash ngay trước khi thao tác. Chỉ dọn đúng danh sách đã xác minh. Không dọn `dist` hay `public` theo tên.
4. Chạy kiểm tài liệu, deadcode, manifest, build riêng và các bài nạp bị ảnh hưởng. Chỉ báo tiết kiệm đĩa khi đã đo trên ổ thật.
