# Lộ trình AAA Studio

**Đang thực hiện** · Dùng [trạng thái](overview/current-state.md) để kiểm quyết định còn hiệu lực. Lịch sử lô đã gộp có trong Git. Các mục dưới đây là tiêu chí đích, không xác nhận mọi thay đổi đã vào nhánh hiện tại.

## 1. Ưu tiên

- **Studio mở trống.** Trên bản cài mới chỉ có thẻ [Studio Demo](planning/studio-demo.md). Chưa có dự án đang mở. Toàn bộ nội dung game mẫu thuộc studio-demo. Tu Tiên chỉ xuất hiện khi kết nối chủ động. Catalog và trình biên tập dùng cùng một ID trong SQLite trên máy.
- Giữ Studio và Phòng tập, hoàn thành luồng khởi động, sân chung, bảy workspace và kiểm tiếp cận. Các vòng kiểm kê và gỡ Rin đã kết thúc.
- Duy trì kiểm thử đường dẫn, catalog và lưu trên máy trong từng lô. Dùng một cây tài liệu và đường dẫn mặc định. Không tạo nhánh tài liệu theo số phiên bản.
- Pilot local đã giao hai gói thử. [Kiến trúc](architecture/local.md) và [hướng dẫn](operations/local.md) ghi phạm vi đã chạy. [Cloud](planning/cloud.md) đang tạm hoãn.

## 2. Thiết kế đích

Đường dẫn in nghiêng chỉ vị trí dự kiến cho file chưa có trong cây này.

### 2.1 Khởi động

**Tách hai thời điểm khi triển khai P6.** Đầu tiên chỉ hiện danh sách dự án. Các bước tạo renderer, tải nhân vật, dựng sân và warm dưới đây áp dụng sau khi người dùng mở demo. Giữ tiêu chí của các lô B1–B3 tại mốc của chúng, đo riêng lần mở editor trống và lần mở demo.

- `index.html` chỉ còn: canvas, gốc `#studio`, `#mute`, và một **khung Studio tĩnh** (thanh trên, thanh bên bảy mục, các
  ô trống, màn tải trong ô viewport). Khung này vẽ ngay khi HTML tới, trước mọi JS và model.
- Màn tải của Studio nằm trong ô viewport, tiếng Việt, theo bước có thật: "Khởi tạo đồ họa", "Tải nhân vật", "Dựng sân",
  "Làm nóng shader", "Mở Studio"; mỗi bước có thanh tiến độ theo byte khi biết tổng. Lỗi thì màn tải thành **màn lỗi**:
  bước nào hỏng, thông báo ngắn, nút "Tải lại", nút "Chép chi tiết" (stack, trình duyệt, GPU), liên kết mở `?item=` an
  toàn. Không còn chữ "VESPER / Synchronizing…".
- Thứ tự: khung Studio → renderer và sân nền chung → mục mở đầu (bộ mục của G9b) → warm → giao điều khiển. Trận đấu cũ
  (`legacy-game-arena`) và HUD của nó chỉ nạp khi Phòng tập hay một mục cần trận đấu, sau màn che của G9c.
- Tiêu đề tab: "Vesper Studio · <mục>".

### 2.2 Không còn game cũ trên trang

- HUD trận đấu do `legacy-game-arena` tự dựng bằng mã, chỉ khi có `?qa` hay khi Phòng tập bật "HUD trận đấu". Studio
  không cần lớp CSS nào để ẩn nó.
- `#panel`, `#title`, `#victory`, `#target` và 7 dòng preload rời `index.html`. Preload theo bộ mục do `projects/studio-demo/content/items.ts`
  (G9b) quyết định.
- Lớp nổi "Cảnh" chỉ còn việc của sân. Các nút trận đấu sang Phòng tập.

### 2.3 Sân nền chung (*apps/studio/stagekit/*)

Một module sở hữu: phông (cyclorama), sàn, lưới, bộ đèn cố định (A1), môi trường IBL, sương (tắt), màu nền theo token,
các góc máy đặt sẵn (Toàn thân, Chân dung, Phía sau, Xoay), bàn xoay cho vật. Mọi nơi vẽ 3D dùng nó:

