# Trạng thái dự án (cập nhật 2026-12-18)

File này chỉ giữ ba thứ: quyết định của user còn hiệu lực, việc còn mở, ai đang làm gì. Cách game hoạt động và cách làm việc nằm trong `README.md` và `docs/`; lịch sử nằm trong git (`git log`, bản cũ của file này: `git show beb0c4d:SESSION-STATE.md`).

User làm việc bằng tiếng Việt, và gọi Qingxiao là "Xiao".

## 1. Quyết định của user còn hiệu lực

| Việc | Quyết định |
|---|---|
| `dist/` | Chỉ build khi user bảo. Lần gần nhất: 2026-12-17, từ commit `432fd30`. |
| `public/` | Ghi hoặc xóa file phải được duyệt. |
| Trailer | Bỏ hẳn theo lời user (2026-12-18): chế độ quay trailer, script render, tài liệu và thư mục xuất đã xóa. Bản cũ trong git, trước commit `d21af28`. |
| Dịch vụ trả phí | Không chạy Tripo, Dreamina, fal.ai khi chưa được duyệt từng lần. Tripo đã hết hạn từ 2026-12-15: model mới dựng trong Blender theo concept. |
| Tiếng game khi test | Phải tắt. Quy tắc trong `AGENTS.md`. |
| Âm thanh | Hiệu ứng luôn tổng hợp bằng code và "tiếp tục nâng cấp chất lượng"; file audio "chỉ để làm nhạc nền". Không tải file voice. |
| Hiệu năng | Giữ 60–120 FPS. |
| VFX | Đạt chất lượng như video tham khảo, nhưng không sao chép nhân vật, chiêu hay lời thoại của game khác. Không tải dữ liệu wiki. |
| Cận mặt trong cutscene | Không dùng clip video có mặt nhân vật (2026-12-15). |
| NPR | Lớp NPR đã gỡ theo lời user (2026-12-14). |
| Studio | Từ Studio v2 G6 (2026-12-19) Studio là địa chỉ gốc `/` (`/studio` là cùng trang), có trong bản build, giao diện tiếng Việt; không còn game, thẻ tạm dừng, bảng hướng dẫn phím hay Anim Inspector (mất nhỏ trong Q1). Phím trận đấu chỉ chạy trong Phòng tập (`?practice`); trang kiểm thử `?qa` giữ trận đấu trần với phím tự do. Trước G6: ở `/studio`, phím dev tắt trong game. Vũ khí trong Studio (user, 2026-12-18): bỏ kiếm, kiếm bay của Xiao và lưỡi hái khỏi danh sách, chỉ còn Xích Kiếm của Rin (commit `53544a5`). File kiếm cũ của Xiao (qingxiao_jian.glb) cũng đã bỏ khỏi game theo lời user (2026-12-18): game vẫn tải nó nhưng không vẽ ra khung nào (đo trên 47 clip), vì kiếm của Xiao giờ dựng bằng code (`src/spirit-jian.ts`, `src/sword-rig.ts`). Gỡ cùng lúc: module weaponkit trong src (chỉ dùng để gắn file này) và dòng preload trong `index.html`. File còn trong git trước commit gỡ. |
| Rin | **Hết hiệu lực 2026-12-19** khi game bị bỏ (Studio v2): Rin là nhân vật của Studio như Xiao. Cũ: "Bỏ nhân vật Rin khỏi game chỉ để trong studio để testing" (user, 2026-12-18, commit `ed0f902`). Game ở `/` chỉ có Xiao và không tải model, mã hay dữ liệu VFX của Rin (user chọn "Không tải Rin trong game"). Rin có ở `/studio`, ?studio, `?qa`, `?teamQA`. Cutscene của boss: "Tắt trong game", vẫn xem trong Studio; boss gục rồi đứng dậy lại sau 2 giây (từ Studio v2 G3 là luật chung). |
| Animation Xiao | "Dài và nặng như Rin". Không đổi thời điểm trúng đòn, điểm hủy đòn, sức mạnh. Không thêm xương xoắn cẳng tay nếu chưa gửi ảnh chứng minh là cần. |
| Vũ khí Xiao | Phương án kiếm A: kiếm bay theo animation, ẩn kiếm ảo khi đứng yên, bỏ bao kiếm. Bao kiếm đã gỡ khỏi file kiếm, game và Studio (2026-12-18, commit `013fa23`). |
| Thay nhân vật | User đã yêu cầu thay Rin trong game và Studio bằng Golden Eclipse 03 bản 08G và xóa Rin cũ. Với Xiao vẫn cần duyệt bản cuối. |
| Kaede | Xóa khỏi dự án theo lời user (2026-12-17). Lưỡi hái giữ lại hôm đó cũng đã xóa theo lời user (2026-12-18): file game và shader còn trong git ở commit `ed0f902`, bản cũ của Kaede ở commit `ba79aac`. Nguồn của lưỡi hái ngoài git (các thư mục scythe07, scythe07b, scythe-split trong work và kaede-redux trong assets/raw) đã xóa hẳn theo lời user (2026-12-18), không khôi phục được; danh sách file đã xóa ở `work/cleanup/lists/scythe-sources-2026-12-18.txt`. |
| Patch cũ | Thư mục patch cũ (`wire-*.py`) đã bỏ khỏi cây theo lời user (2026-12-18); còn ở tag `patches-frozen`. |
| Model nặng | Model từ 5 MB trở lên không commit (user, 2026-12-18): `Rin04.glb`, `qingxiao-frostblade.glb`, `qingxiao.glb` nằm trong `.gitignore`. Cách dựng lại ở `docs/assets.md`. Từ 2026-12-18 `Rin04.glb` được nén không mất dữ liệu (`tools/glb-meshopt-lossless.mjs`) và rig Xiao cũ không còn ảnh (`tools/glb-tiny-images.mjs`); bản trước đó ở `assets/raw/shipped/`. |
| Dọn `work/` | Kế hoạch `work/cleanup/PLAN-4.md` (thay `PLAN-3.md`). User (2026-12-18): xóa hết dòng Rin03, mốc Rin04 trung gian, `rin-clay48`, trailer, `tools/rin-vfx`, prompt và thư mục thử của hai vòng lặp; xóa hẳn, không cách ly; vẫn ghi danh sách trước khi xóa. |
| Chế độ cũ | Các liên kết Rin cũ và bộ chiêu cũ vẫn mở game hiện tại (chỉ có Xiao). **Hết hiệu lực 2026-12-19** (Studio v2 bỏ game; vòng G1 gỡ liên kết cũ). |
| Studio v2 | User duyệt "Theo đề xuất" cho cả 7 câu ở mục 9 của `STUDIO_PLAN_V2.md` (2026-12-19): bỏ game, trận đấu thành Phòng tập; (1) giữ bốn cutscene làm mục xem trong Studio, bỏ phần tự kích hoạt theo cốt truyện; (2) bỏ nhạc nền và xóa 4 file OGG nhạc nền trong `public/assets` (đã xóa ở G2); (3) xóa pha hai của Suhsin, giữ pha một làm đối thủ; (4) gỡ đóng băng thư viện VFX của skill có ghi lại, xóa dần trang rời khi phòng tương ứng chạy trong Studio; (5) 98 hiệu ứng bên thứ ba chỉ ở bản chạy trên máy, không vào bản build công khai; (6) tách `src/main.ts` và dời file chỉ trong khoảng yên lặng user chỉ định (user chỉ định "tối nay" 2026-12-19 rồi hủy vì đổi máy: G7, G8, G10 đứng chờ khoảng mới); (7) plugin `frontend-design` và `Design` (user tự bật). Điểm khôi phục: tag `game-final` (`8da5ef6`), tag `vfx-library-frozen` (`28ceb0b`), bản chép ba model ở `assets/raw/shipped/game-final-2026-12-19/` (ngoài git); `dist/` build 2026-12-18 15:25 là bản game cuối, không build lại. Thư viện VFX của skill mở lại trên giấy tờ ngày 2026-12-19 (vòng V0): `references/archive-policy.md`, `SKILL.md`, `references/studio.md`. |
| Máy macOS | Bốn quyết định của user khi chuyển sang máy macOS (2026-12-19): (1) ba model nặng lấy từ lịch sử git (bản commit cuối ở `9947b1c^`, rồi `tools/glb-meshopt-lossless.mjs` cho Rin04 và `tools/glb-tiny-images.mjs` cho rig cũ của Xiao), được ghi vào `public/assets` cho việc này; (2) máy không có file thô của Blender mà `tests/team.mjs` đọc: cổng chỉ đỏ ở bài đó thì vẫn gộp vào main, sau khi `tools/studio/team-noraw.mjs` qua; không sửa `tests/team.mjs`; (3) viết lại `docs/studio-v2-agents.md` và `tools/studio/merge-batch.sh` rồi commit; (4) cả thời gian loop chạy trên máy này là khoảng yên lặng cho G7, G8, G10. Vẫn không push: user tự push. |

