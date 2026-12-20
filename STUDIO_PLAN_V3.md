# Kế hoạch Studio v3: dọn sạch game cũ, một sân nền chung, bảy workspace

Viết ngày 2026-12-20, sau các vòng của `STUDIO_PLAN_V2.md` đến A5, A4, A3, L7, G9b (lô 9), trong khi G9c và L9 đang chạy.
Kế hoạch này nối tiếp v2, không làm lại: các luật, công cụ cổng, worktree, `__studio` v2, bộ token shadcn và luật im lặng
khi test giữ nguyên (xem `docs/studio-v2-agents.md`, `AGENTS.md`).

## 0. Vì sao có kế hoạch này

### Bạn báo (2026-12-20)

1. Chưa có màn hình tải của Studio, và Studio còn lỗi khi chạy.
2. Mở Studio thì giai đoạn đầu vẫn tải game cũ.
3. Thanh bên trái chia tính năng chưa rõ, một số tính năng còn lỗi. Đề xuất bảy mục: **Nhân vật, Xưởng Charakuru,
   Hoạt ảnh, Kỹ năng VFX, Thư viện SFX, Thư viện VFX, Phòng tập**.
4. Các tính năng dùng nhiều bộ nền khác nhau; cần một bộ nền chung cho toàn bộ tính năng.

### Mã hôm nay nói gì (main `8b7831b`, cộng lô 9 chưa gộp)

- **Màn tải là của game.** `index.html:101` vẫn là `#loading` "V E S P E R / Synchronizing…". `src/boot.ts` dựng cả trận
  đấu (Rin, Qingxiao, sân Torii `world.ts`, hiệu ứng, Suhsin, impact kit, `practiceRoom`) rồi `room.warm()`, xong mới gỡ
  `#loading` và `room.mount()` Studio. Lỗi khởi động chỉ đổi chữ thành "Unable to load arena. Check the console."
- **Trang vẫn là trang game.** `index.html` còn nguyên HUD cũ: `#panel` (Combat Test, Reset Fight, Boss: Tacet
  Construct, Fox Incarnate, Qingxiao Kit, Audio Mix, Display), `#target` "Lv. 80 Tacet Construct", `#player`, `#roster`,
  `#abilities`, `#title` "Tacet Construct / Warden of the silent court", `#victory`, tiêu đề tab "Vesper · Resonance
  Training", và 7 dòng `preload` model của game. Trong lúc tải, các thứ này hiện sau màn tải (ảnh 1 của bạn).
  Đo trên bản build của main, `/?item=hiyuki`, 1912x912, headless: ở 1 s, 1,6 s, 4,9 s và 11 s `#loading`, `#hud` và
  `#panel` đều hiện, `#studio` chưa có; canvas sẵn sàng ở 15,1 s. Suốt 15 s người dùng chỉ thấy chữ VESPER trên HUD game
  mờ.
- **HUD trận đấu lọt vào Studio.** CSS chỉ ẩn HUD khi có lớp `html.studio-backdrop` (`src/studio/studio.css:8-12`).
  Ở Đấu trường cũ, Sân thủy mặc hay khi mục dùng trận đấu, thẻ đội (Rin, Qingxiao), thanh "Lv. 90 … 12,000 / 12,000",
  Qin Heart, Sword Cadence và hàng chiêu (Shift…) hiện ra (ảnh 3 đến 8 của bạn). `#hud` vẫn cần cho `?qa`
  (`tests/no-game.mjs`, `tests/cinema.mjs`, `tests/studio.mjs`) nên không xóa thẳng được.
