# Phối hợp công việc trên Studio

Đọc [trạng thái](../overview/current-state.md), [quy tắc](../../AGENTS.md) và [lộ trình](../roadmap.md) trước khi chia việc. Mỗi việc có một nhánh và một worktree riêng. Việc chỉ vào main sau khi cổng đạt, qua pull request trên GitHub (`origin`, repo nguyenbinhanltv/aaa-studio). Người dùng gộp PR. Agent không push main, không force-push.

## Quy trình

Phiên chính làm các bước này, agent không làm.

1. **Chia việc.** Một việc chỉ mở khi mọi việc nó dựa vào đã ở main, và không có hai việc đang mở cùng sửa một file. Mỗi file dùng chung có một chủ. Tối đa bốn agent cùng lúc: máy Windows đã treo khi chạy sáu.
2. **Một worktree cho mỗi việc.** `bash tools/studio/worktree.sh add <task>` tạo `.claude/worktrees/<task>` trên nhánh `codex/studio-<task>`, cắt từ main, nối `node_modules`, `apps/node_modules`, `work`, `assets`, `tools/blender/out` vào checkout chính và chép các model ngoài Git. Phiên do ứng dụng desktop tạo đã có worktree và nhánh riêng (`claude/...`): lệnh đầu tiên trong đó là `bash tools/studio/worktree.sh link`.
3. **Giao việc** bằng tên việc, phạm vi file và các quy tắc ở cuối trang.
4. **Khi agent báo cáo,** đọc diff và log cổng của nhánh trước khi tin báo cáo.
5. **Chạy cổng trước khi gộp.** Một nhánh: `bash tools/test/suite.sh <name>` trong worktree của nhánh. Nhiều nhánh cùng lúc: `bash tools/studio/merge-batch.sh <name> <branch>...` trong worktree lô (`bash tools/studio/worktree.sh add batch-<name>`). Lệnh gộp các nhánh vào `codex/studio-batch-<name>` và chạy một cổng đầy đủ. Bản hiện tại còn đưa main local tới lô khi xanh: đừng dùng phần đó, vì thay đổi chỉ vào main qua PR do user gộp. Push nhánh lô và mở PR thay cho bước ấy.
6. **Đưa lên GitHub.** Push nhánh việc hoặc nhánh lô (không phải main) và mở PR vào main, kèm tên cổng, log và kết quả. Người dùng xem và gộp. Ghi phần chưa xong vào [trạng thái](../overview/current-state.md).
7. **Dọn.** `bash tools/studio/worktree.sh remove <task>`, rồi `git branch -d codex/studio-<task>`.

Giới hạn luôn áp dụng:

- **Không sửa `apps/studio/` và `packages/` trong checkout đang chạy cổng.** Bài dev server đọc cây trên đĩa.
- **Ô kiểm thử, không phải một khóa.** Bài trình duyệt chạy qua `tools/test/queued.sh`, xem [kiểm thử](testing.md). Hàng đợi nằm ở checkout chính kể cả khi bản build ở trong worktree.
- **Chuyển file dùng chung thành một việc riêng.** So ảnh chuẩn trước và sau khi chuyển. Kiểm các nhánh đang chờ gộp trước.

## Máy Windows

Checkout chính (`D:\METAGRIT\aaa-game-threejs`) có mọi file ngoài Git, và các phiên khác (HIYUKI, xưởng VRM) làm việc ngay trong đó, để lại file chưa commit.

- **Checkout chính không bao giờ đổi nhánh.** Gộp lô trong worktree lô như bước 5. Khi xanh, main nhận lô bằng `git merge`, không đụng file chưa commit của phiên khác.
- **Liên kết là junction.** `tools/studio/worktree.sh` tạo bằng `New-Item -ItemType Junction` của PowerShell, và `remove` gỡ từng junction bằng `rmdir` trước khi git đụng vào thư mục. Không chạy `git worktree remove --force` hay `rm -rf` trên worktree còn liên kết: cả hai đi theo junction và xóa sạch thư mục của checkout chính (đã mất `node_modules/.bin` một lần). Với worktree do ứng dụng desktop tạo, gỡ từng liên kết bằng `cmd //c rmdir <path>`.
- **Line ending:** nhiều file là CRLF, ví dụ `apps/studio/boot.ts`, `apps/studio/timeline.ts`, `vite.config.ts`, `index.html`. Xem bằng `git ls-files --eol <file>`. Sửa bằng byte hoặc bằng công cụ giữ nguyên line ending. Python `write_text` trên máy này đổi LF thành CRLF.

## Máy không có file ngoài Git

