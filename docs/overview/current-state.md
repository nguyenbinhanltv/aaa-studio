# Trạng thái AAA Studio

Người dùng làm việc bằng tiếng Việt và gọi Qingxiao là Xiao. Trang này ghi điều đang đúng: quyết định còn hiệu lực, những gì đã có, nợ còn mở và cách kiểm. Việc sắp làm nằm ở [lộ trình](../roadmap.md); quy tắc cho agent nằm ở [AGENTS.md](../../AGENTS.md). Lịch sử có trong Git.

## Đã có trên main

- **Studio v3 hoàn tất** (PR #3 trên GitHub, gộp ngày 2026-12-21). Studio là trang mặc định; không còn game độc lập.
- **Mở trống, chỉ kèm studio-demo.** `/` và `/studio` mở trang dự án. Chọn **Studio Demo → Mở dự án** để vào nội dung; liên kết có `?project=studio-demo` mở thẳng. Demo gốc được sửa và lưu trực tiếp vào SQLite trên máy. Dữ liệu trình duyệt của dự án được tách theo mã dự án. Xem [kế hoạch Studio mở trống](../planning/studio-demo.md) và [nội dung demo](../../projects/studio-demo/README.md).
- **Cấu trúc thư mục:** `apps/` (studio, api, mcp, worker), `packages/` (core, renderer, animation, audio, vfx, runtime), `projects/studio-demo/`, `integrations/tutien3d/`, `pipelines/`, `tools/`, `tests/`. Xem [kiến trúc](../architecture/overview.md).
- **Giao diện:** bảy workspace (Nhân vật, Xưởng Charakuru, Hoạt ảnh, Kỹ năng VFX, Thư viện SFX, Thư viện VFX, Phòng tập) trên một sân chung có hai chế độ Sáng và Tối. Mọi thao tác là lệnh, gọi được từ bảng lệnh Ctrl+K. Đi hết các việc chính được chỉ bằng bàn phím. Axe báo 0 vi phạm nặng. Xem [hướng dẫn Studio](../studio/guide.md).
- **Phòng tập** nạp trận đấu khi cần. HUD trận đấu chỉ hiện trong Phòng tập hoặc với `?qa`.
- **Local:** SQLite, API trên máy, MCP chỉ đọc, worker kiểm file. Hai gói thử đã qua backup, restore và rollback. Xem [vận hành local](../operations/local.md).
- **Skill giao diện:** mọi thay đổi giao diện Studio theo [`$studio-ui`](../../.agents/skills/studio-ui/SKILL.md).

## Quyết định của user còn hiệu lực

| Việc | Quyết định |
|---|---|
| Thay đổi vào main | Mỗi việc làm trên nhánh và worktree riêng, qua cổng rồi mở PR vào `main` trên GitHub. User gộp PR. Agent không push lên `main`. |
| Build | Không build vào `dist/` khi user chưa bảo. Build thử vào `work/<tên>`. |
| `public/` | Ghi hoặc xóa file phải được duyệt từng lần. |
| Model lớn | Model từ 5 MB trở lên ở ngoài Git và được dựng lại từ pipeline. Xem [tài nguyên](../production/assets.md). |
| Dịch vụ trả phí | Hỏi trước mỗi lần chạy Tripo, Dreamina hay fal.ai. Gói Tripo được mua lại ngày 2026-12-20. |
| Tiếng game khi kiểm thử | Luôn tắt. Quy tắc nằm trong `AGENTS.md`. |
| Âm thanh | Được phối file SFX chất lượng cao với âm tổng hợp bằng code. Kho nguồn là 53 mẫu Foley CC0; âm tổng hợp giữ làm dự phòng. Không tải file giọng nói. |
| Hiệu năng | Giữ 60–120 FPS. |
| VFX | Đạt chất lượng như video tham khảo nhưng không chép nhân vật, chiêu hay lời thoại của game khác. Không tải dữ liệu wiki. |
| Cutscene | Không dùng clip video có mặt nhân vật để quay cận mặt. |
| Animation Xiao | Dài và nặng. Không đổi thời điểm trúng đòn, điểm hủy đòn hay sức mạnh. Không thêm xương xoắn cẳng tay khi chưa có ảnh chứng minh là cần. |
| Vũ khí Xiao | Kiếm bay theo animation, kiếm ảo ẩn khi đứng yên, không có bao kiếm. |
| Charakuru | User đã được cấp phép và bảo dựng local. Kit ở `D:\METAGRIT\charakuru`, dữ liệu ở `%APPDATA%\Charakuru`. Không chép kit vào Git hay đưa engine vào bản build công khai khi chưa có văn bản cho phép phân phối. Không hủy hay ghi đè dự án `c_i34pcif2` (bản sao HIYUKI đang rig) khi chưa hỏi user. |
| Đã gỡ hẳn | Rin và bốn cutscene, Kaede và lưỡi hái, trailer, lớp NPR, game độc lập, cốt truyện, nhạc nền, pha hai của Suhsin. Không dựng lại khi user chưa bảo. Mốc khôi phục: tag `game-final`, `rin-before-removal`, `vfx-library-frozen`, `patches-frozen`. |
| Thư mục giữ lại | Các thư mục `rin*` trong `work/` mà pipeline còn đọc được giữ theo quyết định "Giữ lại" của user (danh sách ở [tài nguyên](../production/assets.md)). Không xóa trong đợt dọn. |
| Tài liệu | Mỗi chủ đề một bản hiện hành, viết bằng tiếng Việt (skill và `AGENTS.md` viết tiếng Anh). Không tạo bản đánh số hay bản sao. |

## Nợ còn mở

- Mở Studio Demo không kèm `item` vẫn tải trận đấu và Suhsin (3,5–11,0 s, 46,3 MB). Trang dự án `/` sẵn sàng trong 0,1–0,2 s và không tải game.
- Một preset VFX lưu ngay sau khi Studio sẵn sàng có thể bị `resumeProject` ghi đè (`apps/studio/studio.ts`).
- Chờ user nghe lại âm thanh và xem chuyển động Xiao sau khi sửa tay trái (ghi chú `n20261215-123219-wy3`).
- Worktree `D:\METAGRIT\aaa-studio-check` và nhánh `codex/studio-layout-wip` của Codex còn trên máy. Nội dung đã vào main; giữ nguyên cho tới khi user bảo dọn.

## Cách kiểm

[Kiểm thử Studio](../development/testing.md) liệt kê từng bài và cổng chung. [Kiểm chứng và bàn giao](../operations/verification.md) ghi cách nghiệm thu và bằng chứng mới nhất.
