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
| Thay đổi vào main | Chỉ qua PR trên GitHub do user gộp (user chốt 2026-12-21, thay cho quyết định cũ "cổng xanh thì gộp"). Mỗi việc làm trên nhánh và worktree riêng, qua cổng, push nhánh rồi mở PR. Agent không tự gộp hay push vào `main`. |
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
- Chờ user chọn trên hai trang nghe thử `work/sfx-pilot/index.html` và `work/sfx-pilot/library.html`. Phần katana đã chọn xong. Xem [kế hoạch âm thanh](../planning/audio.md).
- Bảng đối chiếu 153 dòng giữa xưởng Charakuru và kit chưa làm lại kể từ commit `dd64ba5`.
- Nút **Xóa** trên bảng Hiệu năng chưa hoàn tác được.
- Các phòng thử VFX chưa áp chỉnh màu của cảnh chính, nên góc khung chưa khớp với sân chính.
- Bộ quét chưa đi tới: 52 lệnh trong bảng lệnh, thao tác trong tab (kéo, thanh trượt, nút có tham số), điều khiển trực tiếp trong Phòng tập, hộp chọn file, tải xuống, clipboard và bên trong xưởng Charakuru. Xem [rà soát](../research/studio-audit.md).
- Hướng import trong [kiến trúc](../architecture/overview.md) chưa được kiểm tự động (`layout.mjs` chỉ kiểm import có tồn tại). Đang có import ngược: `packages` → nội dung demo (14), nội dung demo → `apps/studio/ui` (10), `apps/studio` → `.agents`, `tools`, `vendor` (7), `tools` → `tests/lib` (10); trong `packages`, `core` và `renderer`, `vfx` import lẫn nhau.
- `activeProject()` còn cố định là `studio-demo`. Ghi chú có ảnh vẫn ghi file qua Vite, chưa vào SQLite. Worker mới có bộ chạy `verify`.
- Chưa rõ pipeline nào còn đọc các thư mục `rin*` trong `work/` sau khi gỡ Rin. Quyết định "Giữ lại" vẫn có hiệu lực.
- `tools/studio/merge-batch.sh` vẫn đưa `main` ở máy tiến lên khi cổng xanh, trái với quy tắc chỉ qua PR. Cần đổi để nó chỉ chạy cổng và để lại nhánh lô cho PR.
- Mã còn lệch với tài liệu: `pipelines/audio/pack-foley.py` vẫn ghi kho Foley vào `packages/audio/`, trong khi kho đang dùng ở `projects/studio-demo/content/audio/`; `pipelines/twin-casts/compare.ps1` dùng `-b:a` với AAC (FFmpeg 9.1 treo với tổ hợp này); chú thích đầu file trong `tests/studio.mjs`, `tools/studio/golden.mjs`, `tools/studio/main-inventory.mjs` và `apps/studio/project/storage.ts` còn trỏ vào vòng hoặc tài liệu cũ.
- Worktree `D:\METAGRIT\aaa-studio-check` và nhánh `codex/studio-layout-wip` của Codex còn trên máy. Nội dung đã vào main; giữ nguyên cho tới khi user bảo dọn.

## In progress (2026-12-21)

- **This PR (#4) is being translated into English** before it is merged: the user wants project docs in English (chat and the Studio's UI stay Vietnamese). The language rule in the decisions table above and in `docs/decisions/organization.md` changes with it.
- **Xưởng nhân vật:** plan approved (rounds A0–A9), on local branch `charakuru-plan`, file `docs/planning/charakuru.md`; A0 starts after this PR.
- **Workshop bug fixes:** branch `claude/adoring-volhard-e0013a` fixes three blocking bugs in the current workshop (shelf scroll, the "Thêm" fold, the step strip) and opens its own PR.

## Cách kiểm

[Kiểm thử Studio](../development/testing.md) liệt kê từng bài và cổng chung. [Kiểm chứng và bàn giao](../operations/verification.md) ghi cách nghiệm thu và bằng chứng mới nhất.