## 2. Việc còn mở

**Studio v2: tiến độ khi dừng (2026-12-19 17:30, user đổi account và máy).** Main ở commit có nhật ký "batch 4"; cổng đầy đủ `batch4` xanh. 20 trong 40 vòng của `STUDIO_PLAN_V2.md` đã vào main: P0, V0, L0, G1, G2, G3, G4, G5, G6, X1, V1, V2, V3, G9a, L1, L2, L3a, L3b, A1, chuẩn bị G7 (công cụ ảnh mốc `tools/studio/golden.mjs`, kiểm kê `docs/main-carve-inventory.md`, số dòng có từ trước G6 nên chạy lại `tools/studio/main-inventory.mjs` trước G7), cùng nửa server của V6. Chi tiết từng vòng, nợ cũ và lệnh kiểm ở `STUDIO_LOOP_LOG.md`.
- **Việc tiếp theo, theo thứ tự:** L4 (khung mới; mọi khu và thư viện VFX chờ nó) → song song L5, L6, L7, A2, A3, V4, V5 → A4, A5, giao diện V6, V7, V8, V9 → L9, L8. G9b đến G9d chờ G7, G8.
- **G7, G8, G10 chưa làm.** Khoảng yên lặng "tối nay" (user, 2026-12-19) bị hủy vì user đổi máy; phiên mới phải hỏi user khoảng mới trước khi tách `src/main.ts` hay dời file.
- **Cách đã chạy:** agent nền, mỗi agent một worktree trong `.claude/worktrees/` (đã gỡ hết), nhánh `studio-v2-*`; tối đa 4–5 agent cùng lúc (máy treo lúc 12:15 khi chạy 6). Agent tự `git merge main` trước khi báo; main session gộp theo lô (`git merge --no-ff`), chạy một cổng đầy đủ mỗi lô: `LOCK_NAME=studio-loops bash tools/test/locked.sh bash tools/test/suite.sh <tên>`. User cho phép gộp không cần hỏi khi cổng xanh. Không sửa `src/` khi cổng đang chạy (bài dev-server đọc `src/` thật).
- **Worktree có junction** (`node_modules`, `work`, `assets` trỏ về bản chính): gỡ từng junction bằng `cmd //c rmdir` trước khi xóa worktree; `git worktree remove --force` đi xuyên junction và đã xóa `node_modules/.bin` một lần (sửa bằng `npm install`, rồi trả `package-lock.json` về byte cũ).
- **GitHub:** remote `origin` = `https://github.com/nguyenbinhanltv/aaa-studio.git` (repo công khai), thêm 2026-12-19. GLB từ 5 MB trở lên không có trong git (`src/rin04/Rin04.glb`, `qingxiao-frostblade.glb`, `qingxiao.glb` cũ), và cả thư mục `assets/` (model gốc, motion), `tools/blender/out/` (có `qingxiao-anim.glb` mà `tests/team.mjs` cần), `work/` cũng nằm ngoài git: chép tay cả thư mục dự án sang máy mới, hoặc dựng lại theo `docs/assets.md`.
- **Máy mới (macOS 15, Apple M4), kiểm 2026-12-19: chưa sẵn sàng, chưa mở vòng nào.** Clone bằng `af1d5b3`, trùng `origin/main`, cây sạch, không có worktree. `npm ci` xong, `npx tsc --noEmit` xanh, `node tools/test/deadcode.mjs` xanh. Các file ngoài git **chưa có trên máy** (tìm cả ổ không thấy bản chép nào): `src/rin04/Rin04.glb`, `public/assets/qingxiao-frostblade/qingxiao-frostblade.glb`, `public/assets/qingxiao/qingxiao.glb`, cả thư mục `assets/`, `work/`, `tools/blender/out/` (có `qingxiao-anim.glb`), và file studio.local.json. Vì vậy `node tools/test/docs.mjs` đỏ 19 chỗ (đo trước khi thêm ghi chú này), tất cả là "thiếu file" (16 chỗ do ba GLB, ba chỗ do thư mục assets), và cổng đầy đủ chưa chạy. Việc phải xong trước khi chạy tiếp L4:
  - Chép các file trên sang. Ổ đĩa chỉ còn 19 GB trống trong khi `work/` trên máy cũ là 24 GB: phải dọn ổ hoặc chỉ chép phần pipeline còn đọc (danh sách ở `docs/assets.md`).
  - `tools/test/locked.sh` chờ mãi khi chưa có thư mục work (không ghi được file khóa): tạo thư mục đó trước khi chạy cổng.
  - Máy không có Blender. Chrome và Playwright có sẵn. `tests/golden-eclipse.mjs` (trong cổng) mở Chrome với cờ ANGLE d3d11 của Windows: chưa biết trên macOS chạy ra sao, xem ở cổng đầu tiên.
  - Ghi chú về junction và lệnh rmdir của cmd ở trên là của Windows; trên macOS worktree dùng symlink, gỡ bằng `rm` trên chính symlink (không có dấu gạch chéo cuối).
  - User nhắc tới tài liệu studio-v2-agents.md trong docs và script merge-batch.sh trong tools/studio: cả hai không có trong git (mọi nhánh, cả `origin`), nên cũng phải chép từ máy cũ hoặc viết lại từ mục "Cách đã chạy" ở trên.
  - Khoảng yên lặng cho G7, G8, G10: user gửi mẫu câu nhưng chưa điền giờ; vẫn chưa có khoảng nào.

