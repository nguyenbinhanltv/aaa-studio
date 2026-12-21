# Studio trống và dự án mẫu studio-demo

**Đã có:** Studio mở trên màn hình Dự án với đúng một thẻ **Studio Demo** (`studio-demo`), không tải game trước khi người dùng bấm Mở. Demo được sửa và lưu thẳng trên máy (SQLite và kho file trong AAA_HOME), có đóng khi chưa lưu, khôi phục mẫu ban đầu kèm sao lưu, cách ly theo dự án, và khóa trình duyệt mang mã dự án (`apps/studio/project/storage.ts`). Xem [hướng dẫn](../studio/guide.md), [nội dung demo](../../projects/studio-demo/README.md), [kiến trúc local](../architecture/local.md) và [nghiệm thu](../operations/verification.md).

## Ranh giới quyền sở hữu

Quy tắc đang áp dụng khi thêm hoặc chuyển nội dung:

| Thuộc Studio | Thuộc dự án (studio-demo) |
|---|---|
| Màn hình dự án, bảy workspace, timeline, inspector, lệnh, undo và kiểm tra | Danh sách mục, tên nhân vật, cây vũ khí, clip, socket, marker, quy tắc chọn mục đầu tiên |
| Bộ nạp GLB, VRM, animation, vật liệu, renderer, camera, sân trung tính, quản lý bộ nhớ | Xiao, HIYUKI, Tuyết Ly, Suhsin, hình nhân, đạo cụ, môi trường, sân mẫu và ánh sáng riêng |
| Bộ phát hiệu ứng, công cụ chỉnh tham số, trình xem thư viện, bộ kiểm ảnh | Chiêu mẫu, công thức VFX cụ thể, shader riêng, texture, mesh, preset, danh mục phòng, ảnh xem trước |
| Mixer, DSP, đồng hồ phát, công cụ đo, giải mã, điều khiển âm lượng | Foley và chỉ mục, cue, bộ dựng âm từng chiêu, bản thu, lời thoại, bảng liên kết âm với động tác |
| Giao diện Phòng tập, đầu vào chung, mô phỏng tái sử dụng được | Luật đánh, đội hình, AI đối thủ, bảng hit, cân bằng và phản hồi riêng của demo |
| SQLite, kho object, quyền, lịch sử, phê duyệt, sao lưu | Bản ghi nội dung, quan hệ phụ thuộc, quyền nguồn và dữ liệu biên tập của demo |

- **Tách theo hành vi, không theo file.** Bộ phát nhận thời gian và tham số thuộc Studio; chuỗi kiếm của Xiao cùng màu, thời điểm và mesh của nó thuộc dự án. Giữ module kỹ thuật dùng chung trong `packages/`. Chưa có dự án thứ hai dùng thì không đưa cấu hình nhân vật vào SDK.
- **Dữ liệu và quyền giữ chủ hiện tại.** Nguồn tải ngoài, 98 hiệu ứng tham khảo, 66 mẫu vật liệu, kit Charakuru, skill, API key và dữ liệu game khác không thuộc demo. Demo chỉ tham chiếu phần được phép. Không phát kèm ghi chú người dùng hay thư mục `work/`.
- **Tu Tiên** là tích hợp tùy chọn: không cài sẵn, không hiện thẻ, chỉ nạp khi người dùng chủ động kết nối hoặc khi chạy bài tích hợp trong kho thử riêng ([hợp đồng](../../integrations/tutien3d/README.md)).
- **ID ổn định** như `character-xiao`, không dùng đường dẫn làm khóa, không gắn v2, final hay latest.

## Còn mở

- **Tạo dự án trống.** Catalog 0 asset, 0 note, 0 preset, 0 job, chỉ có sân trung tính, không chép nội dung mẫu. `activeProject()` trong `apps/studio/project/storage.ts` hiện trả cố định `studio-demo`; khi có nhiều dự án nó phải lấy dự án đang mở. Kèm theo: thư viện asset theo dự án, thumbnail, phụ thuộc, quyền, lịch sử và khôi phục ([lộ trình](../roadmap.md)).
- **Chuyển file vật lý.** Catalog đã sở hữu 88 file của demo, nhưng model và clip vẫn được phục vụ từ `public/`. Chuyển từng nhóm vào gói dự án, kiểm SHA-256 và mọi nơi gọi trước khi gỡ đường cũ. Model lớn vẫn ngoài Git theo [quy tắc dữ liệu](../operations/data.md).
- **Mở Studio Demo không chỉ định mục** vẫn tải chunk trận đấu và Suhsin theo `startSet` trong `projects/studio-demo/content/items.ts`. Đích: mở như `&item=qing`.
- **Preset lưu ngay sau khi Studio sẵn sàng có thể mất:** `resumeProject` trong `apps/studio/studio.ts` chạy sau `__studio.ready` và áp lại preset đã lưu.
- **Đóng dự án** là điều hướng toàn trang; chưa đo bộ nhớ GPU của tiến trình, chưa thử mở Studio khi thiếu model (chỉ thử ở khởi động lạnh).

## Bộ kiểm nghiệm bắt buộc

Tám bài (khởi động lạnh, bản editor độc lập, mở demo, sửa và lưu tại máy, lỗi lưu và phục hồi, đóng và đổi nhanh, cách ly, nâng cấp và quay lui) cùng bài kiểm tự động của từng vế nằm trong bảng [Bộ kiểm nghiệm P6](../operations/verification.md). Mọi bài dùng AAA_HOME tạm, Chrome headless tắt âm và chặn request ra ngoài máy. Thêm vế mới vào bảng đó khi làm các việc còn mở ở trên.
