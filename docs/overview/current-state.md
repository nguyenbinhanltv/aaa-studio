# Trạng thái AAA Studio

Người dùng làm việc bằng tiếng Việt, gọi Qingxiao là Xiao. Xem [lộ trình](../roadmap.md), [quy tắc](../../AGENTS.md) và [kiểm thử](../development/testing.md). Tình trạng từng lô phải được xác nhận trên đúng nhánh trước khi sửa.

## Phiên local hiện tại

**F3 và P6 (2026-12-21).** Lô 22 (F1, F2) gộp tại 87fb0bb. Cấu trúc apps, packages, projects đã gộp với lô 22 trên nhánh studio-v2-f3-int, được user duyệt, chưa vào main. Kết quả ở [nghiệm thu F3](../operations/verification.md). Cùng nhánh: dữ liệu trình duyệt của dự án theo mã dự án qua `apps/studio/project/storage.ts`, dữ liệu cũ chép về studio-demo một lần; tám bài kiểm bắt buộc của P6 có bài kiểm tương ứng (bảng trong [nghiệm thu](../operations/verification.md)); vòng audit-rooms đóng mục rà soát 11 và 18: mọi phòng VFX vẽ sân chung qua `look`, 98 ảnh thẻ chụp lại trên sân chung, phòng tham khảo hiện lại phần dưới mặt đất của hiệu ứng ([rà soát](../research/studio-audit.md) mục 2c). Mục 4 đo lại: trang dự án `/` sẵn sàng ở 0,1–0,2 s, không tải game; `?project=studio-demo` 3,5–11,0 s. Nợ còn mở: Studio Demo không `item` vẫn tải trận đấu và Suhsin (mục 4); preset VFX lưu ngay sau khi Studio sẵn sàng có thể bị `resumeProject` ghi đè.

Đã đối chiếu lô 15–20 trên main. Lô 20 gộp tại 5f83a83 và được ghi nhận tại 89f3b54. Studio nạp mã trận đấu theo nhu cầu trên trang nhẹ. HUD chỉ vào trang trong Phòng tập hoặc chế độ QA. Xưởng Charakuru nằm trên thanh workspace. Thư viện VFX tách khỏi Kỹ năng VFX. Phòng tập có bộ chọn đối thủ, điều khiển trận và sân thử riêng. Hai địa chỉ mặc định chỉ hiện danh sách dự án. Studio Demo mở bằng lựa chọn chủ động và lưu vào SQLite trên máy. Xem [hướng dẫn](../studio/guide.md), [nội dung](../../projects/studio-demo/README.md) và [cách kiểm](../operations/verification.md). Các dòng mô tả trang mở thẳng vào game dưới đây là mốc trước khi tách dự án.

## 1. Quyết định của user còn hiệu lực

| Việc | Quyết định |
|---|---|
| `dist/` | Chỉ build khi user bảo. Lần gần nhất: 2026-12-17, từ commit `432fd30`. |
| `public/` | Ghi hoặc xóa file phải được duyệt. |
| Trailer | Bỏ hẳn theo lời user (2026-12-18): chế độ quay trailer, script render, tài liệu và thư mục xuất đã xóa. Bản cũ trong git, trước commit `d21af28`. |
| Dịch vụ trả phí | Không chạy Tripo, Dreamina, fal.ai khi chưa được duyệt từng lần. Tripo hết hạn 2026-12-15, user mua lại gói 2026-12-20; vẫn hỏi trước mỗi lần chạy. |
| Tiếng game khi test | Phải tắt. Quy tắc trong `AGENTS.md`. |
| Âm thanh | Cho phép phối file SFX chất lượng cao với code. Đã dùng 53 mẫu Foley CC0 làm kho nguồn, giữ âm tổng hợp dự phòng. Không tải file voice. |
| Hiệu năng | Giữ 60–120 FPS. |
| VFX | Đạt chất lượng như video tham khảo, nhưng không sao chép nhân vật, chiêu hay lời thoại của game khác. Không tải dữ liệu wiki. |
| Cận mặt trong cutscene | Không dùng clip video có mặt nhân vật (2026-12-15). |
| NPR | Lớp NPR đã gỡ theo lời user (2026-12-14). |
| Animation Xiao | "Dài và nặng như Rin". Không đổi thời điểm trúng đòn, điểm hủy đòn, sức mạnh. Không thêm xương xoắn cẳng tay nếu chưa gửi ảnh chứng minh là cần. |
| Vũ khí Xiao | Phương án kiếm A: kiếm bay theo animation, ẩn kiếm ảo khi đứng yên, bỏ bao kiếm. Bao kiếm đã gỡ khỏi file kiếm, game và Studio (2026-12-18, commit `013fa23`). |
| Kaede | Xóa khỏi dự án theo lời user (2026-12-17). Lưỡi hái giữ lại hôm đó cũng đã xóa theo lời user (2026-12-18): file game và shader còn trong git ở commit `ed0f902`, bản cũ của Kaede ở commit `ba79aac`. Nguồn của lưỡi hái ngoài git (các thư mục scythe07, scythe07b, scythe-split trong work và kaede-redux trong assets/raw) đã xóa hẳn theo lời user (2026-12-18), không khôi phục được; danh sách file đã xóa ở `work/cleanup/lists/scythe-sources-2026-12-18.txt`. |
| Patch cũ | Thư mục patch cũ (`wire-*.py`) đã bỏ khỏi cây theo lời user (2026-12-18); còn ở tag `patches-frozen`. |
| Charakuru | User (2026-12-19): đã được cấp phép, bảo build local. Studio gắn API kit lên Vite và mở xưởng VRM native (`apps/studio/vrm/`); kit vẫn ở `D:\METAGRIT\charakuru`, dữ liệu `%APPDATA%\Charakuru`. Không đưa engine vào bản build công khai. |