**Dọn dẹp đợt 4** (`work/cleanup/PLAN-4.md`) xong 2026-12-18 theo lời user: chỉ giữ thứ game và Studio dùng.
- Code: bỏ chế độ trailer, các script Rin cũ, export không dùng, bao kiếm của Xiao. `tsconfig.json` bật `noUnusedLocals` và `noUnusedParameters`, nên một tên không dùng làm hỏng build; `tools/test/deadcode.mjs` (file trong `src/` không ai dùng, export không ai dùng) nằm trong `tools/test/suite.sh`.
- Đã xóa hẳn các nhóm trong `work/cleanup/DELETE-2026-12-18b.md`: `work/` từ 75,0 còn 24 GB, `assets/raw/` từ 3,0 còn 0,1 GB.
- Game tải 103 MB xuống 86 MB mà không đổi hình: `Rin04.glb` nén không mất dữ liệu, rig Xiao cũ bỏ ảnh, file kiếm bỏ bao kiếm.
- **Giữ lại vì pipeline còn đọc** (danh sách ở `docs/assets.md`, mục đầu vào trong `work/`): `rin04-m04`, `rin04-m05`, `rin04-m08`, `rin04-m08a1`, `rin03-eclipse08G`, `rin-chain`, `rin-pure` cùng `tools/rin-vfx/`, `rin-pose`, và `rin-niji-material05` (có khóa). User quyết "Giữ lại" (2026-12-18): không xóa các thư mục này trong đợt dọn sau.
- Để sau: nén `qingxiao-frostblade.glb` cùng cách (đo thử 31,3 còn 25,8 MB) và bỏ rig Xiao cũ, khi Xiao chốt; đổi `v2.json` sang nhị phân khi VFX Rin04 chốt.
- Hai test đỏ có từ trước đợt này (`studio.mjs`, `cutscenes.mjs`) đã sửa trong phần A của kế hoạch Studio (2026-12-18), xem dưới.