| Nơi | Hôm nay | Đích |
|---|---|---|
| Cảnh chính, mọi mục | 3 arena, mặc định theo mục | sân chung; arena khác chỉ trong Phòng tập |
| 12 phòng VFX, mẫu vật liệu | `Scene` và phông riêng mỗi phòng | vẽ trên sân chung (cùng phông, sàn, đèn); phòng chỉ giữ nội dung của nó |
| Thư viện VFX, khung xem VFX | cảnh riêng | sân chung |
| Xưởng VRM (bước 3D) | cảnh riêng | sân chung (cùng module, renderer riêng nếu cần) |
| Vũ khí | khung trên cảnh đang dùng | bàn xoay trên sân chung |
| Phòng tập | sân cũ, HUD | sân chung mặc định; chọn được Sân thủy mặc, Đấu trường cũ |

Một số phòng cần nền tối để hiệu ứng phát sáng đọc được: sân chung có hai chế độ đã duyệt, **Sáng** (xám trung tính) và
**Tối** (gần đen, cùng sàn và lưới), đổi bằng một nút, lưu theo workspace. Không phòng nào tự đặt màu nền.

### 2.4 Bảy workspace

Mỗi workspace khai báo một hợp đồng: ô duyệt, các tab inspector, các tab dock, công cụ trên viewport, sân (sáng hay tối),
mục nào chọn được. Cây mục không còn hiện giống nhau ở mọi nơi.

| # | Workspace | Ô duyệt | Inspector | Dock | Viewport |
|---|---|---|---|---|---|
| 1 | Nhân vật | nhân vật, boss, vũ khí (nhóm), model mở từ máy | Sổ nhân vật, Rig, Vật liệu, Ghi chú | Hiệu năng, LOD | sân chung, bàn xoay |
| 2 | Xưởng Charakuru | trang chủ xưởng: kệ thẻ, nhân vật VRM | các bước của xưởng | nhật ký công việc | khung 3D của xưởng trên sân chung |
| 3 | Hoạt ảnh | chọn nhân vật gọn (một hàng), danh sách clip, cutscene | Soi clip, Tham khảo, Ghi chú | Dòng thời gian, Chuyển động, Số đo, Hiệu năng | sân chung |
| 4 | Kỹ năng VFX | chọn nhân vật, danh sách chiêu | Kỹ năng (lớp, seed, đường tốc độ, preset), Shader, Tham khảo | Dòng thời gian, Hồ sơ, So sánh, Số đo | sân chung (sáng hoặc tối) |
| 5 | Thư viện SFX | khe âm tổng hợp, kho foley, cue HIYUKI, tìm, nhóm | Âm đang chọn: tham số, chiêu dùng nó | Dạng sóng, phổ, độ to; làn SFX | sân chung, chiêu đang nghe |
| 6 | Thư viện VFX | phòng thử, 98 thẻ tham khảo, tìm | Hiệu ứng đang chọn | Thư viện thẻ, Hiệu năng | sân chung (tối) |
| 7 | Phòng tập | đối thủ, phông thử | Kiểm thử (hit-stop, rung, ảnh, gói QA), trận đấu | Hiệu năng | trận đấu, HUD trận tùy chọn |

Alt+1 đến Alt+7. Liên kết sâu và `StudioState` (L7) đổi id workspace có lớp chuyển đổi cho liên kết cũ (`ws=library`
vẫn mở Thư viện VFX).

## 3. Các vòng

Mỗi vòng nêu mục tiêu, việc cần làm, file chính, điều kiện nghiệm thu và rủi ro. Mỗi vòng có một nhánh `codex/studio-<id>` và một worktree. Kiểm thử chung theo lô. Các vòng trong cùng giai đoạn chạy song song khi không chung file.

### Giai đoạn S1: khởi động và gỡ game cũ

#### B1 · Màn tải và màn lỗi của Studio
- **Mục tiêu:** khung Studio hiện ngay; màn tải theo bước; lỗi có màn riêng.
- **Việc làm:** khung tĩnh trong `index.html`; *apps/studio/boot-screen.ts* (bước, tiến độ byte, màn lỗi, "Tải lại",
  "Chép chi tiết"); `boot.ts` báo bước; bắt `unhandledrejection` và lỗi khởi động.