- **Thanh bên có 5 workspace** (`src/studio/ui/shell.ts:21-29`): Nhân vật, Hoạt ảnh, Kỹ năng VFX, Thư viện VFX, Phòng
  tập. Cây mục (nhân vật, boss, cutscene, vũ khí) nằm trong ô duyệt của **mọi** workspace (`studio.ts`, khối "Browser:
  the tree…"), nên Hoạt ảnh trông gần giống Nhân vật (ảnh 2). Xưởng Charakuru không có chỗ trên thanh: nó mở từ một hàng
  của cây (`CHARAKURU_ROW`, `src/studio/charakuru.ts`) và chỉ chạy trên máy dev (`tools/vite-vrm.ts`). **Không có Thư
  viện SFX**: âm thanh là các khe tổng hợp (`src/audio/combatAudioSlots.ts`, `sfxSynth.ts`), kho foley
  (`src/audio/foley-bank.wav`, `foley-index.json`) và cue của HIYUKI (`src/studio/hiyuki-katana/sfx-cues.ts`).
- **Ít nhất bốn hệ cảnh, mỗi hệ một phông.**
  - Cảnh chính (`src/render.ts`) với ba arena: Lưới trung tính, Sân thủy mặc, Đấu trường cũ (`src/studio/arenas/`).
  - 12 phòng VFX, mỗi phòng một `Scene` và canvas riêng (`src/studio/vfx/rooms/*.ts`: arts, bloom, brush, cast, eclipse,
    huyet-hoa, koi, moon, prism, tempest, trinity, wyrm; thêm `adapters/material.ts`).
  - Thư viện VFX và khung xem VFX (`src/studio/vfx/library.ts`, `viewport.ts`).
  - Xưởng VRM (`src/studio/vrm/view.ts`, `late.ts`); thêm các viewer HIYUKI ngoài trang (`tools/hiyuki-*/viewer.mjs`).
  - Vũ khí được đóng khung trên cảnh đang dùng, nên Xích Kiếm đứng trước vách đá của sân cũ (ảnh 4).
- **Lớp nổi "Cảnh" trộn hai việc**: chọn sân, Bloom, Độ nét, Giảm chớp (việc của sân) cạnh "Cho boss đánh", "Đặt lại
  trận đấu", "Bảng màu", Tacet Construct / Suhsin (việc của Phòng tập).
- **Lỗi đang biết**:
  - Lỗi trang chập chờn "Cannot read properties of undefined (reading 'duration')" trên `?item=rin`: cổng lô 9 bắt được
    trong `tests/vfx-prism.mjs`, G9b cũng thấy một lần. Đang dò bằng bản build có sourcemap.
  - Quét bản build của main (`work/v3-sweep.mjs`, 2026-12-20): mở 28 đích giao diện (workspace, tab, bảng) và chọn 14
    mục (rin, qing, hiyuki, xueli, suhsin, colossus, tacet, 4 cutscene, 3 vũ khí): **0 lỗi trang, 0 lỗi console, 0 HTTP
    ≥ 400, 0 lệnh treo**. Vậy lỗi bạn thấy nằm ở chỗ bản quét chưa chạm: máy dev (`npm run dev`, xưởng Charakuru qua
    `tools/vite-vrm.ts`), giai đoạn khởi động (game cũ hiện ra), thao tác trong từng tab (nút, kéo, phát), hoặc lỗi hình
    (sai nền, HUD lọt vào). S0 mở rộng bản quét sang các chỗ này; **bạn gửi thêm ảnh hay mô tả lỗi cụ thể thì S0 đưa
    vào trước**.

## 1. Đã duyệt

**Bạn duyệt cả sáu đề xuất dưới đây ngày 2026-12-20 ("Duyệt hết").**

1. **Sân nền chung trông thế nào?** Đề xuất: phông cong liền (cyclorama) xám trung tính, sàn đĩa tối có lưới mờ, bộ đèn cố
   định của A1, không sương, không bầu trời. Sân thủy mặc và Đấu trường cũ thành "phông thử" chỉ chọn được trong Phòng tập.
2. **Thư viện SFX làm đến đâu?** Đề xuất bước đầu: duyệt, tìm, nghe thử, đo (dạng sóng, phổ, độ to), xem chiêu nào dùng,
   đặt lên làn SFX của dòng thời gian. Sửa tham số âm tổng hợp và lưu lại là bước sau, cần bạn duyệt riêng. Âm thanh vẫn
   chỉ tổng hợp trong mã (luật hiện có); test vẫn im lặng.
3. **Xưởng Charakuru trên bản build** (không có máy dev): đề xuất hiện workspace với thông báo "Chỉ chạy trên máy dev"
   và lệnh mở bằng `npm run dev`, thay vì ẩn đi.
4. **Studio mở ở workspace nào?** Hôm nay là Hoạt ảnh. Đề xuất giữ Hoạt ảnh; `/?practice` vẫn mở thẳng Phòng tập.
5. **Vũ khí, boss, cutscene nằm đâu?** Đề xuất: nhân vật và boss ở Nhân vật; vũ khí là trang bị trong sổ nhân vật (và
   một nhóm riêng trong Nhân vật); cutscene ở Hoạt ảnh.
6. **Thứ tự với v2.** Đề xuất: G9c và L9 chạy xong, lô 9 gộp; G9d giữ nguyên (giải phóng bộ nhớ, cần cho việc tải muộn
   ở đây); L8 (rà ngôn ngữ, tiếp cận, skill `studio-ui`) dời xuống cuối v3 để rà một lần trên bố cục mới; G10 (dời file,
   ảnh vàng) chạy riêng sau cùng, sau khi có sân chung.

## 2. Thiết kế đích

### 2.1 Khởi động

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
- `#panel`, `#title`, `#victory`, `#target` và 7 dòng preload rời `index.html`. Preload theo bộ mục do `src/core/items.ts`
  (G9b) quyết định.
- Lớp nổi "Cảnh" chỉ còn việc của sân. Các nút trận đấu sang Phòng tập.

### 2.3 Sân nền chung (`src/studio/stagekit/`)

Một module sở hữu: phông (cyclorama), sàn, lưới, bộ đèn cố định (A1), môi trường IBL, sương (tắt), màu nền theo token,
các góc máy đặt sẵn (Toàn thân, Chân dung, Phía sau, Xoay), bàn xoay cho vật. Mọi nơi vẽ 3D dùng nó:

| Nơi | Hôm nay | Sau v3 |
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

Định dạng như v2: Mục tiêu, Việc làm, File chính, Đạt khi, Rủi ro. Mỗi vòng một nhánh `studio-v3-<id>`, một worktree, cổng
theo lô. Các vòng trong cùng giai đoạn chạy song song khi không chung file.

### Giai đoạn S0: kiểm kê

#### S0 · Kiểm kê lỗi và ảnh mốc
- **Mục tiêu:** biết chính xác cái gì hỏng trước khi sửa.
- **Việc làm:**
  - Biến `work/v3-sweep.mjs` thành `tests/studio-sweep.mjs`: mở từng workspace, tab, mục, lệnh không cần tham số; ghi lỗi
    trang, lỗi console, HTTP ≥ 400, lệnh treo quá 15 s.
  - Ghi dòng thời gian khởi động (ảnh ở 0,5 s, 1,5 s, 3 s, khi sẵn sàng).
  - Chụp mỗi workspace một ảnh mốc ở 1366x768 và 1920x1080.
  - Ghi danh sách lỗi vào `docs/studio-v3-audit.md`, mỗi lỗi một chủ vòng.
- **File chính:** `tests/studio-sweep.mjs`, `docs/studio-v3-audit.md`, `tools/test/suite.sh`.
- **Đạt khi:** danh sách đầy đủ; test vào cổng ở chế độ ghi (chưa chặn) cho tới F1.

### Giai đoạn S0b: gỡ Rin

#### R0 · Xóa Rin, vũ khí của Rin và mọi thứ liên quan
- **Mục tiêu:** bạn yêu cầu ngày 2026-12-20: xóa nhân vật Rin, vũ khí Xích Kiếm (Huyết Nhật Thực, `w:eclipse`) và toàn bộ những gì liên quan khỏi dự án.
- **Đã chốt với bạn:**
  - Bốn cutscene do Rin diễn (Mở màn, Giai đoạn 2, Đụng độ, Chiến thắng) bị xóa cùng `public/assets/cinematics.glb`, `src/cutscene.ts`, `src/cinematics.ts` và nhóm Cutscene trong cây. Việc xóa file dưới `public/` đã được duyệt qua câu trả lời này.
  - Phòng Nhật thực (`eclipse`) và Huyết Hoa (`huyet-hoa`) ở lại Thư viện VFX làm tham khảo chung, bỏ chữ Rin và mọi chỗ nối với nhân vật Rin.
- **Việc làm:**
  - Gắn tag `rin-before-removal` trên main trước khi xóa.
  - Qingxiao là đấu sĩ duy nhất. Lấy nhánh mã "không có Rin" có sẵn (`absentRin04`, trang `?item=qing`) làm đường duy nhất, rồi bỏ `withRin`, `XIAO_ONLY`, `bringRin` (G9c), `adoptRin`, đội hai người và nút đổi nhân vật.
  - Xóa `src/rin04/`, `fight/rin.ts`, các khe âm và hiệu ứng chỉ Rin dùng, mục `rin` và `w:eclipse` trong cây, preload và ngân sách byte của trang `?item=rin`.
  - Xóa `tools/rin-vfx/`, `tools/eclipse-three/` (nếu chỉ phục vụ Rin), `tools/blender/rin_rig.py`, `tests/rin04-*.mjs`; sửa mọi test, tài liệu, `SESSION-STATE.md` (qua phiên chính) và skill đang nhắc Rin.
  - File của Rin nằm ngoài git (như `src/rin04/Rin04.glb`) được dời sang `D:\claude-archive\rin-removed\`, không xóa hẳn.
- **Đạt khi:** `git grep -wi "rin\|rin04"` trong `src`, `tests`, `tools` không còn dòng nào (trừ lịch sử và tag); mọi trang còn lại tải và chạy; cổng đầy đủ xanh; byte tải đầu của `/` giảm, số mới được ghi lại.
- **Rủi ro:** đụng rất nhiều file dùng chung (actors, team, runtime, studio-host, studio.ts, render, items). Chạy sau khi lô 10 (L9) và G9c vào main, trước B1–B3 và W1; N1 và S0 gộp trước hoặc gộp main sau R0.

### Giai đoạn S1: khởi động và gỡ game cũ

#### B1 · Màn tải và màn lỗi của Studio
- **Mục tiêu:** khung Studio hiện ngay; màn tải theo bước; lỗi có màn riêng.
- **Việc làm:** khung tĩnh trong `index.html`; `src/studio/boot-screen.ts` (bước, tiến độ byte, màn lỗi, "Tải lại",
  "Chép chi tiết"); `boot.ts` báo bước; bắt `unhandledrejection` và lỗi khởi động.
- **File chính:** `index.html`, `src/boot.ts`, `src/studio/boot-screen.ts`, CSS của nó, `tests/studio-boot.mjs`.
- **Đạt khi:** ảnh ở 0,5 s đã có thanh trên và thanh bên; không còn chữ VESPER, Synchronizing; một lỗi giả lập (model 404)
  hiện màn lỗi có tên bước và nút Tải lại; byte tải đầu không tăng quá 4 KB gzip.

#### B2 · Khung trước, trận đấu sau
- **Mục tiêu:** Studio không chờ trận đấu cũ; `legacy-game-arena` nạp muộn.
- **Việc làm:** tách khởi động thành sân nền chung + mục mở đầu; `practiceRoom`, HUD, Suhsin, impact kit nạp khi cần
  (dựa trên màn che và `ItemSlot` của G9c, giải phóng của G9d).
- **File chính:** `src/boot.ts`, `src/studio/arenas/legacy-game-arena/fight/runtime.ts`, `src/core/items.ts`,
  `src/core/warm.ts`, `src/studio/studio.ts` (một khối).
- **Đạt khi:** `/?item=qing` sẵn sàng mà không tải chunk trận đấu; vào Phòng tập nạp nó sau màn che, 0 chương trình
  shader mới khi ra đòn đầu; `load-budget` ghi số mới cho từng trang.

#### B3 · Gỡ HUD và phần game khỏi trang
- **Mục tiêu:** trang không còn dấu vết game.
- **Việc làm:** HUD dựng bằng mã trong `legacy-game-arena/hud`; `index.html` bỏ `#panel`, `#title`, `#victory`,
  `#target`, preload cũ, tiêu đề cũ; lớp nổi Cảnh tách phần trận đấu sang Phòng tập; sửa các test đang tìm `#hud`.
- **File chính:** `index.html`, `src/studio/arenas/legacy-game-arena/hud/hud.ts`, `src/style.css`,
  `src/studio/studio.css`, `src/studio/styles/shell.css`, `tests/no-game.mjs`, `tests/cinema.mjs`, `tests/studio.mjs`.
- **Đạt khi:** ở mọi workspace trừ Phòng tập, `#studio` và trang không có chữ Combat Test, Reset Fight, Tacet Construct,
  Lv. 90, Qin Heart, Sword Cadence, Victory; `?qa` vẫn qua mọi test của nó.

### Giai đoạn S2: sân nền chung

#### N1 · Module sân chung
- **Mục tiêu:** một sân cho mọi mục của cảnh chính.
- **Việc làm:** `src/studio/stagekit/` (phông, sàn, lưới, đèn A1, IBL, hai chế độ Sáng và Tối, góc máy, bàn xoay); token
  màu sân trong `styles/tokens.css`; mọi mục mặc định dùng nó; vũ khí trên bàn xoay; Sân thủy mặc và Đấu trường cũ chỉ còn
  ở Phòng tập.
- **File chính:** `src/studio/stagekit/*`, `src/studio/stage.ts`, `src/studio/arenas/index.ts`, `src/studio/camera.ts`.
- **Đạt khi:** mọi mục trong cây mở trên cùng phông (so ảnh nền ở bốn góc khung, lệch ≤ 2 mức); đổi mục 0 chương trình
  shader mới; Xích Kiếm không còn vách đá phía sau.

#### N2 · Phòng VFX trên sân chung
- **Mục tiêu:** 12 phòng và mẫu vật liệu bỏ phông riêng.
- **Việc làm:** `LabHost` cấp sân chung (phông, sàn, đèn) cho phòng; phòng chỉ thêm nội dung; phòng cần nền tối dùng chế
  độ Tối; giữ ảnh so với lab đóng băng (`tests/vfx-rooms-frozen.mjs`) bằng chế độ so riêng cho nội dung.
- **File chính:** `src/studio/vfx/labhost.ts`, `src/studio/vfx/rooms/*.ts`, `src/studio/vfx/adapters/material.ts`,
  `tests/vfx-rooms-frozen.mjs`, `tests/vfx-prism.mjs`.
- **Đạt khi:** không phòng nào gọi `scene.background` hay tự dựng sàn; tour 11 phòng 0 hình học và texture còn sót;
  ảnh nội dung khớp lab đóng băng trong dung sai đã có.

#### N3 · Xưởng VRM, Thư viện VFX, khung xem VFX trên sân chung
- **Việc làm:** `vrm/view.ts`, `vrm/late.ts`, `vfx/library.ts`, `vfx/viewport.ts` dùng `stagekit`; viewer HIYUKI ngoài
  trang được ghi là ngoài phạm vi (công cụ dev).
- **Đạt khi:** ba nơi này cùng phông với cảnh chính (so như N1); xưởng VRM vẫn qua test của nó.
- **Rủi ro:** `src/studio/vrm/` do phiên VRM sửa hằng ngày: phối hợp, mỗi file một commit, `git diff --quiet` trước khi sửa.

### Giai đoạn S3: bảy workspace

#### W1 · Thanh bên bảy mục và hợp đồng workspace
- **Việc làm:** `WORKSPACES` bảy mục; mỗi workspace khai báo ô duyệt, tab, sân; cây mục lọc theo workspace; Alt+1..7;
  F6 giữ sáu vùng; `StudioState` đổi id có lớp chuyển đổi; bảng lệnh Ctrl+K có bảy mục.
- **File chính:** `src/studio/ui/shell.ts`, `src/studio/studio.ts`, `src/studio/state.ts`, `src/studio/tree.ts`,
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
- **File chính:** `src/studio/sfx/*` (mới), `src/audio/*` (chỉ đọc, thêm danh mục nếu cần), `tests/studio-sfx.mjs`.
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
- **Việc làm:** sửa mọi lỗi trong `docs/studio-v3-audit.md` chưa có chủ; `tests/studio-sweep.mjs` chuyển sang chặn.
- **Đạt khi:** quét mọi workspace, tab, mục, lệnh: 0 lỗi trang, 0 lỗi console, 0 HTTP ≥ 400, 0 lệnh treo.

#### F2 · Rà ngôn ngữ, tiếp cận và skill `studio-ui` (vòng L8 của v2, dời xuống đây)
- Như L8 của v2, trên bố cục bảy workspace và sân chung. Dòng trỏ trong `AGENTS.md` cần bạn duyệt.

#### F3 · Dời file và ảnh vàng (vòng G10 của v2, dời xuống đây)
- Như G10 của v2, chạy riêng, sau cùng; ảnh vàng chụp trên sân chung.

## 4. Thứ tự và song song

```
v2 đang chạy: G9c, L9  →  lô 9 gộp (xong)  →  lô 10 (L9)  →  G9c  →  R0 (gỡ Rin)  →  G9d
S0 ─┬─ B1 ─ B2 ─ B3
    ├─ N1 ─┬─ N2
    │      └─ N3
    └─ W1 ─┬─ W2, W4, W6, W7 (song song, khác file)
           ├─ W3 (phối hợp phiên VRM)
           └─ W5
B3 + N2 + N3 + W2..W7  →  F1  →  F2  →  F3 (riêng)
```

- Song song tối đa 4–5 agent như v2; cổng theo lô; gộp khi cổng xanh (luật hiện có).
- B2 cần G9c và G9d. N1 và W1 cùng chạm `studio.ts`: mỗi vòng một khối riêng.
- Ước lượng thô: 16 vòng; với khóa test chung như hôm nay, khoảng 2–3 ngày làm liên tục.

## 5. Rủi ro chung

- **Nhiều phiên cùng sửa Studio** (HIYUKI, Tuyết Ly, xưởng VRM): mỗi vòng một worktree, gộp trong worktree, không giải
  xung đột ở checkout chính; báo phiên kia trước khi đụng thư mục của họ.
- **Ảnh so và mốc đổi có chủ ý** khi đổi sân: N1, N2 tăng `rev` của mốc; bạn lưu lại mốc sau N2 và sau L9.
- **Byte tải đầu**: khung tĩnh, màn tải và hợp đồng workspace phải nằm trong ngân sách; Thư viện SFX và xưởng nạp muộn.
- **GPU máy này không vẽ hai lần giống hệt**: mọi phép so ảnh có dung sai, không so hash.