**Gỡ Rin khỏi game** xong 2026-12-18 (commit `ed0f902`): game tải 86,0 MB xuống 52,2 MB. `src/main.ts` quyết một lần (`withRin`); không có Rin thì `src/rin04/absent.ts` đứng thay. Chi tiết ở `docs/characters.md`.

**Nâng cấp Studio**: kế hoạch ở `work/studio/PLAN-4.md` (2026-12-18). Phần A (sửa lỗi) xong 2026-12-18, kết quả từng mục ghi trong file kế hoạch: Xích Kiếm hiện trên giá vũ khí; 45 clip của Rin có nhóm và tên theo bảng animation đã duyệt; chiêu R của Xiao gọi là "Thiên Sương Vạn Kiếm" ở Studio và tài liệu (theo đề xuất, user chưa phản đối); ghi chú của mục đã bỏ có nhóm riêng và nút đóng; bài cutscene (nay là `tests/cinema.mjs`, G3) và `tests/studio.mjs` viết lại theo bộ chiêu Rin04 (E của Rin04 đánh tại chỗ trong 3 m nên test phải khóa mục tiêu và chạy vào tầm). Sửa thêm: Rin04 né ngang và né lùi không dịch chuyển (`src/rin04/motion.ts`). Dáng đứng của Xiao trong Studio không phải lỗi (đúng clip nghỉ của game). User đã trả lời câu 3 (bỏ file kiếm cũ khỏi game) và câu 4 (xóa hẳn nguồn lưỡi hái); cả hai đã làm. Phần B, C, D chưa được duyệt; câu 1 (thứ tự làm) chưa trả lời. → 2026-12-19 user bảo "Tiếp STUDIO_PLAN" (kế hoạch nối tiếp là `STUDIO_PLAN.md`, nhật ký `STUDIO_LOOP_LOG.md`; không có plan "Studio v2"). Đã làm và commit: C1 ngăn Tham khảo (video gốc chạy cùng frame với clip), C2 Lab · Số đo (thước H, đo đoạn, độ phủ và thời lượng so với video), B2 (Đánh trên không, Plunge, Heaven's Reckoning; 4 mốc pha của R trên thanh thời gian), B1 (Kiếm linh và Đại kiếm Thiên Sương dựng bằng code trên giá vũ khí — khác quyết định 18-12 "chỉ còn Xích Kiếm", chờ user duyệt hoặc gỡ commit `dcacfab`), D1 (`/studio?item=qing` không tải Rin, 56 MB thay vì 108), D3 (trạng thái Studio trong `src/main.ts` gom vào `studioCtl`). Còn: D2 (trang 00GameDevs trong `public/`, cần user duyệt), mục đỡ đòn và rời sân của Xiao. Kế hoạch tiếp theo ở `STUDIO_PLAN_V2.md`: bản của phiên 18–19-12 (account trước, bản nháp trong `D:\claude-tmp\claude\s\554102537633\scratchpad\v2\`) được viết nốt mục 5 và 7 rồi ghép ngày 19-12. Bỏ game, trận đấu thành Phòng tập, năm khu Nhân vật · Hoạt ảnh · Kỹ năng VFX · Thư viện VFX · Phòng tập, 40 vòng trong 8 giai đoạn. Chưa làm vòng nào; chờ user trả lời 7 câu ở mục 9 (câu 1–4 xóa thứ đã duyệt).

Lưu ý khi chạy test: phiên khác đang sửa Xiao liên tục trong cùng cây mã. Test chạy server dev trên cây nguồn (`golden-eclipse`, `rin04-kit`, `rin04-vfx`) có thể gặp file viết dở của phiên đó; test đo thời gian khung (`cutscenes`) trượt khi máy bận. Gặp vậy thì chạy lại riêng.

**Ghi chú studio** (`node tools/studio-note.mjs list`):
- Rin04 + W04 đã thay hẳn 08G (user xác nhận 2026-12-18): rig 183 xương, 45 clip, bộ chiêu ở `src/rin04/kit.ts`. Xem [bộ chiêu](docs/characters.md).
- Vòng lặp Rin dừng sau vòng 47 theo lời user (2026-12-18), prompt của hai vòng lặp đã xóa (còn trong git, trước commit `89f701d`); mọi thay đổi đã nằm trong `src/rin04` và `src/main.ts` (đến commit 8d2913d). Nhật ký ở `work/rin-xiao-loop/rin/STATE.md`, tổng kết `SUMMARY-33-40.md`. User chưa nghe/xem các thay đổi từ vòng 17.
- Tay trái Xiao để sau người (`n20261215-123219-wy3`): đã sửa, chờ user xem.

**Chờ user xem hoặc nghe:**
- Bộ hiệu ứng âm thanh: mới soát bằng số đo, chưa ai nghe. Mở `work/audio-preview/index.html`.
- Animation Xiao dựng tay, sau lượt kiếm bay và lượt sửa tay.

**Quy trình VFX** (skill `aaa-combat-vfx`, nâng cấp theo lời user 2026-12-18; commit `4baca43`, `366ff6e`, `3900be4`):
- Workflow 22 bước 00–21 ở `.agents/skills/aaa-combat-vfx/references/workflow.md`: mỗi bước một bản xem thử và một lần duyệt. Ba lối tham khảo (tự sinh, video có sẵn, không tham khảo) và một đường sửa nhanh cho hiệu ứng đang có trong game.
- Công cụ trong `scripts/` của skill: `capture` (quay take sạch và take có hiệu ứng, khớp theo khung clip), `spec-check`, `seek-check`, `measure`, `compare`. Kiểm bằng `node .agents/skills/aaa-combat-vfx/scripts/test.mjs`.
- Chiêu thử chưa bắt đầu: Rin04 `Held_Burst`, đề bài bước 00 ở `work/vfx-ref/rin04/held-burst/brief.md`, chờ user duyệt. User chọn sinh ảnh qua AGY, video qua Dreamina và Muse; Muse chưa có đường trên máy (không có `FAL_KEY`). Chưa sinh ảnh hay video nào.
- Kế hoạch và tiến độ: `work/vfx-workflow/SKILL-UPGRADE-PLAN.md`.

**VFX** (`work/vfx-loop/BACKLOG.md`):
- HUD còn lộ ở vài khung của tuyệt kỹ (37); chớp trắng khi trúng đòn còn mạnh (42); giật 45–110 ms lẻ tẻ khi biến hình, chỉ thấy ở bản headless (43).

Kiểm tra Rin bằng `node tests/golden-eclipse.mjs` và `node tests/combat-assets.mjs`. Bài kiểm tra đổi nhân vật nằm ở `tests/team.mjs`.

**Nhân vật:**
- Xiao dựng lại từ concept (`work/xiao-rebuild/HANDOFF.md`): mốc 1 (mặt) đã duyệt. Mốc 2 (tóc) user chê "Output gì chán vậy", để Codex làm lại.
- 9 clip Xiao vẫn là mocap; danh sách trong `docs/animation.md`.

**Để sau có chủ ý:** nhạc giải mã cả 4 bài vào RAM (~123 MB).

## 3. Ai đang làm gì

- **Studio v2 (từ 2026-12-19):** các vòng của `STUDIO_PLAN_V2.md` sẽ xóa phần game (liên kết cũ, nhạc nền, cốt truyện, pha hai Suhsin, HUD) và sau đó tách `src/main.ts` thành hai thư mục mới (lõi dùng chung và đấu trường cũ, xem mục 5 của kế hoạch). Việc tách (G7, G8) và dời file (G10) chỉ làm trong khoảng yên lặng user chỉ định: **trên máy macOS, user chỉ định cả thời gian loop chạy (2026-12-19); khoảng đêm 2026-12-19 trên máy cũ đã hủy**. Trong khoảng đó phiên khác không sửa `src/main.ts` và không sửa các file G10 dời (`src/` gốc: `world`, `combat`, `skills`, `boss`, `render`, `theme`…, xem mục 5 của kế hoạch). Sau khi một khối đã dời, sửa ở file mới (bảng "main.ts đi đâu" ở mục 5 của kế hoạch). Quay lại bằng `git revert` đúng commit, không khôi phục cả file. Các vòng V sẽ dời file trong `.agents/skills/aaa-combat-vfx/assets/library`.
- **Thư viện VFX, nhánh `studio-v2-vfx-foundation` (2026-12-19, V1–V3):** sửa trong skill `aaa-combat-vfx`, đã kiểm `git diff --quiet` trước khi sửa: V1 thêm `.agents/skills/aaa-combat-vfx/scripts/seek-core.mjs` (kèm file `.d.mts`; `seek-check.mjs` chỉ còn dòng lệnh) và `.agents/skills/aaa-combat-vfx/assets/effect.sample.d.mts`. V2 dời tám module (`textures`, `shaders`, `slash`, `particles`, `impact`, `cinematic`, `duel`, `eclipse-fx`) sang `src/vfxlib/` (R100), xóa `lab.mjs`, `lab.html`, `qa.mjs` (phòng Nhật thực chạy trong Studio), đổi dòng `import` của 22 file thư viện còn lại, bỏ mục `lab` trong `build.mjs` và `studio-build.mjs`, sửa liên kết trong `references/library.md`, `eclipse.md`, `arts.md` và câu kiểm trôi trong `archive-policy.md`. V3 dời nguyên thư mục `00gamedevs` sang `vendor/00gamedevs/` (R100, có `vendor/README.md`), xóa `gallery.mjs`, `gallery.html`, `gallery-build.mjs`, `gallery-test.mjs`, `collection.mjs`, `preview.mjs` (98 hiệu ứng chạy ở phòng tham khảo của Studio, chỉ ở dev và preview), bỏ thẻ `gallery` trong `studio-build.mjs`, sửa liên kết trong `references/atlas.md` và hai dòng bảng của `archive-policy.md`.
- **`.agents/skills/`**: nhiều phiên cùng sửa trong ngày 2026-12-18. `aaa-combat-vfx`: phiên Claude về quy trình VFX sửa theo lời user (workflow, công cụ), và một phiên khác thêm `references/vfx-sources.md` (commit `ba4d18f`). `aaa-character-3d` và `aaa-combat-animation`: do phiên khác sửa (`7cc5b03`, `1ef3ed9`, `19372d9`, `314a082`); phiên VFX không đụng. Sửa tại chỗ từng đoạn, commit theo đường dẫn, không khôi phục cả file.
- **Các phiên Claude** về VFX, Kaede, tay Xiao, vũ khí và boss cáo: đã xong và lưu trữ.
- Cổng 5173 thường là server của user hoặc phiên khác: dùng cổng riêng.
- Mọi agent: đọc `AGENTS.md`, chỉ commit file của mình, không khôi phục cả file của người khác. Máy này từ chối heredoc dài: viết script ra file rồi chạy.