- **File chính:** `index.html`, `apps/studio/boot.ts`, *apps/studio/boot-screen.ts*, CSS của nó, *tests/studio-boot.mjs*.
- **Đạt khi:** ảnh ở 0,5 s đã có thanh trên và thanh bên; không còn chữ VESPER, Synchronizing; một lỗi giả lập (model 404)
  hiện màn lỗi có tên bước và nút Tải lại; byte tải đầu không tăng quá 4 KB gzip.

#### B2 · Khung trước, trận đấu sau
- **Mục tiêu:** Studio không chờ trận đấu cũ; `legacy-game-arena` nạp muộn.
- **Việc làm:** tách khởi động thành sân nền chung + mục mở đầu; `practiceRoom`, HUD, Suhsin, impact kit nạp khi cần
  (dựa trên màn che và `ItemSlot` của G9c, giải phóng của G9d).
- **File chính:** `apps/studio/boot.ts`, `apps/studio/arenas/legacy-game-arena/fight/runtime.ts`, `projects/studio-demo/content/items.ts`,
  `packages/core/warm.ts`, `apps/studio/studio.ts` (một khối).
- **Đạt khi:** `/?item=qing` sẵn sàng mà không tải chunk trận đấu; vào Phòng tập nạp nó sau màn che, 0 chương trình
  shader mới khi ra đòn đầu; `load-budget` ghi số mới cho từng trang.

#### B3 · Gỡ HUD và phần game khỏi trang
- **Mục tiêu:** trang không còn dấu vết game.
- **Việc làm:** HUD dựng bằng mã trong `legacy-game-arena/hud`; `index.html` bỏ `#panel`, `#title`, `#victory`,
  `#target`, preload cũ, tiêu đề cũ; lớp nổi Cảnh tách phần trận đấu sang Phòng tập; sửa các test đang tìm `#hud`.
- **File chính:** `index.html`, `apps/studio/arenas/legacy-game-arena/hud/hud.ts`, `apps/studio/style.css`,
  `apps/studio/studio.css`, `apps/studio/styles/shell.css`, `tests/no-game.mjs`, `tests/studio.mjs`.
- **Đạt khi:** ở mọi workspace trừ Phòng tập, `#studio` và trang không có chữ Combat Test, Reset Fight, Tacet Construct,
  Lv. 90, Qin Heart, Sword Cadence, Victory; `?qa` vẫn qua mọi test của nó.

### Giai đoạn S2: sân nền chung