Bản clone không có `work/`, `assets/`, `tools/blender/out/` và các model từ 5 MB trở lên.

- **Hai model Qingxiao** dựng lại từ pipeline ([asset](../production/assets.md)) hoặc, khi người dùng đồng ý, lấy từ lịch sử Git: bản commit cuối ở `9947b1c^`, rồi chạy `node tools/glb-tiny-images.mjs` trên rig cũ của Qingxiao. `node tools/test/docs.mjs` kiểm số clip và tam giác của chúng.
- **`tests/team.mjs`** đọc `tools/blender/out/qingxiao-anim.glb`, chỉ Blender ghi ra. Thiếu file thì bài dừng ngay. `DIST=work/<name> node tools/studio/team-noraw.mjs` chạy mọi phần còn lại của bài; cổng chỉ hỏng ở `tests/team.mjs` thì tính là xanh khi bài này đạt (người dùng quyết định ngày 19/12/2026). `tools/studio/merge-batch.sh` tự làm việc này.
- **Tag** `vfx-library-frozen` và `game-final` chỉ có trên `origin` nếu đã được push. `tests/vfxlib.mjs` và `tests/vfx-vendor.mjs` cần tag đầu.

## Quy tắc giao cho agent

Giao các quy tắc này cùng tên việc.

1. **Đọc trước** `AGENTS.md`, [trạng thái](../overview/current-state.md), phần liên quan trong [lộ trình](../roadmap.md) và [kiểm chứng và bàn giao](../operations/verification.md).
2. **Ở trong worktree của mình,** trên nhánh của việc. Chưa có `node_modules` thì chạy `bash tools/studio/worktree.sh link` trước. Không đổi nhánh, không đụng checkout chính hay worktree khác, không push. `node_modules` và `work` là liên kết vào checkout chính: không xóa chúng hay thứ chúng trỏ tới.
3. **Làm đúng phạm vi việc.** Sửa file của việc và những gì việc đó buộc phải sửa; hỏi chủ trước khi đụng file dùng chung. Bài kiểm mới thêm vào `tools/test/suite.sh` thành một dòng. Tìm code theo việc nó làm, không theo số dòng trong kế hoạch.
4. **Commit nhỏ và biên dịch được.** Mỗi commit qua `npx tsc --noEmit`, `node tools/test/deadcode.mjs`, `node tools/test/docs.mjs` và bài kiểm của việc. Thêm file theo đường dẫn, không dùng `git add -A`. Giữ line ending của từng file. File mới dưới `apps/studio/` và `packages/` vào cùng commit đầu tiên dùng nó, nếu không `deadcode.mjs` hỏng.
5. **Kiểm thử im lặng và qua hàng đợi.** Mọi `chromium.launch` là headless với `--mute-audio`. Mỗi bài trình duyệt chạy riêng bằng `LOCK_NAME=<task> bash tools/test/queued.sh <command>` từ gốc worktree; bài đo thời gian khung thêm `LOCK_EXCLUSIVE=1`. Type-check, deadcode, docs và build chạy ngoài hàng đợi. Build vào `work/<task>`, không vào `dist/`. Dừng mọi server và đóng mọi trang đã mở.
6. **Dừng và hỏi trước khi:** ghi hoặc xóa trong `public/`; dùng dịch vụ trả phí; xóa thứ việc không nêu tên; sửa file của việc khác đang mở; gặp tiêu chí không đạt được như đã viết.
7. **Trước khi báo cáo:** `git merge main` vào nhánh và gỡ xung đột; rồi type-check, deadcode, docs, build vào `work/<task>` và các bài của việc, mỗi bài trong hàng đợi. Phiên chính chạy cổng đầy đủ. Thời gian khung được ghi và so, không chặn. Nếu chỉ `tests/team.mjs` hỏng vì thiếu `tools/blender/out/qingxiao-anim.glb`, chạy `LOCK_EXCLUSIVE=1 LOCK_NAME=<task> bash tools/test/queued.sh env DIST=work/<task> node tools/studio/team-noraw.mjs` và báo cả hai kết quả.
8. **Không sửa `docs/operations/verification.md` hay `docs/overview/current-state.md`.** Hai nhánh cùng thêm vào cuối một file sẽ xung đột. Đưa kết quả vào báo cáo: file đã đổi, số đo, nợ còn lại, lệnh đã chạy và kết quả.
9. **Báo cáo** nhánh và commit cuối, các commit đã làm, kết quả cổng kèm đường dẫn log, tiêu chí chưa đạt hoặc chưa kiểm được. Nói thẳng phần hỏng; một kết quả đỏ có output đáng giá hơn một lời báo xanh.