## Quyết định đang áp dụng

- Studio là trang mặc định. Phòng tập dùng runtime chiến đấu. Gỡ game độc lập, cốt truyện, nhạc nền, pha hai Suhsin, Rin, Xích Kiếm và bốn cutscene. Giữ phòng VFX Huyết Hoa và Nhật thực làm tham khảo. Bộ 98 hiệu ứng bên thứ ba chỉ dùng tại máy. Mốc phục hồi nằm tại tag game-final, rin-before-removal và vfx-library-frozen.
- Model từ 5 MB trở lên giữ ngoài Git, kể cả hai GLB của Xiao, HIYUKI và Tuyết Ly. Xem [quy trình asset](../production/assets.md).
- Local dùng SQLite, MCP chỉ đọc và worker kiểm file. Gói Ảnh Vệ thử đã qua backup, restore và rollback. Chưa thay writer sản xuất. Cloud tạm hoãn.
- Mỗi chủ đề chỉ giữ một bản mặc định. Chuyển nội dung còn dùng, kiểm tham chiếu và khả năng khôi phục trước khi bỏ bản lỗi thời. Không tạo thư mục lưu lịch sử trong repo.
- Dùng cổng riêng khi thử, giữ game im lặng và đóng toàn bộ server cùng tab do phiên tạo ra. Tôn trọng worktree của các lô đang chạy. Không xóa đệ quy thư mục có junction.

## Việc cần theo dõi

- Chờ đánh giá âm thanh bằng tai và chuyển động Xiao sau sửa tay. Giữ các mốc đã duyệt. Không tự chạy dịch vụ tính phí.
- Kiểm trạng thái các lô giao diện, sân chung và Phòng tập trước khi chốt ảnh chuẩn. Dùng Git để xem chi tiết những lô đã kết thúc.

**Charakuru / xưởng VRM (bàn giao 2026-12-19 tối).** User bảo build local và nói đã được cấp phép. Lát cắt C0–C5 đã vào `main`: API kit trên Vite, UI native `apps/studio/vrm/`, HIYUKI xem được trong Studio. Plan và ràng buộc: `docs/planning/charakuru.md`. C0–C8 và R1–R9 đều XONG (2026-12-20); R9 thêm tiếng Anh (chỉ Việt/Anh), logo kit, dòng Sponsored by Tripo, chữ ký Nano. Không chép kit vào git khi chưa có văn bản phép phân phối công khai. Không hủy hay ghi đè `c_i34pcif2` (HIYUKI copy, đang `rig`, còn `project.request.json`) khi chưa hỏi user. Không chạy Tripo khi chưa duyệt từng lần.

- **Giữ lại vì pipeline còn đọc** (danh sách ở `docs/production/assets.md`, mục đầu vào trong `work/`): `rin04-m04`, `rin04-m05`, `rin04-m08`, `rin04-m08a1`, `rin03-eclipse08G`, `rin-chain`, `rin-pure` cùng tools/rin-vfx/ (đã xóa ở R0), `rin-pose`, và `rin-niji-material05` (có khóa). User quyết "Giữ lại" (2026-12-18): không xóa các thư mục này trong đợt dọn sau.

- Tay trái Xiao để sau người (`n20261215-123219-wy3`): đã sửa, chờ user xem.