#### N1 · Module sân chung
- **Mục tiêu:** một sân cho mọi mục của cảnh chính.
- **Việc làm:** *apps/studio/stagekit/* (phông, sàn, lưới, đèn A1, IBL, hai chế độ Sáng và Tối, góc máy, bàn xoay); token
  màu sân trong `styles/tokens.css`; mọi mục mặc định dùng nó; vũ khí trên bàn xoay; Sân thủy mặc và Đấu trường cũ chỉ còn
  ở Phòng tập.
- **File chính:** *apps/studio/stagekit/*, `apps/studio/stage.ts`, `apps/studio/arenas/index.ts`, `apps/studio/camera.ts`.
- **Đạt khi:** mọi mục trong cây mở trên cùng phông (so ảnh nền ở bốn góc khung, lệch ≤ 2 mức); đổi mục 0 chương trình
  shader mới; Xích Kiếm không còn vách đá phía sau.

#### N2 · Phòng VFX trên sân chung
- **Mục tiêu:** 12 phòng và mẫu vật liệu bỏ phông riêng.
- **Việc làm:** `LabHost` cấp sân chung (phông, sàn, đèn) cho phòng; phòng chỉ thêm nội dung; phòng cần nền tối dùng chế
  độ Tối; giữ ảnh so với lab đóng băng (`tests/vfx-rooms-frozen.mjs`) bằng chế độ so riêng cho nội dung.
- **File chính:** `apps/studio/vfx/labhost.ts`, `apps/studio/vfx/rooms/*.ts`, `apps/studio/vfx/adapters/material.ts`,
  `tests/vfx-rooms-frozen.mjs`, `tests/vfx-prism.mjs`.
- **Đạt khi:** không phòng nào gọi `scene.background` hay tự dựng sàn; tour 11 phòng 0 hình học và texture còn sót;
  ảnh nội dung khớp lab đóng băng trong dung sai đã có.

#### N3 · Xưởng VRM, Thư viện VFX, khung xem VFX trên sân chung
- **Việc làm:** `vrm/view.ts`, `vrm/late.ts`, `vfx/library.ts`, `vfx/viewport.ts` dùng `stagekit`; viewer HIYUKI ngoài
  trang được ghi là ngoài phạm vi (công cụ dev).
- **Đạt khi:** ba nơi này cùng phông với cảnh chính (so như N1); xưởng VRM vẫn qua test của nó.
- **Rủi ro:** `apps/studio/vrm/` do phiên VRM sửa hằng ngày: phối hợp, mỗi file một commit, `git diff --quiet` trước khi sửa.

### Giai đoạn S3: bảy workspace

#### W1 · Thanh bên bảy mục và hợp đồng workspace
- **Việc làm:** `WORKSPACES` bảy mục; mỗi workspace khai báo ô duyệt, tab, sân; cây mục lọc theo workspace; Alt+1..7;
  F6 giữ sáu vùng; `StudioState` đổi id có lớp chuyển đổi; bảng lệnh Ctrl+K có bảy mục.
- **File chính:** `apps/studio/ui/shell.ts`, `apps/studio/studio.ts`, `apps/studio/state.ts`, `apps/studio/tree.ts`,
  `tests/lib/studio-ui-shell.mjs`, `tests/lib/studio-ui-state.mjs`.
- **Đạt khi:** mỗi workspace chỉ hiện ô duyệt của nó; liên kết cũ vẫn mở đúng chỗ; shell, state, keys qua.

#### W2 · Nhân vật
- **Việc làm:** sổ nhân vật gom nhân vật, boss, vũ khí (trang bị), model mở từ máy; tab Vật liệu và LOD; không có danh
  sách clip ở đây.
- **Đạt khi:** chọn từng nhân vật, boss, vũ khí: đúng model trên bàn xoay, số tam giác, xương, texture hiện đúng.

#### W3 · Xưởng Charakuru thành workspace
- **Việc làm:** đưa xưởng từ hàng của cây lên thanh bên; trên bản build hiện thông báo chỉ chạy trên máy dev; giữ mọi chức
  năng của phiên VRM.
- **Đạt khi:** test xưởng hiện có qua khi mở từ thanh bên; bản build hiện thông báo, không lỗi trang.

#### W4 · Hoạt ảnh
- **Việc làm:** ô chọn nhân vật một hàng trên danh sách clip; cutscene ở đây; bỏ cây mục đầy đủ khỏi workspace này.
- **Đạt khi:** chọn nhân vật đổi danh sách clip; cutscene phát được; inspect (A3) và state (L7) qua.

#### W5 · Thư viện SFX (mới)
- **Việc làm:** liệt kê khe âm tổng hợp, kho foley, cue HIYUKI; tìm và nhóm; nghe thử (tôn trọng `#mute`; test chạy
  `--mute-audio`); đo dạng sóng, phổ, độ to bằng `OfflineAudioContext`; xem chiêu nào dùng âm này; đặt lên làn SFX của dòng
  thời gian.
- **File chính:** `apps/studio/sfx/*` (mới), `packages/audio/*` (chỉ đọc, thêm danh mục nếu cần), *tests/studio-sfx.mjs*.
- **Đạt khi:** mọi khe có trong danh sách; đo một khe cho cùng số hai lần; chưa ghi file nào; byte tải đầu không đổi
  (workspace nạp muộn).

#### W6 · Kỹ năng VFX và Thư viện VFX chia rõ
- **Việc làm:** Kỹ năng VFX = soạn chiêu của nhân vật (lớp, shader, hồ sơ, dòng thời gian); Thư viện VFX = phòng thử và
  thẻ tham khảo. Danh sách phòng và nút Twin Casts chỉ ở Thư viện VFX.
- **Đạt khi:** không tab hay nút nào hiện ở cả hai; skill, vfx-library, studio-vfx qua.

#### W7 · Phòng tập
- **Việc làm:** nhận các nút trận đấu từ lớp nổi Cảnh (Cho boss đánh, Đặt lại trận đấu, Bảng màu, đối thủ); chọn phông thử;
  công tắc "HUD trận đấu"; tab Kiểm thử của A5 ở đây.
- **Đạt khi:** practice, workshops qa qua; lớp nổi Cảnh không còn nút trận đấu.

### Giai đoạn S4: hoàn tất

#### F1 · Không lỗi ở đâu cả
- **Việc làm:** sửa mọi lỗi trong `docs/research/studio-audit.md` chưa có chủ; `tests/studio-sweep.mjs` chuyển sang chặn.
- **Đạt khi:** quét mọi workspace, tab, mục, lệnh: 0 lỗi trang, 0 lỗi console, 0 HTTP ≥ 400, 0 lệnh treo.

#### F2 · Ngôn ngữ và khả năng tiếp cận

Áp dụng tiêu chí sau trên bảy workspace và sân chung. Thay đổi hướng dẫn skill trong AGENTS cần đúng phạm vi được chủ dự án duyệt.

**Mục tiêu:** Tiếng Việt nhất quán theo một bảng thuật ngữ, không còn vi phạm tiếp cận mức nặng, một đường đi chỉ bằng bàn phím qua các việc chính, và một skill của dự án để mọi phiên dựng cùng một kiểu giao diện.
**Việc làm:**
- Áp bảng thuật ngữ và cách viết hoa: "Vòng Nhật Thực", "Huyết Nhật" ở `apps/studio/fxlist.ts:49, 53, 54` (khớp `clips.ts`); mục Suhsin thứ hai thành "Suhsin khổng lồ" (`studio.ts:111`); giao diện ghi "Qingxiao", ô tìm nhận cả "Xiao"; nút "Mục tiêu" thành "Hình nộm"; `translate="no"` trên mã clip, `lang="en"` trên tên chiêu tiếng Anh dài.
- Sinh thẻ hướng dẫn (`SECTIONS` trong `guide.ts`) và bảng phím của `docs/studio/guide.md` từ keymap để hai nơi không lệch nhau; thêm công tắc "Tắt phím tắt một ký tự" ngay trong thẻ hướng dẫn (lệnh `keys.single`), vì Studio chưa có trang Cài đặt.
- Chạy axe (thẻ `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`) trên 11 trạng thái gồm bảy workspace, một hộp thoại mở, bảng lệnh mở, một lớp nổi mở, đang điều khiển trực tiếp; sửa mọi vi phạm `serious` và `critical`. Thêm kịch bản chỉ dùng bàn phím. Gỡ các bí danh: `[data-tab]`, `[data-lab]`, `.st-body`, `__studio.safe`.
- Viết *.agents/skills/studio-ui/SKILL.md* bằng `skill-creator`. Dàn ý: (1) Studio là gì, ai dùng (một đạo diễn, các agent qua `__studio` và Playwright); (2) luật cứng: giao diện tiếng Việt, kiểm thử im lặng, font hệ thống, xám trung tính một màu nhấn, không ghi DOM theo khung hình, không `setInterval`, `prompt`, `confirm`, mọi thao tác là lệnh, thành phần vào cùng nơi dùng đầu tiên, tài liệu vào cùng mã, giữ kiểu xuống dòng; (3) token; (4) thành phần và khi nào dùng; (5) các vùng và `data-ui`; (6) thuật ngữ; (7) hợp đồng `__studio` và cách bỏ một thành viên (bí danh một vòng, tăng phiên bản); (8) bảng phím và phạm vi; (9) công thức: thêm lệnh, bảng, tab dock, workspace, phòng qua `LabHost`; (10) kiểm thử: helper, lệnh cổng, bốn cỡ màn hình, ngân sách mutation; (11) danh sách soát trước khi commit.
- Kèm `references/tokens.md`, `hooks.md`, `terms.md`, *scripts/check-ui.mjs*; thêm *docs/development/studio-hooks.md*; ghi một dòng vào `docs/overview/current-state.md` mục 3; thêm một dòng trỏ trong `AGENTS.md` nếu bạn đồng ý.
- Skill: `ui-ux-pro-max --domain ux` soát lần cuối. Nếu bật: `accessibility-review`, A11y Enforcer, `ux-copy`, `design-critique`, VectorLab `ux-audit`; phát hiện của chúng ghi vào `docs/operations/verification.md`.
**File chính:** `apps/studio/fxlist.ts`; `apps/studio/guide.ts`; `apps/studio/ui/keymap.ts`; `tests/studio-ui.mjs`; `docs/studio/guide.md`; *docs/development/studio-hooks.md*; *.agents/skills/studio-ui/SKILL.md*; *.agents/skills/studio-ui/scripts/check-ui.mjs*; `AGENTS.md`
**Đạt khi:**
- `node tests/studio-ui.mjs work/<name> a11y` qua: axe trên 11 trạng thái có 0 vi phạm `serious` hoặc `critical` (gồm luật `target-size`) và 0 kết quả "incomplete" về tương phản trong các bảng.
- Kịch bản không có sự kiện chuột chạy hết: chọn Qingxiao, phát `Stringblade_2`, tới một frame, viết và lưu ghi chú, mở Hiệu năng, chạy rồi dừng "Đo tất cả", gõ một giá trị uniform, hoàn tác, mở và đóng hướng dẫn. Số lần bấm phím ghi vào log.
- 0 lần xuất hiện trong chữ của `#studio`, ở mọi bảng: Combat Test, Reset Fight, Fox Incarnate, Bloom on, Victory, Synchronizing, Mute Audio, Master, Audio Mix, Display.
- Lệnh dự kiến *node .agents/skills/studio-ui/scripts/check-ui.mjs* báo 0: hex ngoài `tokens.css`, `setInterval`, `prompt`, `confirm`, `backdrop-filter`, cỡ chữ dưới 12 px, thuật ngữ ngoài bảng.
- `node tools/test/docs.mjs` qua; `grep -rn "data-tab\|data-lab\|st-body\|__studio\.safe" apps/studio packages tests` cho 0 dòng.

#### F3 · Xác nhận di chuyển mã và ảnh chuẩn

**Trạng thái (2026-12-21).** F1 và F2 đã vào main ở lô 22. F3 đã tích hợp cấu trúc mới với lô 22 và qua ảnh chuẩn, cổng và kiểm local. Đang chờ duyệt. Xem [nghiệm thu F3](operations/verification.md).


- Đối chiếu đường import, URL, glob, đường dẫn trong budget, CLI, agent và test. Bảo toàn nội dung asset và hợp đồng trình duyệt. Tách việc đổi đường dẫn khỏi thay đổi hành vi.
- Chạy kiểm TypeScript, tài liệu, deadcode, GLB, build riêng trong work và cổng theo lô. So ảnh chuẩn trên sân chung ở đúng trạng thái. Chỉ thay ảnh chuẩn khi chủ lô đã duyệt. Kiểm lịch sử Git của đường dẫn cũ.
- Giữ các mốc Xiao và đường dẫn cần cho công cụ bên ngoài tới khi đối soát xong.

## 4. Thứ tự và phối hợp

B1 → B2 → B3. N1 mở N2 và N3. W1 mở các workspace còn lại. Đợi G9d trước B2. B3, N2, N3 và W2–W7 cùng qua cổng trước F1, F2, rồi F3 riêng. Khi nhiều worktree cùng sửa, kiểm trạng thái và đối chiếu thay đổi của lô trước khi gộp. Xem [quy trình](development/studio-agents.md).

## 5. Sau khi ổn định cấu trúc

| Mốc | Đầu ra |
|---|---|
| P6 | [Mở Studio trống](planning/studio-demo.md), chỉ kèm studio-demo. Chỉnh sửa và lưu trực tiếp demo gốc trên máy. Kiểm mở lại, khôi phục và cách ly dữ liệu trên SQLite |
| P7 | Tạo dự án trống, thư viện asset theo dự án, thumbnail, dependency, quyền, lịch sử và khôi phục |
| P8 | Worker độc lập cho pipeline được cấp phép, có báo cáo và kiểm duyệt từng bước |
| P9 | Cấp phạm vi ghi cho MCP khi được duyệt, tách tạo việc khỏi phát hành |
| P10 | Giao gói sản xuất có quyền cho Tu Tiên, thử offline, thu hồi và rollback |
| P11 | Chuyển dữ liệu theo nhóm có đối chiếu, bỏ nguồn dư sau khi hết phụ thuộc |

Chưa chuyển dữ liệu sản xuất sang SQLite. Không bật dịch vụ từ xa hoặc đổi cấu hình cluster.
