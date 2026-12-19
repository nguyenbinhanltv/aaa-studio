# Kế hoạch Studio bản 2: bỏ game, giữ trận đấu làm phòng tập (19-12-2026)

Kế hoạch này thay phần "việc tiếp theo" của `STUDIO_PLAN.md`. Nó gộp hai yêu cầu của bạn trong ngày 19-12: biến dự án thành studio và bỏ game, rồi phần bổ sung về phạm vi (sân thử, quản lý nhân vật và rig, xem hoạt ảnh, xưởng VFX kỹ năng, tiện ích kiểm thử). Chưa có dòng mã nào được sửa. Mục 1–4, 6, 8 và 9–11 đối chiếu với mã ở commit `89b1010` (phiên trước, 19-12 sáng); mục 5 và 7 viết sau, đối chiếu với `ec95231`.

**Đã đổi từ khi bắt đầu viết.** Các việc sau của `STUDIO_PLAN.md` đã làm và commit trong ngày 19-12, kế hoạch dựa lên chúng thay vì làm lại: ngăn Tham khảo chạy video gốc theo frame (`src/studio/refvideo.ts`), Lab · Số đo (`src/studio/measure.ts`), các chiêu và hai kiếm của Qingxiao trong Studio, tải theo mục cho riêng Qingxiao (D1, `ca11ebc`; G9b và G9c thay việc tải lại trang của nó bằng nạp ngay trong trang), gom trạng thái Studio trong `src/main.ts` vào `studioCtl` (D3, `dd8ef3a`; G7 chỉ còn dời khối này), tích hợp Charakuru và chặn yêu cầu từ site khác (G6 giữ nguyên). Bản đề xuất "ba thẻ, gói nhân vật `src/chars/`" commit lúc `3910870` trong file này được thay bằng bản này.

## 1. Tóm tắt

**Đích đến.** Dự án là một Studio 3D gọn nhẹ cho nhân vật, hoạt ảnh, VFX kỹ năng và kiểm thử. Mở địa chỉ gốc là vào Studio. Không còn màn tiêu đề, cốt truyện, thắng thua, nhạc nền hay HUD của game. Không có hàng đợi sinh model bằng AI, không đăng nhập đám mây, không công cụ điêu khắc.

**Game đi đâu.** Phần trận đấu không xóa được, vì Studio phát mọi chiêu qua chính nó. Nó trở thành "Phòng tập": bạn chọn nhân vật, chiêu, đối thủ và sân, rồi bấm "Điều khiển trực tiếp" để tự đánh. Cảnh Torii của game thành một trong ba sân thử, cạnh "Lưới trung tính" và "Sân thủy mặc".

**Năm khu làm việc** trên thanh bên trái:

| Khu | Dùng để |
|---|---|
| Nhân vật | Danh sách model, xương, điểm gắn, trọng số, blendshape, hướng nhìn, chế độ hiển thị |
| Hoạt ảnh | Danh sách clip, tua từng khung, tốc độ, dấu chân trượt, đường di chuyển gốc |
| Kỹ năng VFX | Chiêu và hiệu ứng của dự án, lớp hiệu ứng, seed, đường tốc độ, preset, hồ sơ hiệu ứng |
| Thư viện VFX | Toàn bộ xưởng VFX trong skill: 10 phòng thử, 98 hiệu ứng tham khảo, 66 mẫu vật liệu |
| Phòng tập | Chạy nhân vật, chiêu và đối thủ trên một sân; bật tắt hit-stop và rung camera |

**Giao diện.** Bố cục nổi trên khung hình hiện nay được thay bằng bố cục chia vùng cố định: thanh khu làm việc, danh mục, khung hình, bảng thuộc tính, và một dải rộng phía dưới cho timeline và các bảng số. Một bộ màu tối trung tính để xem màu VFX cho đúng, dùng được hoàn toàn bằng bàn phím, chữ tiếng Việt thống nhất.

**Quy mô.** 40 vòng lặp trong 8 giai đoạn. Mỗi vòng là một nhóm commit nhỏ, biên dịch được, qua đủ bộ kiểm tra trước khi sang vòng sau. Ba giai đoạn đầu (chuẩn bị, gỡ game, phòng tập và sân thử) đã cho bạn một Studio không còn game.

**Bảy việc cần bạn quyết** nằm ở mục 9. Bốn việc trong đó xóa thứ bạn từng duyệt, nên tôi không tự quyết.

## 2. Yêu cầu của bạn nằm ở đâu trong kế hoạch

| Yêu cầu | Mục | Vòng |
|---|---|---|
| Bỏ game: tiến trình, HUD, nhiệm vụ, thắng thua | 5 | G1 đến G4, G6 |
| Game thành sân thử và phòng tập, mã cũ về `src/studio/arenas/legacy-game-arena/` | 5, 7 | G5, A1, G10 |
| Ba sân: Lưới trung tính, Sân thủy mặc, Đấu trường cũ | 7 | A1 |
| Quản lý nhân vật và rig, ghi chú tham chiếu Spine 4.1 | 7 | A2 |
| Xem hoạt ảnh: dấu xương, dấu khóa chân, gắn nhanh clip | 7 | A3 |
| Xưởng VFX kỹ năng: `BladeStyleConfig`, `uProgress`, rig kiếm, seed, đường tốc độ, preset JSON | 7, 8 | V1, A4 |
| Chạy thử trên sân, bảng hiệu năng, chụp khung hình, xuất nhập preset | 7 | A5 |
| `dispose()` khi đổi mục | 5 | G9d |
| Phím `Space`, `R`, `1` đến `3`, phím tua | 6 | L1 |
| Mang toàn bộ xưởng VFX trong skill vào Studio | 8 | V0 đến V9 |
| Nâng cấp UI/UX | 6 | L0 đến L9 |
| Cài thêm skill UI/UX và frontend | 10 | P0, L0 |
| Giá trị theo khung hình không đi qua vòng vẽ lại giao diện | 3, 6 | L3, A5 |
| Làm từng lát nhỏ biên dịch được; báo file đổi, nợ còn lại, lệnh kiểm tra | 4 | mọi vòng |

**Ba chỗ tên trong yêu cầu khác với mã, và cách kế hoạch hiểu:**

- `Sword_Rig_v2`: trong `src` không có tên này. Rig kiếm là `src/sword-rig.ts`, nó dựng `BladeStyleConfig` từ `src/blade-style.ts`. Kế hoạch coi đây là một.
- React: dự án không dùng React hay framework nào, và kế hoạch không thêm. Quy tắc của bạn được giữ dưới dạng tổng quát ở mục 3.
- WebGPU và Spine 4.1: renderer hiện là WebGL2, repo không có asset Spine. Kế hoạch không chuyển renderer. Vòng X1 viết một báo cáo khả thi về WebGPU, vòng A2 viết trang ghi chú tham chiếu Spine.

## 3. Những điều kế hoạch đã chốt

Đây là các lựa chọn kỹ thuật đảo lại được, nên tôi quyết luôn thay vì hỏi bạn.

- **Một trang, không tách route.** `/` mở Studio, `/studio` vẫn dùng được. `?practice` mở thẳng Phòng tập. `?qa`, `?teamQA`, `?rate`, `?item=` giữ nguyên. `?story=0` vẫn được nhận và bỏ qua, để script quay của skill VFX và các test bộ chiêu không phải sửa.
- **Phòng tập là một khu làm việc**, cùng thanh bên và thanh trên như các khu khác. Khi bấm "Điều khiển trực tiếp", bàn phím và chuột chuyển cho trận đấu; `Esc` hoặc nút "Thoát điều khiển" trả lại đúng mục, clip, thời điểm, tốc độ và camera lúc trước.
- **Phím.** Ngoài lúc điều khiển trực tiếp: `Space` phát hoặc dừng, `R` phát lại, `1` `2` `3` đổi sân, `←` `→` từng khung, `[` `]` tua, `N` ghi chú, `P` chụp, `Ctrl+K` bảng lệnh, `M` tắt tiếng. Phím chiêu (`E` `Q` `F` `R` `Shift`, `WASD`) chỉ có tác dụng khi đang điều khiển trực tiếp. Nhân vật chọn trong danh mục, không còn phím số.
- **Không thêm framework.** Giao diện dùng một hàm dựng DOM, một kho trạng thái nhỏ và một bảng lệnh. Mọi nút, phím và lệnh gọi từ `window.__studio` đi qua cùng một bảng lệnh.
- **Giá trị theo khung hình không qua vòng vẽ lại giao diện.** `uProgress`, thời gian timeline và số hiệu năng được ghi thẳng vào uniform hoặc vào một nút chữ, nhiều nhất một lần mỗi khung hình. Bài kiểm tra đếm số lần DOM thay đổi khi một chiêu đang phát. Nếu sau này dùng React hay framework khác, quy tắc này vẫn áp dụng.
- **Renderer giữ WebGL2**, three giữ bản 0.180.
- **Số đèn không đổi sau khi khởi động.** Mọi đèn Studio cần đều có từ đầu và chỉ được làm mờ đi. Nhờ vậy đổi sân hay đổi mục không biên dịch lại shader.
- **Hiệu ứng bên thứ ba là tài liệu tham khảo.** 98 hiệu ứng và 66 mẫu vật liệu mang nhãn "Tham khảo, không phải hiệu ứng của Vesper". Chúng không gắn được vào bộ chiêu của nhân vật và không mở được hồ sơ. File giữ nguyên từng byte, kèm mã băm và ghi chú giấy phép MIT.
- **Duyệt bước VFX vẫn qua trò chuyện.** Tab "Hồ sơ" chỉ hiện trạng thái, không có nút duyệt.
- **Thư mục nhân vật không dời.** `src/rin04` ở yên, vì model 34 MB của nó được loại khỏi git theo đúng đường dẫn đó. File của Xiao không dời khi phiên Xiao còn làm việc.
- **Rin là nhân vật của Studio như Xiao.** Hai dòng cũ trong `SESSION-STATE.md` ("game ở `/` chỉ có Xiao" và "liên kết cũ vẫn mở game") hết hiệu lực khi game bị bỏ. Vòng P0 ghi lại điều này.

## 4. Lộ trình và cách làm

### Tám giai đoạn

| Giai đoạn | Vòng, theo thứ tự | Sau giai đoạn này bạn có gì |
|---|---|---|
| 0. Chuẩn bị | P0, V0, L0 | Điểm khôi phục, thư viện VFX được mở lại trên giấy tờ, ba hướng giao diện để bạn chọn |
| 1. Gỡ game | G1, G2, G3, G4 | Không còn liên kết cũ, nhạc nền, cốt truyện, pha hai của Suhsin |
| 2. Phòng tập và sân thử | G5, L1, A1, G6 | Địa chỉ gốc là Studio; có Phòng tập, ba sân, bộ phím mới |
| 3. Vỏ Studio mới | L2, L3, L4, L5, L6, L7 | Bố cục chia vùng, năm khu làm việc, hoàn tác, liên kết mở đúng trạng thái |
| 4. Bốn xưởng | V1, A2, A3, A4, A5 | Quản lý nhân vật, xem hoạt ảnh, xưởng VFX kỹ năng, tiện ích kiểm thử |
| 5. Thư viện VFX | V2 đến V9 | 10 phòng thử, 98 hiệu ứng tham khảo, hồ sơ hiệu ứng, bỏ trang 35 MB |
| 6. Tách mã cũ, tải theo mục | G7, G8, G9a đến G9d, L9, G10 | `src/main.ts` được tách hết, chỉ tải mục đang xem, giải phóng bộ nhớ khi đổi mục |
| 7. Hoàn thiện | L8, X1 | Rà chữ, trợ năng, skill giao diện của dự án, báo cáo WebGPU |

Giai đoạn 6 đứng sau các giai đoạn có tính năng vì nó rủi ro nhất và cần lúc các phiên khác tạm nghỉ (mục 9, câu 6). Các vòng trước nó chỉ thêm module mới và nối vào `src/main.ts` ở vài dòng.

### Quy tắc cho mọi vòng

- **Lát nhỏ biên dịch được.** Một vòng là vài commit, mỗi commit qua `npx tsc --noEmit`, `node tools/test/deadcode.mjs`, `node tools/test/docs.mjs` và bài kiểm tra riêng của vòng.
- **Cổng đầy đủ một lần mỗi vòng:** `LOCK_NAME=studio-loops bash tools/test/locked.sh bash tools/test/suite.sh <tên>`. Chỉ một cổng chạy tại một thời điểm. Bản build nằm trong `work/<tên>`; không build `dist/`, không ghi vào `public/` khi chưa được duyệt.
- **Cổng cứng và số chỉ ghi lại.** Cổng cứng: số shader biên dịch giữa chiêu (bằng 0), số lệnh vẽ, số byte tải, danh sách file tải, số lần DOM thay đổi, lỗi trợ năng. Thời gian khung hình chỉ được ghi và so với bản build trước (chạy xen kẽ hai bản, hai lượt), vì máy bận làm con số này nhảy.
- **Ảnh mốc cho vòng "không đổi hành vi".** Trước G7, G8 và G10, xuất khung hình bước cố định của các chiêu ra `work/<tên>/golden` và so bản build mới với bản trước.
- **Im lặng khi test.** Mọi `chromium.launch` có `--mute-audio`; cổng có một bước grep kiểm điều này. Đóng mọi tab và server sau mỗi vòng.
- **Làm chung cây mã.** Trước khi sửa file mà phiên khác hay đụng (`src/main.ts`, file của Xiao, `.agents/skills/`), kiểm `git diff --quiet -- <file>`. Chỉ sửa từng đoạn, giữ kiểu xuống dòng của file, commit đúng file của mình.
- **Nhật ký.** Mỗi vòng ghi vào `STUDIO_LOOP_LOG.md` ba phần bạn yêu cầu: file đã đổi, nợ mã cũ còn lại, và các lệnh kiểm tra đã chạy kèm kết quả.

### File dùng chung, mỗi file một chủ

| File hoặc hành vi | Vòng chịu trách nhiệm |
|---|---|
| `index.html` | G6 xóa phần của game; L2 lo ngôn ngữ, màn tải và khung vỏ |
| Danh sách test trong `tools/test/suite.sh` | Mỗi vòng thêm đúng một dòng của mình |
| `tests/studio.mjs`, `tests/studio-lab.mjs` | L0 thêm hàm trợ giúp chung; sau đó mỗi vòng chỉ sửa phần kiểm của mình |
| Xử lý phím của Studio | L1 |
| Cờ chế độ điều khiển trực tiếp | G5 |
| `fps` của clip trong `src/studio/timeline.ts` | V1 thêm trường; L5 gán giá trị và đổi cách hiện |
| Kích thước khung vẽ của renderer | L9 |
| Nút tắt tiếng `#mute` | Nằm trên thanh trên, gắn lúc khởi động (G6), luôn nhìn thấy |
| `src/studio/studio.css` | Các vòng L xóa dần; CSS của sân và phòng tập nằm ở file riêng của G5 |

## 5. Gỡ game và tách mã cũ

### Thiết kế
- **Đích.** Không còn game: không tiêu đề, cốt truyện, thắng thua, nhạc nền, HUD game. Phần trận đấu ở lại làm runtime cho mọi chiêu của Studio và cho Phòng tập. `src/main.ts` (hôm nay 2 145 dòng, CRLF) được tách hết rồi xóa; điểm vào mới là `src/boot.ts`. Mã mới của trận tạo thẳng trong `src/studio/arenas/legacy-game-arena/` từ G5; file cũ chỉ dời ở G10.
- **Mỗi commit** qua `npx tsc --noEmit`, `node tools/test/deadcode.mjs`, `node tools/test/docs.mjs` và bài của vòng; cổng đầy đủ một lần cuối vòng. Hôm nay cổng có 15 lệnh (`tools/test/suite.sh`). Cổng mới của miền này: `practice` 14211, `cinema` 14212, `no-game` 14213, `load-budget` 14215; `tools/studio/golden.mjs` (14214) so hai bản build nên chạy ngoài cổng.

| Thư mục | Chứa | Vòng |
|---|---|---|
| `src/boot.ts` | vẽ vỏ, dựng sân khấu lõi, runtime trận, gắn Studio, nạp mục | G8 |
| `src/core/` | mới: `audio-ui.ts` (`#mute`, trộn âm, giảm chớp), `dom.ts` (`$`), `camera-rig.ts`, `warm.ts`, `items.ts`; dời ở G10: `render`, `theme`, `motion`, `surfaces`, `secondary`, `portrait`, `sound`, `audio/`, `fx/` (`havoc`, `impact`, `fx`, `curl`) | G6 đến G10 |
| `src/studio/arenas/mode.ts` | cờ "Điều khiển trực tiếp" | G5 |
| `…/legacy-game-arena/scene/` | `world`, `sanctuary`, `grove`, `sky`, `votives`, `mapMaterials`, `cutscene`, `cinematics`, `boss.ts` (chỉ còn phần dựng cảnh) | G10 |
| `…/legacy-game-arena/fight/` | mới: `practice.ts`, `studio-ctl.ts`, `flags.ts`, `studio-host.ts`, `fight.ts`, `input.ts`, `rin.ts`, `runtime.ts`; dời: `fightstate`, `combat`, `skills`, `parry`, `freelook`, `foxboss` | G5 đến G10 |
| `…/legacy-game-arena/hud/`, `qa.ts` | `hud.ts` (máu, rung, hồi chiêu, dấu khóa; bộ UI Studio); `__qa`, `__qingQA` với danh sách khóa đóng băng | G8, G7 |
| Không dời | `src/rin04/` (GLB 34 MB bị loại theo đường dẫn neo trong `.gitignore`), file của Xiao (`stringblade`, `team`, `frostblade`, `sword-rig`, `blade-style`, `xiao-*`, `tsvk/`…), `actors.ts` | |

- **Bỏ:** `tools/test/modes.mjs`, `?intro`, `?hp`, `?vib`, `?studio`, liên kết cũ; nhạc nền (Q2); cốt truyện, pha hai tự động, finisher, thẻ thắng, đấu lại (Q1); pha hai của Suhsin, `foxchase.ts`, `crossing.ts`, `foxarena.ts` (Q3); `.heading`, `#controls`, `details#inspector`, `details#scenes`, Anim Inspector, thẻ tạm dừng; `src/ui.ts`, `src/main.ts`; `tests/smoke.mjs`, `cutscenes.mjs`, `maps.mjs`.
- **Giữ:** `?qa`, `?teamQA`, `?rate`, `?item=`, `?boss=fox`; `?story=0` được nhận và bỏ qua mãi; `/studio` là bí danh; `src/rin04/absent.ts` (cho Xiao chạy không có Rin); bốn cutscene làm mục Studio (nếu Q1 đồng ý); Suhsin pha một; plugin `studioRoute`, `studioNotes`, `studioCharakuru` và `tools/vite-local-guard.ts`; `src/studio/refvideo.ts`, `measure.ts`, `charakuru.ts`.

| Khối trong `src/main.ts` (tìm theo tên) | Đích | Vòng |
|---|---|---|
| `studioCtl` và bốn móc `studioBefore`, `studioTick`, `studioHold`, `studioHide`, cùng `unseen` (D3 đã gom) | `fight/studio-ctl.ts` | G7 |
| lò xo, giật, `trauma`, `jolt()`; sau đó `function view(` | `src/core/camera-rig.ts` | G7, G8 |
| biến phím và chuyển động (`keys`, `held`, `gaitP`, `heroDt`…) | `fight/flags.ts` | G7 |
| khối `has("qa")` và `__qingQA` | `qa.ts` | G7 |
| `sceneStart`, `sceneSeek`, `import("./studio/studio")` và host (gồm `settle()`) | `fight/studio-host.ts` | G7 |
| `// Touch every clip once` đến hết warm-up, `studioFill` | `src/core/warm.ts` | G7 |
| `speaker()` của `ui.ts`, `$("mute").onclick`, trộn âm, `allowFlash` | `src/core/audio-ui.ts` | G6 |
| `ui.ts`, `roster.ts`; keydown, pointer, `freeLook` | `hud/hud.ts`; `fight/input.ts` | G8 |
| `preview`, `cutscene`, host của `bossCutsceneDirector`; `begin`, `fire`, `step`, `jump`, `summon` | `fight/fight.ts`; `fight/rin.ts` | G8 |
| `function loop(`, `function tick(`, `reset`, `swap`, `toggleTest`, nối `team()`, `combat()`, `skills()` | `fight/runtime.ts` | G8 |

```ts
// src/core/items.ts (G9b đến G9d). Xiao, Tacet Construct, sân Torii và pool hiệu ứng luôn có từ lúc khởi động.
type ItemSet = { rin: boolean; fox: boolean };
interface ItemSlot { id: "rin" | "fox"; group: T.Group;            // tạo lúc khởi động, vị trí cố định trong scene
  load(progress?: (done: number, total: number) => void): Promise<void>; // tải, thêm ẩn, compileAsync, initTexture, 1 khung thật, gpuFence
  dispose(): { geometries: number; textures: number; programs: number }; } // số còn dư so với mốc trước khi nạp; phải bằng 0
interface StudioLoad { ready: Promise<{ item: string; set: ItemSet }>; // __studio.ready: mục đầu đã qua cổng warm
  loaded(id: string): boolean; choose(id: string): Promise<void>; }   // choose() không bao giờ tải lại trang
```
- **Bộ mục theo `?item=`:** `rin`, `s:*`, `w:eclipse` cần Rin; `qing`, `w:jian`, `w:heaven`, `tacet` không cần thêm gì; `suhsin`, `colossus` cần fox; không có `?item`, hoặc `?qa`, `?teamQA` không có `?item`, nạp đủ bộ như hôm nay; `?boss=fox` thêm fox. Móc kiểm thử không bao giờ đọc `localStorage`.
- **Mỗi vòng** ghi vào `STUDIO_LOOP_LOG.md`: file đã đổi, nợ mã cũ còn lại (số dòng `src/main.ts`, switch và test cũ còn sống), lệnh kiểm tra đã chạy và kết quả.

### P0 · Chốt quyết định, điểm khôi phục, phối hợp
**Mục tiêu:** Trước khi xóa gì, có chỗ quay về cho game và thư viện VFX, có câu trả lời Q1 đến Q6, và các phiên khác biết file nào sắp bị tách. Vòng này không sửa mã.
**Việc làm:**
- Ghi vào `STUDIO_LOOP_LOG.md` câu trả lời Q1 đến Q6 và các quyết định ở mục 3. Vòng nào bị một câu chưa trả lời chặn thì đứng yên.
- `git tag game-final` ở HEAD lúc chạy P0 (hôm nay `ec95231`); `git tag vfx-library-frozen 28ceb0b`. Tag cục bộ, repo không có remote.
- Chép `src/rin04/Rin04.glb`, `public/assets/qingxiao-frostblade/qingxiao-frostblade.glb`, `public/assets/qingxiao/qingxiao.glb` vào thư mục có ngày ngoài đầu vào build, đề xuất `assets/raw/shipped/game-final-2026-12-19/` (đã bị `/assets/` trong `.gitignore` loại). Chỉ đọc từ `public/`, không ghi vào đó. Ghi SHA-256 vào log.
- `SESSION-STATE.md` (CRLF, sửa theo byte) mục 1: hai dòng "Rin" và "Chế độ cũ" hết hiệu lực vì bạn yêu cầu bỏ game; ghi hai tag; ghi `dist/` (build 18-12 lúc 15:25) là bản game cuối, không build lại.
- `SESSION-STATE.md` mục 3: kế hoạch tách `src/main.ts`, danh sách file sẽ đóng băng, các khoảng yên lặng (Q6), luật cho phiên có file đích đã dời (sửa ở file mới, xem bảng "main.ts đi đâu"), luật quay lại (`git revert` đúng commit tách, không khôi phục cả file).
- Kê script ngoài git dùng switch sắp chết: `grep -n "story=0\|teamQA\|kit=classic\|hp=\|vib=" work/kit/*.mjs work/rin-kit04/game/*.mjs`. Hôm nay: 25 dòng `story=0`, 17 `teamQA`, 6 `kit=classic`, 3 `?hp=`, 2 `vib=`. Ghi bảng script, switch và việc G5, G6 làm với nó vào log.
**File chính:** `SESSION-STATE.md`; `STUDIO_LOOP_LOG.md`; hai tag git; `assets/raw/shipped/game-final-2026-12-19/`
**Đạt khi:**
- `git rev-parse game-final` bằng HEAD lúc P0; `git rev-parse vfx-library-frozen^{commit}` bắt đầu bằng `28ceb0b`.
- Ba bản chép trùng SHA-256 và cỡ với bản gốc (`Rin04.glb` 34 230 096 byte); `git status --short public` rỗng.
- `node tools/test/docs.mjs` qua; `git ls-files --eol SESSION-STATE.md` vẫn là `crlf`.
- Log có bảng script ngoài git kèm số dòng mỗi switch, và trạng thái từng câu Q1 đến Q6.
**Rủi ro:**
- Phiên khác đang sửa `SESSION-STATE.md`: kiểm `git diff --quiet -- SESSION-STATE.md` trước, chỉ commit đoạn của mình.
- Model Xiao đang được làm lại nên bản chép sẽ cũ dần: nó chỉ để chạy lại `game-final`; log ghi rõ.
**Cần bạn duyệt:** trả lời Q1 đến Q6 ở mục 9; xác nhận nơi chép ba model.

### G1 · Bỏ liên kết cũ và `?intro`
**Mục tiêu:** Xóa hai switch chết và bài kiểm tra của chúng. Không đổi hành vi nào khi chạy.
**Việc làm:**
- Xóa `tools/test/modes.mjs`; trong `tools/test/suite.sh` bỏ dòng `run node tools/test/modes.mjs "$DIST"` và sửa câu đầu tệp (không còn "old bookmarks").
- `tests/studio.mjs`: xóa khối "Old bookmarks must never restore the retired models". `tests/stress.mjs`: `?story=0&kit=classic` thành `?story=0`.
- `src/main.ts` (CRLF, sửa theo byte): câu lệnh cuối của `start()`, `if (story || new URLSearchParams(location.search).has("intro"))`, thành `if (story)`.
- `docs/testing.md`: bỏ dòng `modes.mjs` và cụm "then the other modes"; log ghi ngày làm cạnh dòng "Chế độ cũ" mà P0 đã đánh dấu.
**File chính:** `tools/test/modes.mjs`; `tools/test/suite.sh`; `tests/studio.mjs`; `tests/stress.mjs`; `src/main.ts`; `docs/testing.md`
**Đạt khi:**
- Cổng đầy đủ xanh, bớt đúng một dòng `modes`.
- `grep -rn classic src tests tools/test docs README.md` in 0 dòng; `grep -c 'has("intro")' src/main.ts` bằng 0.
- `git diff --stat -- src/main.ts` đổi tối đa 3 dòng; `git ls-files --eol src/main.ts` vẫn là `crlf`.
- `/studio?kit=classic&rin=classic` vẫn mở Studio với 0 lỗi trang.
**Rủi ro:**
- `src/main.ts` có sửa dở của phiên khác: chỉ bắt đầu khi `git diff --quiet -- src/main.ts`, commit ngay.
- 6 dòng `kit=classic` trong script ngoài git (bảng P0) vẫn chạy vì tham số bị bỏ qua.

### G2 · Bỏ nhạc nền khỏi mã
**Mục tiêu:** Không giải mã, phát hay tải nhạc nào nữa; hiệu ứng âm thanh giữ nguyên. Bốn file OGG chỉ rời `public/` khi bạn duyệt.
**Việc làm:**
- `src/main.ts`: bỏ `soundtrack` khỏi import, khối `bgmStage` và lời gọi `soundtrack(bgmStage)`, các dòng `volBgm`, `volBgmVal` trong khối trộn âm.
- `src/sound.ts`: bỏ `setBgm`, `soundtrack`, `BgmSlot`, `BGM_SLOTS`. `src/audio/combatAudioEngine.ts`: bỏ import ảo, bus, duck, nguồn, bộ tải và `setBgm`; trường `bgm` cũ trong `vesper_audio_mix_v1` bị bỏ qua, không báo lỗi. `src/audio/sfxSynth.ts`, `sfxSynth.worker.ts`: bỏ `synthBgm` (nhạc tổng hợp dự phòng). `src/audio/combatAudioSlots.ts`: bỏ nhóm `bgm`. Xóa `src/audio/virtual-audio.d.ts`.
- `vite.config.ts` (CRLF): bỏ `combatAudioDiscovery()`, `scanAudioFolders()` và hằng của chúng; giữ `studioRoute`, `studioNotes`, `studioCharakuru`, bước chép `combat-assets`.
- `index.html`: bỏ hàng `volBgm`; `src/studio/words.ts`: bỏ nhãn `volBgm`. `tests/team.mjs`: bỏ các bước nhạc, chặn mọi yêu cầu `.ogg`, `.mp3`, `.wav`. `tools/audio/check-runtime.mjs`: `audioFiles.length === 0`.
- `docs/audio.md`, `docs/assets.md`, dòng "Âm thanh" trong `SESSION-STATE.md`. Commit riêng, chỉ sau khi duyệt: `git rm -r public/assets/bgm` (4 file, 5 499 120 byte).
**File chính:** `src/audio/combatAudioEngine.ts`; `src/sound.ts`; `vite.config.ts`; `src/main.ts`; `tests/team.mjs`; `public/assets/bgm/`
**Đạt khi:**
- Cổng đầy đủ xanh; `tests/team.mjs` và `node tools/audio/check-runtime.mjs work/<tên>` thấy 0 yêu cầu file âm thanh.
- `grep -rni bgm src vite.config.ts index.html` in 0 dòng.
- `node tools/test/loadtime.mjs work/<tên>` tải ít hơn bản trước khoảng 5,5 MB.
- Âm thanh vẫn tới bus tổng và reverb (các assert sẵn có của `check-runtime.mjs`); sau khi xóa, `work/<tên>` không còn `assets/bgm`.
**Rủi ro:**
- Đồ thị bus nằm chung một hàm dựng: đường `sfxBus` tới bộ lọc tới bus tổng phải giữ nguyên; `check-runtime.mjs` là chốt chặn.
- Chữ đếm khe ("41 slots") đổi: sửa assert trong `tests/team.mjs` cùng commit.
**Cần bạn duyệt:** Q2 (bỏ nhạc nền và nhạc tổng hợp dự phòng); xóa `public/assets/bgm`.

### G3 · Bỏ cốt truyện; bốn cutscene thành mục xem trong Studio
**Mục tiêu:** Không sự kiện trận nào mở cutscene, đổi pha hay kết thúc trận. Bốn mục `s:intro`, `s:phase2`, `s:clash`, `s:victory` phát và tua như hôm nay. Ba commit, mỗi commit cổng xanh.
**Việc làm:**
- Commit 1: `src/combat.ts` bỏ `story` khỏi ctx, `S.respawn = 2` thành vô điều kiện, bỏ `boss.broke()`, `boss.damaged()`; `src/skills.ts` bỏ hai nhánh `boss.finisher()`; `src/boss.ts` bỏ `damaged`, `broke`, `finisher`, `prompt`, ngưỡng pha hai, `tempo`, đồng hồ trận và các dòng ghi `#victoryTime`, `#victoryPhase`.
- Commit 2: `src/main.ts` bỏ hằng `story` và mọi chỗ dùng (`swap`, khởi động lại, câu cuối `cutscene("intro")`), `startLife`, `startVib` (`?hp`, `?vib`), phím `KeyB` mở cutscene, nhánh phím khi `boss.won`, `$("rematch").onclick`, chữ "F · FINISHER", `boss.tempo`, handler `[data-scene]`. Cùng commit, `docs/testing.md` bỏ `?story`, `?hp`, `?vib` khỏi bảng switch (docs.mjs bắt switch có ghi mà mã không đọc) và thêm một câu thường rằng story=0 trong script cũ bị bỏ qua.
- Commit 3: `index.html` bỏ `details#scenes`, dòng số liệu và `#rematch` trong `#victory` (giữ `#title`, `#victory` vì `boss.ts` tìm chúng lúc dựng). Thay `tests/cutscenes.mjs` bằng `tests/cinema.mjs` (cổng 14212): mỗi mục chạy tới khung cuối với 0 lỗi trang; bỏ qua giữa chừng cho cùng trạng thái như xem hết; tua 50% rồi 10% lệch tối đa 1 frame; rời mục thì sân sạch. Sửa `docs/architecture.md`, `docs/studio.md`, `README.md`.
**File chính:** `src/boss.ts`; `src/combat.ts`; `src/skills.ts`; `src/main.ts`; `index.html`; `tests/cinema.mjs`; `tools/test/suite.sh`
**Đạt khi:**
- Cổng đầy đủ xanh với dòng `cinema` thay `cutscenes`.
- `grep -cE 'boss\.(damaged|broke|finisher|prompt|tempo|phase)' src/*.ts` cộng lại bằng 0; `src/boss.ts` tối đa 500 dòng (728 hôm nay).
- Trên `/?studio&teamQA`, đánh construct về 0 máu: không cutscene nào chạy, `canvas.dataset.team` báo máu đầy lại trong 2,5 s; ở 50% máu không có gì xảy ra.
- `grep -n 'story\|"hp"\|"vib"' src/main.ts` in 0 dòng; studio-lab `replay` sáu chiêu vẫn lệch tối đa 0,1%.
**Rủi ro:**
- `boss.won` vẫn do cảnh Chiến thắng đặt; Studio xóa nó mỗi khung qua `host.rematch()`: giữ đường này.
- Bài `tests/cutscenes.mjs` vừa viết lại ngày 18-12 bị thay: `tests/cinema.mjs` giữ mọi phép kiểm còn ý nghĩa của nó.
**Cần bạn duyệt:** Q1 (giữ bốn cutscene làm mục Studio, bỏ phần kích hoạt theo cốt truyện, thẻ thắng và đấu lại).

### G4 · Bỏ pha hai của Suhsin
**Mục tiêu:** Suhsin chỉ còn là đối thủ pha một và hai mục Studio. Rượt trên cầu, đảo móc, đấu trường ô gạch, đòn khổng lồ và trận khóa chân đều đi. Hai commit: rượt, rồi đấu trường.
**Việc làm:**
- Commit A: xóa `src/foxchase.ts`, `src/crossing.ts`; `src/foxboss.ts` (CRLF) bỏ `foxChase`, giai đoạn `chase`, `drive`, `chasing`; `src/main.ts` bỏ `fox?.drive`, `fox?.chasing`, nhánh `chase` và `islands` của `[data-fox]`, tham số rượt của `environment()`; `src/world.ts` bỏ `chase`, `cool`. Xóa `tests/maps.mjs`.
- Commit A cũng sửa `open()` trong `tests/studio.mjs`: phép kiểm `#foxPrompt` vẽ dưới màn tải mất chỗ dựa vì chỉ `foxchase.ts` tạo nó; kiểm thứ còn vẽ trước dưới màn tải, hoặc bỏ nếu không còn gì.
- Commit B: xóa `src/foxarena.ts`; `src/foxboss.ts` bỏ `lawArena`, mọi `arena.*`, giai đoạn `colossal` và `lockdown`, `holding`, `tempo`, `eclipse`, `debug()`. Giữ `studioPose` (dạng khổng lồ đứng ngoài trời) và `window.__fox` với `studio`, `colossal`, `state()` (giữ `clip`, `t`, `giant`, `giantT`, `colossal`, `springs`).
- Commit B: `src/main.ts` bỏ phần còn lại của `[data-fox]`, `fox?.holding`, `fox?.tempo`, `fox?.eclipse`; `src/world.ts` bỏ `abyss`; `index.html` bỏ bốn nút pha hai nhưng giữ `#foxDebug` (chứa `#mapQuality`, `#mapBloom`). `docs/architecture.md`, `README.md`.
**File chính:** `src/foxboss.ts`; `src/foxchase.ts`; `src/foxarena.ts`; `src/crossing.ts`; `src/main.ts`; `src/world.ts`; `tests/studio.mjs`
**Đạt khi:**
- Cổng đầy đủ xanh sau mỗi commit.
- `grep -rnE 'foxchase|foxarena|crossing|lawArena|foxChase' src` in 0 dòng; `src/foxboss.ts` tối đa 1 000 dòng (1 568 hôm nay); `src/` ngắn đi ít nhất 2 600 dòng.
- `tests/studio.mjs` phát đủ mục VFX của `suhsin` trong `src/studio/fxlist.ts` và đóng khung `colossus`; studio-lab `rig` và `replay` qua.
- `node tools/test/deadcode.mjs`: 0 file không ai dùng, 0 export thừa.
**Rủi ro:**
- `foxboss.ts` là một hàm 1 568 dòng, pha một và hai dùng chung biến cục bộ: `noUnusedLocals` của tsc liệt kê biến thừa, sửa từng cái.
- Bỏ khối ô gạch và cột đá đổi bóng đổ nhưng không đổi số đèn: kiểm bằng `tools/studio/warm-audit.mjs`.
**Cần bạn duyệt:** Q3 (xóa pha hai của Suhsin).

### G5 · Cờ điều khiển trực tiếp và lối vào Phòng tập
**Mục tiêu:** Một nút hoặc `?practice` đưa bạn vào điều khiển trực tiếp; `Esc` hoặc "Thoát điều khiển" trả lại đúng mục, clip, thời điểm, tốc độ và camera. Ngoài chế độ này phím đánh không tác dụng. Vòng này có trước L1 và A1.
**Việc làm:**
- Thêm `src/studio/arenas/mode.ts`: `mode.captured`, `set(on)`, `on(fn)`. `src/main.ts`: keydown của trận trả về sớm khi chưa bắt điều khiển, trừ `M` và `C`; handler chuột trên canvas và `blocked` của `freeLook` dùng cùng cờ.
- `src/studio/camera.ts`: thêm `detach()`, `attach()`, vì camera Studio bắt mọi sự kiện chuột trên canvas ở pha capture.
- Thêm `fight/practice.ts` (nạp động khi vào lần đầu): `enter()` lưu clip, thời điểm, dừng, tốc độ, lặp, tại chỗ, dòng VFX lặp và camera, xóa chúng, đặt tốc độ 1, `camera.detach()`, `host.view(null, each)` giữ `each`; `leave()` gọi `settle()` rồi trả lại tất cả. Chip đối thủ "Hình nộm", "Tacet đánh trả", "Suhsin" qua `host.opponent(kind)`.
- `src/studio/studio.ts` (CRLF): nút "Vào trận ↗" (đang `window.open("/?studio")`) thành "Phòng tập" `[data-act="practice"]`; `?practice` vào sau khi gắn; thêm `__studio.practice = { enter, leave, on }`. Lúc bắt điều khiển, các bảng bên thu lại; `#mute` vẫn hiện. CSS ở `src/studio/arenas/arenas.css`, không thêm vào `studio.css`.
- Thêm `host.fill(what)`, `host.opponent(kind)` và mục tương ứng trên `__qingQA`; `src/studio/fxlist.ts` dùng `h.fill()` thay `h.click("fillForte")`; `tests/team.mjs` bỏ mọi cú bấm `#fillForte`, `#fly`, `#fillEnergy`, `#fillIntro`, `#toQing`, `[data-fox]`.
- Thêm `tests/practice.mjs` (cổng 14211, headless, `--mute-audio`) và dòng `practice` vào cổng. `tools/studio/warm-audit.mjs` thêm 9 chiêu của Rin trên `/?studio&teamQA`, chỉ báo cáo. Đối chiếu bảng script của P0: script nào bấm phím đánh sẽ cần `&practice` sau G6; ghi vào `SESSION-STATE.md` mục 3, không sửa script ngoài git.
**File chính:** `src/studio/arenas/mode.ts`; `…/fight/practice.ts`; `src/main.ts`; `src/studio/camera.ts`; `src/studio/studio.ts`; `tests/practice.mjs`; `tests/team.mjs`
**Đạt khi:**
- Cổng đầy đủ xanh có dòng `practice`; `grep -c "fillForte\|#fly\|fillIntro\|toQing" tests/team.mjs` bằng 0.
- Vào khi timeline dừng ở tốc độ ¼ và có dòng VFX lặp: nhân vật đứng yên 3 s, một cú bấm chuột ra đòn. Đánh 5 s với Qingxiao rồi `Esc`: cùng clip, thời điểm lệch tối đa 1 frame, `__studio.tip()` lệch tối đa 0,06 m.
- Ngoài điều khiển trực tiếp: `T` `X` `B` `4` `I` `V` `Tab` `W` `E` `Q` `F` `Shift` để `dataset.team` và `__studio.state()` nguyên; `M` đổi `vesper_audio_mix_v1.muted`; `C` đi hết 3 bảng màu; `#mute` hiện và đúng trạng thái cả khi đang bắt điều khiển.
- Vào chế độ tải 0 byte model, liên kết 0 chương trình shader; chunk `practice` dưới 8 KB và chưa được tải trước lần vào đầu.
**Rủi ro:**
- `each` của Studio phải chạy tiếp (phát lại và timeline đọc nó): `host.view(null, each)` không được xóa `each`.
- HUD là DOM, lần hiện đầu có thể giật: giữ lượt vẽ trước lúc tải; thời gian khung chỉ ghi lại, so A/B/A/B với bản trước.

### G6 · Địa chỉ gốc là Studio; xóa vỏ game
**Mục tiêu:** `/` mở Studio, `/studio` là bí danh. Tiêu đề game, thẻ tạm dừng, Anim Inspector và bảng hướng dẫn phím đi hết. Bốn commit, mỗi commit cổng xanh.
**Việc làm:**
- Commit 1, test chạy được ở cả hai phía: `tests/team.mjs` sang `/?practice&teamQA`; `tests/golden-eclipse.mjs` bỏ trang `?story=0` và phép kiểm "Rin in the game"; chuyển kiểm bảng màu, né, đỡ của `tests/smoke.mjs` sang `tests/practice.mjs`; `tests/stress.mjs`, `tests/vistas.mjs`, `tools/probe.mjs`, `tools/trace.mjs`, `tools/capture.mjs`, `tools/test/probe-load.mjs`, `probe-frame.mjs`, `profile.mjs`, `loadtime.mjs` sang `/?practice`, thêm `--mute-audio` ở chỗ còn thiếu.
- Commit 2, đảo gốc: `studioPage` thành `!query.has("qa")`; `withRin` chỉ còn luật D1 (`XIAO_ONLY`), áp cho mọi trang; thêm `src/core/audio-ui.ts` (`speaker()`, `#mute`, trộn âm, giảm chớp) gắn lúc khởi động. Xóa `tests/smoke.mjs`, thêm `tests/no-game.mjs` (cổng 14213). `tools/studio/warm-audit.mjs` mở `/?practice&teamQA`; 9 dòng của Rin thành cổng nếu ở G5 đã đọc 0 hai lần.
- Commit 3, xóa vỏ: `src/main.ts` bỏ `studio`, `devTools`, lớp `html.studio`, `solo`, `dev-tools`, `help()` và nhánh tạm dừng `H`, `Esc`, Anim Inspector (`inspect()`, `[data-rate]`, `[data-clip]`), `restart()`. `index.html` bỏ `.heading`, `#controls`, footer, `details#inspector`; giữ `#display`, `#title`, `#victory` và mọi id mà `ui.ts`, `roster.ts`, `render.ts` gắn lúc nạp (grep lại trước khi sửa). `src/style.css` bỏ luật của chúng. `lang`, tiêu đề, chữ màn tải là của L2.
- Commit 4, tài liệu: `README.md` viết lại quanh Studio và Phòng tập; `docs/testing.md`, `docs/architecture.md`, `docs/characters.md` (chữ `?studio`), `docs/studio.md`; dòng "Studio" trong `SESSION-STATE.md`.
**File chính:** `src/main.ts`; `src/core/audio-ui.ts`; `index.html`; `src/style.css`; `tests/no-game.mjs`; `tests/team.mjs`; `tools/studio/warm-audit.mjs`
**Đạt khi:**
- Cổng đầy đủ xanh: dòng `smoke` thay bằng `no-game`. `no-game.mjs`: `/` và `/studio` đều hiện `#studio`; `/?kit=classic`, `/?studio`, `/?intro`, `/?story=1` mở cùng Studio, `canvas.dataset.scene` rỗng trong 3 s; không có `#controls`, `#rematch`, `details#inspector`; 0 yêu cầu dưới `/assets/bgm/`.
- warm-audit: 7 chiêu Qingxiao và 9 chiêu Rin, mỗi chiêu 0 chương trình; `src/main.ts` tối đa 1 950 dòng.
- Skill quay vẫn chạy không sửa: `node .agents/skills/aaa-combat-vfx/scripts/test.mjs` qua, một lần `capture.mjs --character rin04 --move E --no-video --frames 14` ghi ra frame.
- `node tests/studio-charakuru.mjs`, `node tests/studio-guard.mjs` qua; `/studio/00gamedevs.html` vẫn mở; `grep -rn '?studio' docs README.md src` in 0 dòng.
**Rủi ro:**
- `/` giờ tải cả Rin (khoảng 80 MB) cho tới G9b: đúng bằng giá `/studio` hôm nay; log ghi rõ.
- Bỏ một id mà `ui.ts` hay `roster.ts` gắn lúc nạp làm trang chết khi tải: danh sách giữ lấy từ grep chạy ngay trước commit 3.
**Cần bạn duyệt:** Q1, phần mất nhỏ: Anim Inspector, bảng hướng dẫn phím, thẻ tạm dừng.

### G7 · Tách `src/main.ts`, phần 1: kiểm kê, móc Studio, QA, host, warm-up
**Mục tiêu:** `src/main.ts` mất nửa Studio và phần đuôi mà không đổi hành vi. Bắt đầu bằng một bảng kiểm kê đầy đủ, dựng trên đối tượng `studioCtl` mà commit `dd8ef3a` (D3) đã gom.
**Việc làm:**
- Commit 0, không đụng `src/main.ts`: `tools/studio/golden.mjs` (cổng 14214) xuất khung bước cố định 320x180 của sáu chiêu phát lại và hai điểm tua cutscene vào `work/<tên>/golden`, so với `work/<tên trước>/golden` bằng ngưỡng `changed` của `src/studio/replay.ts`. Ghi vào log bảng kiểm kê: mỗi câu lệnh cấp cao của `start()` một dòng, có số dòng và file đích; tổng phải bằng `wc -l src/main.ts`.
- Commit 1: `fight/studio-ctl.ts` nhận `studioCtl`, `unseen` và bốn móc `studioBefore`, `studioTick`, `studioHold`, `studioHide`; `src/main.ts` giữ bốn lời gọi.
- Commit 2: `src/core/camera-rig.ts` giữ lò xo, giật, `trauma`, `yaw`, `pitch`, `jolt()` và `rest()`; `view()` vẫn ở `main.ts`. Commit 3: biến phím và chuyển động thành trường của `In`, `Mv` trong `fight/flags.ts`.
- Commit 4: `legacy-game-arena/qa.ts` với `exposeQa()`, `exposeTeamQa()`; interface `QaHandle` khóa 16 khóa của `__qa` và các khóa của `__qingQA`.
- Commit 5: `fight/studio-host.ts` nhận `sceneStart`, `sceneSeek` và host (gồm `settle()`, `fill`, `opponent`). Commit 6: `src/core/warm.ts` nhận warm-up cùng thứ tự, thêm `gpuFence()`, `settleFrames()`, `warmObject(root)` cho G9c.
- Sau mỗi commit: `npx tsc --noEmit`, `node tools/test/deadcode.mjs`, `node tools/studio/golden.mjs work/<tên> --against work/<tên trước>`.
**File chính:** `src/main.ts`; `tools/studio/golden.mjs`; `…/fight/studio-ctl.ts`; `src/core/camera-rig.ts`; `…/qa.ts`; `…/fight/studio-host.ts`; `src/core/warm.ts`
**Đạt khi:**
- Cổng đầy đủ xanh; bảng kiểm kê trong log cộng đúng bằng số dòng của `src/main.ts` lúc bắt đầu.
- `src/main.ts` tối đa 1 500 dòng; `grep -c 'studio-[0-9]' src/main.ts` tối đa 12 (34 hôm nay).
- `golden.mjs` qua sau mỗi commit (sáu chiêu, hai điểm tua); studio-lab `replay reset perf` qua, 0 chương trình ở lượt đầu và lượt hai.
- Phần hợp đồng QA của `tests/practice.mjs` qua; `tests/rin04-kit.mjs` và `tools/rig-qa.mjs` chạy không sửa; mỗi commit ngoài file mới chỉ đổi tên (`git diff --word-diff`).
**Rủi ro:**
- Biến bị closure trong ctx của `team()`, `combat()` bắt theo giá trị sẽ cũ đi khi thành trường: tsc không thấy, `golden.mjs` và `replay` thấy.
- Phiên khác sửa `src/main.ts` giữa hai commit: commit nhỏ, làm ngay, không bao giờ khôi phục cả file; giữ CRLF.
**Cần bạn duyệt:** Q6, khoảng yên lặng cho commit 1 đến 3.

### G8 · Tách `src/main.ts`, phần 2: HUD, phím, camera, Rin, vòng lặp; điểm vào `src/boot.ts`
**Mục tiêu:** `src/main.ts` không còn. Runtime trận là module sau interface `PracticeRoom`; phím và HUD chỉ có khi đang bắt điều khiển.
**Việc làm:**
- Commit 1: `src/core/dom.ts` xuất `$`; `boss.ts`, `combat.ts`, `skills.ts`, `roster.ts`, `team.ts` import từ đó; `Key`, `cooldowns` sang `src/fightstate.ts`. Commit 2: `hud/hud.ts` gộp `ui.ts` và `roster.ts` thành `hud()`, không làm việc DOM lúc nạp, dựng bảng đọc nhỏ bằng bộ UI Studio; xóa `src/ui.ts`.
- Commit 3: `fight/input.ts` với `attach()`, `detach()` gọi từ `practice.ts`; xóa kiểm cờ của G5 vì listener chỉ gắn khi bắt điều khiển. `M`, `C` đã là lệnh của L1.
- Commit 4: `view()` vào `src/core/camera-rig.ts`; `preview`, `cutscene`, host của `bossCutsceneDirector` vào `fight/fight.ts`.
- Commit 5: `fight/rin.ts` nhận `begin`, `close`, `fire`, `recallTick`, `jump`, `summon`, `step`. Commit 6: `fight/runtime.ts` nhận `loop()`, `tick()` giữ nguyên thứ tự câu lệnh, `reset`, `swap`, `toggleTest` và phần nối, trả về `PracticeRoom`.
- Commit 7: `src/boot.ts`; `index.html` trỏ `<script>` sang nó; `tools/test/deadcode.mjs` dùng `entryPoints: ['src/boot.ts']`; xóa `src/main.ts`; sửa đường dẫn trong `README.md`, `docs/*.md`, `SESSION-STATE.md`; thêm vào `SESSION-STATE.md` bảng "main.ts đi đâu", tên file cũ viết không có backtick để docs.mjs không bắt.
**File chính:** `src/boot.ts`; `src/core/dom.ts`; `…/hud/hud.ts`; `…/fight/input.ts`; `…/fight/rin.ts`; `…/fight/runtime.ts`; `…/fight/fight.ts`; `tools/test/deadcode.mjs`
**Đạt khi:**
- Cổng đầy đủ xanh; `src/main.ts` và `src/ui.ts` không tồn tại; `src/boot.ts` tối đa 120 dòng; `runtime.ts` tối đa 600 dòng, file mới khác tối đa 500.
- `golden.mjs` qua sau mỗi commit; warm-audit 16 chiêu, mỗi chiêu 0 chương trình; studio-lab `replay reset perf` qua.
- Ngoài điều khiển trực tiếp không có listener phím đánh hay chuột nào được gắn: bài rò phím của G5 vẫn qua khi đã xóa kiểm cờ.
- Mở `/studio` lần đầu, chưa vào Phòng tập: `#mute` có biểu tượng, bấm đổi `vesper_audio_mix_v1.muted`. `/?qa&story=0` vẫn đủ 16 khóa; `node .agents/skills/aaa-combat-vfx/scripts/test.mjs` qua.
**Rủi ro:**
- Commit 1 sửa một dòng import trong `src/team.ts` (file của Xiao): làm riêng khi `git diff --quiet -- src/team.ts`, ghi vào `SESSION-STATE.md` mục 3.
- Một câu lệnh trong `tick()` đổi chỗ làm đổi ảnh phát lại: chạy `golden.mjs` ngay sau commit 6, trước mọi việc khác.
**Cần bạn duyệt:** Q6, khoảng yên lặng cho commit 5 đến 7.

### G9a · Công cụ đo tải, chỉ ghi lại
**Mục tiêu:** Có số byte, danh sách file và thời gian tải cho từng mục trước khi đổi cách nạp. Byte và danh sách file thành cổng; thời gian chỉ ghi lại.
**Việc làm:**
- Thêm `tools/studio/load-budget.mjs` (cổng 14215, từ `tools/test/loadtime.mjs`, nhận thư mục build bắt buộc, không mặc định `dist/`): với `/`, `?item=rin`, `?item=qing`, `?item=suhsin` ghi byte theo loại và danh sách file tới lúc có `canvas[data-ready]`.
- Chế độ `--timed` (ngoài cổng): giây tới khung vỏ và tới `canvas[data-ready]`, không giới hạn mạng và ở 50 Mbps, trung vị 3 lần, ghi `work/<tên>/load-budget.json`.
- `tools/studio/budgets.json` thêm khối `load` với byte và danh sách file đo được hôm nay. Thêm dòng `load-budget` (chỉ chế độ byte) vào cổng.
**File chính:** `tools/studio/load-budget.mjs`; `tools/studio/budgets.json`; `tools/test/suite.sh`; `docs/testing.md`
**Đạt khi:**
- Cổng đầy đủ xanh có dòng `load-budget`; chạy hai lần, byte mỗi URL lệch dưới 1%.
- `?item=qing` không có `Rin04.glb`, `keys.bin`, `v2.json` trong danh sách file (luật D1 đã có).
- `load-budget.json` có đủ 4 URL ở cả hai tốc độ; log ghi các số này làm mốc cho G9b.
**Rủi ro:**
- 24 lần tải có giới hạn mạng làm cổng dài thêm vài phút: chế độ `--timed` không bao giờ vào cổng.

### G9b · Bộ mục chọn lúc khởi động và `__studio.ready`
**Mục tiêu:** Trang chỉ tải bộ mục mà `?item=` cần. Mọi test mở mục rõ ràng và chờ `__studio.ready`. `choose()` không tải lại trang nữa.
**Việc làm:**
- Thêm `src/core/items.ts` với bảng bộ mục (Thiết kế); `XIAO_ONLY` của `src/studio/studio.ts` và `withRin` của luật D1 gộp vào bảng này. Không đọc `localStorage` khi có `?qa` hoặc `?teamQA`.
- Fox chỉ nạp khi bộ mục cần: `combat.ts`, `skills.ts` đọc `ctx.fox` qua getter thay vì lấy một lần lúc dựng; `?boss=fox` thêm fox.
- `__studio.ready` là promise; `choose()` trả promise. Bỏ `location.assign` trong `choose()` của `src/studio/studio.ts` (luật D1 đang tải lại trang khi chọn mục Rin): mục ngoài bộ đã nạp thì promise bị từ chối kèm liên kết mở lại, kèm thông báo có liên kết; G9c thay bằng nạp ngay trong trang.
- `tests/studio.mjs` và `tests/studio-lab.mjs`: mở `?item=` rõ ràng, chờ `__studio.ready` thay `window.__fox?.studio`; phép kiểm `first.item === 'rin'` đi cùng `?item=rin`; `__fox.colossal` chỉ đọc khi fox có trong bộ; phần `load` kiểm promise bị từ chối và URL không đổi.
**File chính:** `src/core/items.ts`; `src/studio/studio.ts`; `src/boot.ts`; `…/fight/runtime.ts`; `src/combat.ts`; `src/skills.ts`; `tests/studio.mjs`; `tests/studio-lab.mjs`
**Đạt khi:**
- Cổng đầy đủ xanh. `?item=qing` không yêu cầu `Rin04.glb`, `keys.bin`, `v2.json`, `boss_fox*.glb`; `?item=suhsin` tối đa byte của `qing` cộng 2,3 MB.
- `/` không có `?item` cho đúng danh sách file như mốc G9a (vẫn nạp Rin, Xiao, fox).
- `__studio.ready` xong ở mọi trang test; `choose('rin')` trên trang `?item=qing` không gây điều hướng nào (Playwright không thấy `framenavigated`).
- `grep -n localStorage src/core/items.ts` chỉ có dòng nằm sau kiểm `?qa`, `?teamQA`.
**Rủi ro:**
- Script ngoài git dùng `?qa` hay `?teamQA` không có `?item` vẫn được đủ bộ, đúng như hôm nay; QA contract kiểm thêm một clip Rin phát được và lớp hiệu ứng `rin04` có mặt.

### G9c · Nạp mục ngay trong trang, vào khe dựng sẵn, qua cổng warm
**Mục tiêu:** Chọn Suhsin hay Rin khi chưa nạp thì tải ngay trong trang sau màn che, không tải lại trang. Không chiêu nào liên kết shader. Cần A1 (bộ đèn cố định) đã xong.
**Việc làm:**
- Lúc khởi động tạo sẵn `T.Group` cho `slot:fox` và `slot:rin` ở vị trí cố định trong `scene.children`, để thứ tự vẽ không phụ thuộc thứ tự nạp.
- Cổng warm trong `ItemSlot.load()`: thêm ẩn, `renderer.compileAsync(slot, camera, scene)`, `initTexture` cho từng texture, một khung thật dưới màn che "Đang nạp <tên>… n%", `gpuFence()` của `src/core/warm.ts`, rồi mới hiện. Dòng mục, timeline và VFX khóa tới khi xong.
- Fox trước. Sau đó Rin qua các proxy điểm neo (`hilt`, `tip`, ngực, đầu chép xương mỗi khung) và dựng lại năm bóng mờ; `choose()` chờ nạp thay vì từ chối: lần tải lại trang của D1 được thay hẳn.
- `tools/studio/warm-audit.mjs` thêm "nạp fox rồi phát mọi chiêu của Suhsin" và "nạp Rin rồi phát 9 chiêu"; `tests/studio-lab.mjs` phần `load`: `choose('rin')` trên `?item=qing` xong trong trang và Rin phát `E`.
**File chính:** `src/core/items.ts`; `src/core/warm.ts`; `src/actors.ts`; `src/studio/studio.ts`; `src/studio/tree.ts`; `tools/studio/warm-audit.mjs`; `tests/studio-lab.mjs`
**Đạt khi:**
- Sau khi nạp, mọi chiêu liên kết 0 chương trình, kể cả lần phát đầu; `tools/test/probe-frame.mjs` đếm 0 lần tải texture mỗi khung sau cổng.
- Fox nạp lúc khởi động và fox nạp trong trang cho cùng ảnh phát lại (ngưỡng `changed` của `replay.ts`); cùng phép so cho Rin.
- studio-lab `perf` chạy lại sau một lần nạp: số lệnh vẽ không quá mốc G9a; thời gian nạp chỉ ghi lại.
- Cổng đầy đủ xanh.
**Rủi ro:**
- Gắn Rin vào giữa trận đụng các điểm bắt của `actors.ts` mà hiệu ứng dùng chung: proxy điểm neo và phép so ảnh ở trên là chốt chặn; nếu không qua, Rin giữ promise bị từ chối của G9b và log ghi là nợ.
- Biến thể bóng đổ của model có skin biên dịch ở lượt bóng đầu: cổng vẽ một khung thật có mục hiện trước khi bỏ màn che.

### G9d · `dispose()` khi đổi mục, kiểm rò bộ nhớ
**Mục tiêu:** Rời một mục nạp trong trang thì giải phóng geometry, texture và chương trình của nó; số đếm của renderer về đúng mốc.
**Việc làm:**
- `ItemSlot.dispose()`: chỉ giải phóng tài nguyên mà lần nạp tạo ra (ghi vào một tập lúc nạp), không đụng vật liệu dùng chung của pool hiệu ứng; `mixer.uncacheRoot`, texture xương, texture trong uniform; gỡ khỏi khe.
- Đổi sang mục không cần fox hay Rin thì gọi `dispose()`; quay lại thì nạp lại qua cổng warm (tệp lấy từ bộ nhớ đệm HTTP). Xiao và phần lõi không bao giờ bị giải phóng.
- Thêm phần `dispose` vào `tests/studio-lab.mjs`: 5 vòng `qing`, `suhsin`, `qing`, `rin`, `qing`; đọc `renderer.info.memory` và `renderer.info.programs.length` mỗi lần về `qing`. Bảng hiệu năng của A5 đọc cùng các số này.
**File chính:** `src/core/items.ts`; `src/studio/studio.ts`; `tests/studio-lab.mjs`; `docs/architecture.md`
**Đạt khi:**
- Mỗi lần về `qing`: `geometries`, `textures`, số chương trình bằng đúng mốc trước vòng đầu; `dispose()` trả về toàn số 0.
- Heap JS (CDP) sau vòng 5 chỉ ghi lại, so với bản trước.
- Sau mỗi lần nạp lại vẫn 0 chương trình liên kết giữa chiêu; cổng đầy đủ xanh.
**Rủi ro:**
- Giải phóng nhầm vật liệu dùng chung làm hỏng hiệu ứng của mục khác: chỉ giải phóng thứ có trong tập đã ghi, và studio-lab `replay` chạy sau vòng 5.

### G10 · Dời file cũ vào thư mục đích, tài liệu cuối
**Mục tiêu:** Cây mã khớp bố cục ở Thiết kế; tài liệu chỉ mô tả Studio và Phòng tập.
**Việc làm:**
- Mỗi thư mục một commit, chỉ `git mv` cộng sửa đường import, bắt đầu khi `git status --short <các file>` rỗng: `src/core/` và `src/core/fx/`; `legacy-game-arena/scene/`; `legacy-game-arena/fight/`.
- Không dời `src/rin04/` (đường dẫn neo trong `.gitignore`, `tools/studio/budgets.json`, script trong `work/rin-kit04/game` ghi vào đó) và file của Xiao.
- Mỗi commit sửa đường dẫn trong `README.md`, `docs/*.md`, `SESSION-STATE.md`, `AGENTS.md` (nếu có) và chú thích nhắc file đã dời; grep thêm `tools/rig-qa.mjs`, script của skill, `tests/combat-assets.mjs`.
- `docs/architecture.md` viết lại theo `core`, `studio`, `arenas`; `docs/testing.md` bảng test cuối; thêm `esbuild` vào `devDependencies` (CRLF trong `package.json`) vì `tools/test/deadcode.mjs` import nó mà chưa khai.
- Chụp lại ảnh vàng sau L9 rồi chạy `golden.mjs` sau mỗi commit dời.
**File chính:** `src/**` (đổi tên); `README.md`; `docs/architecture.md`; `docs/testing.md`; `SESSION-STATE.md`; `package.json`
**Đạt khi:**
- Cổng đầy đủ xanh và `golden.mjs` qua sau mỗi commit dời; `git log --follow` còn lịch sử của file đã dời.
- Ngay dưới `src/` chỉ còn `boot.ts`, `actors.ts` và file của Xiao.
- docs.mjs 0 lỗi; deadcode.mjs 0 file không ai dùng, 0 export thừa; `git status --short` không hiện file `.glb` nào.
- `npm install` trên bản clone sạch rồi `node tools/test/deadcode.mjs` chạy được.
**Rủi ro:**
- Dời file khi một phiên đang mở nó làm mất việc của phiên đó: chỉ làm trong khoảng yên lặng, hoãn được mà không chặn vòng nào.
**Cần bạn duyệt:** Q6, khoảng yên lặng cho các commit dời file.

## 6. Giao diện và trải nghiệm Studio

### Thiết kế
- **Vỏ dạng lưới** (`#studio`, CSS grid; mọi bảng đặc, không blur, không bóng ở mép viewport). Vùng và cỡ mặc định: `top` 40 px; `rail` 64; `browser` 232 (280 khi cửa sổ rộng từ 1800; kéo được 200 đến 420); `viewport` nhỏ nhất 560x360, ngay dưới là `transport` 40; `inspector` 304 (360 từ 1800; kéo được 280 đến 520), cao suốt; `dock` 200 (260 và mở sẵn khi cửa sổ cao từ 1000; kéo được từ 160 đến 60% chiều cao), nằm dưới browser và viewport; `status` 24. Tiêu điểm đi theo đúng thứ tự vùng; `F6` nhảy giữa các vùng. Giai đoạn A (L4): canvas vẫn phủ cả cửa sổ dưới các bảng, ô viewport rỗng và một `ResizeObserver` ghi `safe` từ ô đó. Giai đoạn B (L9): canvas thành vùng thật.
- **Theo cỡ màn hình** (cỡ viewport khi dock đóng, rồi khi dock mở). 1024x768: rail còn 48 (chỉ biểu tượng), browser thành lớp nổi 240, inspector 280, dock đóng: 696x664, 696x464. 1366x768: đủ vùng, dock đóng sẵn: 766x664, 766x464. 1920x1080: dock mở sẵn: 1216x976, 1216x716. Màn siêu rộng (từ 2400 px ngang): inspector hai cột 2x360 (2x400 từ 3440); 2560x1080 cho 1496x716, 3440x1440 cho 2296x1076. Khi viewport sắp nhỏ hơn 560x360, thu theo thứ tự: dock, browser, inspector, nhãn rail. Thanh chia là `role=separator`, vùng bấm 8 px, mũi tên dịch 8 px; cỡ bảng lưu ở `localStorage`, khóa `vesper_studio_layout_v2`.

| Workspace (id, nhãn) | Browser | Viewport | Inspector | Dock |
|---|---|---|---|---|
| `character`, Nhân vật | cây mục | sân thử và nhân vật, lớp phủ xương và điểm gắn | Rig, blendshape, vật liệu (A2), Ghi chú | Hiệu năng |
| `animation`, Hoạt ảnh (mở mặc định) | cây mục, danh sách clip | nhân vật, hàng transport | thông tin clip, Ghi chú | Dòng thời gian, Chuyển động |
| `vfx`, Kỹ năng VFX | cây mục, danh sách chiêu | chiêu trên sân thử | Shader và preset, Ghi chú | Dòng thời gian, Hiệu năng, So sánh, Hồ sơ (V5) |
| `library`, Thư viện VFX | ô tìm, bộ lọc, danh sách Phòng thử | lưới ảnh nhỏ, hoặc phòng gắn qua `LabHost` (miền VFX) | xem trước, nguồn gốc, nhãn "Tham khảo, không phải hiệu ứng của Vesper" | Hiệu năng |
| `arena`, Phòng tập | nhân vật, clip hoặc chiêu, đối thủ, sân thử | sân thử, bảng đọc nhỏ, nút "Điều khiển trực tiếp" | công tắc hit-stop và rung máy quay | Hiệu năng |

- Cây mục, danh sách clip và danh sách chiêu luôn có trong DOM ở cả năm workspace (ẩn khi không dùng), vì bài kiểm tra đếm `.st-item`, `.st-clip`, `.st-fx` mà không mở ngăn. Rail và thanh trên giống nhau ở mọi workspace. Khi bật "Điều khiển trực tiếp", browser, inspector và dock thu lại; thanh trên có `#mute` vẫn hiện. Trước L4, phòng và nguồn của thư viện chỉ vào được qua `__studio.vfx`. Chưa làm trong v2: workspace "Kiểm định" và "Tài sản", tab "Nhật ký", trang "Cài đặt", khung video tham chiếu.
- **Một theme tối trung tính** (xám có R=G=B để không ám màu cạnh hình; một màu nhấn). Nền: `--surface-0` #141414 (rail, status), `--surface-1` #1c1c1c (bảng), `--surface-2` #252525 (ô nhập, đầu bảng), `--surface-3` #303030 (hàng đang chọn); `--border` #383838 chỉ để trang trí. Tương phản đã tính trên surface-1: `--text` #ededed 14,56:1; `--text-muted` #a6a6a6 7,00 (5,42 trên surface-3); `--accent` #6b9eff 6,46; `--border-strong` #8c8c8c 5,07 (3,92 trên surface-3); `--focus` #8ab4ff 8,16, viền 2 px; nguy hiểm #ff8266 7,01; chữ trắng trên `--accent-fill` #2b62ea 5,20. `--text-disabled` #737373 chỉ đạt 3,59 nên chỉ dùng cho điều khiển bị khóa. Vạch trên surface-2: trúng đòn #ff8a3d 6,54; vung #4cc2ff 7,64; cắt máy #b4b4b4 7,39; hit-stop #ff5c8a 5,22; hủy đòn #3ddc84 8,59; ghi chú #ff4d6a 4,76. Ngưỡng: chữ từ 4,5:1, viền điều khiển và vạch từ 3:1. Khoảng cách 2, 4, 6, 8, 12, 16, 24, 32 px; điều khiển cao 24, 28, 32 px; chuyển động 80 đến 160 ms, về 0 khi `prefers-reduced-motion` và khi đang đo.
- **Chữ và biểu tượng.** Font hệ thống, đủ dấu tiếng Việt, không tải font: `"Segoe UI Variable Text", "Segoe UI", system-ui, "Noto Sans", Arial, sans-serif`; mono `"Cascadia Mono", Consolas, monospace` chỉ cho tên mã. Cỡ chữ và dòng: 12/16, 13/18 (gốc), 14/20, 16/22, 20/26; nhỏ nhất 12 px; nhãn tiếng Việt không viết hoa toàn bộ, không giãn chữ; số đọc dùng `tabular-nums`. Biểu tượng: tập con Lucide (ISC) nhúng trong `src/studio/ui/icons.ts`, cộng vài biểu tượng tự vẽ (hit-stop, hủy đòn, tại chỗ, blendshape, trọng số, điểm gắn); nút chỉ có biểu tượng phải có `aria-label`.
- **Bộ thành phần và lệnh.** Tệp trong `src/studio/ui/`, mỗi tệp vào cùng commit với nơi dùng đầu tiên (luật của `tools/test/deadcode.mjs`): `dom.ts`, `store.ts`, `commands.ts`, `keymap.ts`, `icons.ts`, `dialog.ts`, `tasks.ts`, `progress.ts`, `shell.ts`, `splitter.ts`, `tabs.ts`, `table.ts`, `lanes.ts`, `field.ts`, `history.ts`, `palette.ts`; `ui/thumbgrid.ts` và `LabHost` thuộc miền VFX. Mọi thao tác là một lệnh `{ id, title, group, run, enabled, keys?, scope? }`; nút mang `data-cmd`; phím, bảng lệnh và `__studio.commands.run(id)` gọi cùng một hàm.
- **Hoàn tác, xác nhận, việc dài, trạng thái.** `history.ts` sâu 100 bước, một lần kéo thanh trượt là một mục. Việc xóa hoàn lại được thì chạy ngay và hiện thông báo có nút "Hoàn tác" trong 8 giây; chỉ việc không hoàn lại được (ghi đè mốc) mới mở hộp thoại; không dùng `prompt()`, `confirm()`. `tasks.ts` giữ `{ id, label, done, total, cancel() }`; thanh `role=progressbar` có số n trên N và nút "Dừng"; nút khác bị khóa kèm lý do. Mỗi bảng mang `data-state="loading|empty|error|ready"`: trống thì một câu và một nút; lỗi thì thông báo, "Thử lại" và chi tiết sao chép được. Màn chờ là khung tĩnh trong `index.html`, chữ "Đang tải Studio…".
```ts
interface StudioState { v: 2; ws: WorkspaceId; item: string; arena: ArenaId; clip?: string; t?: number; fps?: number; fx?: string; step?: number; seed?: number; // giây là chuẩn; step là bước 1/60 s
  src?: string; outcome?: string; cancelAt?: number; layers?: string[]; speed: number; loop: boolean; still: boolean; shot: Shot; cam: [yaw: number, pitch: number, zoom: number]; pal: string; bloom: boolean; q: string; dummy: boolean; tab?: string; dock?: string; held?: Record<string, number | number[] | string> }
interface StudioApi { version: "2.0.0"; commands: { list(): CommandInfo[]; has(id: string): boolean; run(id: string, args?: unknown): Promise<unknown> }; ui: { show(id: string): Promise<void>; list(): string[]; viewport(): DOMRect };
  history: { undo(): boolean; redo(): boolean }; tasks: { list(): TaskInfo[]; cancel(id: string): void }; snapshot(): StudioState; restore(s: StudioState): Promise<{ applied: string[]; skipped: string[] }>; link(s?: StudioState): string } // cộng mọi thành viên v1
```
- **Hợp đồng cho agent.** `commands` và `ui` có từ L1, `tasks` từ L3, `history` từ L6, `snapshot`, `restore`, `link` từ L7; `src`, `outcome`, `cancelAt`, `layers` dành cho nguồn thư viện (miền VFX nối). Liên kết sâu có dạng `/?ws=vfx&item=rin&fx=E&step=30&arena=neutral-grid`; ghi chú và mốc lưu cùng đối tượng này; URL chỉ đổi bằng `replaceState` khi có thay đổi rời rạc. Thành viên v1 (`choose`, `shot`, `backdrop`, `fx`, `dummy`, `spin`, `weapon`, `notes`, `tl`, `safe`, `now`, `looped`, `perf`, `rig`, `motion`, `shader`, `replay`, `compare`, `lens`, `tip`, `view`, `state`) được khóa trong `tests/contracts/studio-api-v1.json`; `choose()` không bao giờ tải lại trang. Id cho `ui.show`: `ws:<id>`, `tab:<id>`, `dock:<id>`, `panel:<id>`. Hook mới trên DOM: `data-ui` (`rail`, `top`, `browser`, `viewport`, `transport`, `inspector`, `dock`, `status`), `data-cmd`, `data-state`, `data-open`.
- **Tiếp cận (WCAG 2.2 AA).** Nút chỉ có biểu tượng đều có tên; vai trò đúng (`tablist`, `tree`, `dialog`, `separator`, `progressbar`, `<th scope>`); vạch và trạng thái không chỉ phân biệt bằng màu; mọi lệnh làm được bằng bàn phím, mọi thao tác kéo có đường phím hoặc ô số; trong danh sách, cây và tab thì mũi tên di chuyển, `Space` bấm nút đang có tiêu điểm chứ không phát hay dừng; không bẫy tiêu điểm, `Tab` được trả lại; phím tắt một ký tự tắt được; vòng focus ở mọi nơi; mục tiêu bấm từ 24x24 px; `lang="vi"`, tên tiếng Anh dài mang `lang="en"`; thông báo `role=status`, lỗi `role=alert`; dùng được ở 1024x768 và ở mức phóng 200%; "Giảm chớp" bấm được trong Studio.
- **Giá trị theo khung hình (R2, luật cứng).** `uProgress`, thời gian của dòng thời gian và số đo hiệu năng được ghi thẳng vào uniform hoặc vào một nút chữ cố định từ vòng lặp khung hình; chúng không bao giờ làm vẽ lại danh sách hay bảng. `store.ts` gộp mọi hiệu ứng DOM thành nhiều nhất một lần ghi mỗi rAF và chỉ ghi khi chuỗi hiển thị đổi. Nếu sau này dùng framework, luật này áp dụng nguyên vẹn cho nó.
- **Cách đo.** Cổng cứng: số bản ghi mutation, số vi phạm axe, số chương trình shader, grep và lệnh kiểm tra. Thời gian khung hình và thời gian style, layout chỉ ghi lại và so A/B/A/B với bản build trước; tính là lùi khi cả hai cặp cùng chậm hơn 10% và hơn 0,3 ms. Tiêu chí cũ kiểu "`/` là game" được đọc lại thành: không có yêu cầu nào tới thư viện hay tệp vendor trước khi mở Thư viện VFX, và không có dưới `?qa`. Bài `tests/studio-ui.mjs` dùng cổng 14261 và luôn nhận thư mục build làm tham số. Mỗi commit chạy `npx tsc --noEmit`, `node tools/test/deadcode.mjs`, `node tools/test/docs.mjs` và phần kiểm tra của vòng; cổng đầy đủ chạy một lần cuối vòng.

| Phạm vi phím | Phím (theo R5; trong ngoặc là vòng thêm lệnh nếu không phải L1) |
|---|---|
| Toàn cục, ngoài điều khiển trực tiếp | `Space` phát hoặc dừng · `R` phát lại clip hoặc chiêu đang chọn · `1` `2` `3` đổi sân thử (A1) · `N` ghi chú · `P` chụp ảnh (A5) · `Ctrl+K` bảng lệnh (L7) · `?` hướng dẫn · `M` tắt tiếng · `C` bảng màu kế · `Esc` đóng lớp nổi |
| Thời gian, khi tiêu điểm ở viewport | `←` `→` một frame · `[` `]` hoặc `,` `.` tua 10 frame · `Home` `End` frame đầu, frame cuối · `PageUp` `PageDown` clip trước, clip sau · `Ctrl+←` `Ctrl+→` mốc trước, mốc sau (L5) |
| Bảng và sửa | `F6` vùng kế · `Ctrl+\` ẩn hoặc hiện mọi bảng (L4) · `Alt+1` đến `Alt+5` đổi workspace (L4) · `Ctrl+Z`, `Ctrl+Shift+Z` hoàn tác, làm lại (L6) |
| Chỉ khi điều khiển trực tiếp trong Phòng tập | `W` `A` `S` `D`, `Shift`, `E` `Q` `F`, `R` (chiêu cuối), chuột đánh, `Tab` khóa mục tiêu, `T` `I` `X` `B` `4` `V`; `Esc` hoặc nút "Thoát điều khiển" trả lại bàn phím và chuột |

| Hook | Selector và vòng xử lý |
|---|---|
| Giữ nguyên | `#studio`, `canvas[data-ready]`, `.st-item[data-item]`, `.st-tree`, `.st-fx[data-fx]`, `.st-fxrow`, `[data-slow]`, `[data-loop]`, `.st-clip[data-clip]`, `.st-clipgroup`, `.st-timeline [data-act]` (`play`, `loop`, `still`), `.st-scrub`, `.st-tl-time`, `.st-tl-hit`, `.st-tl-cut`, `.st-tl-mark`, `[data-act]` (`dummy`, `again`, `spin`), `[data-shot]`, `.st-note textarea`, `[data-filter]`, `.st-notecard[data-note]`, `.st-reply`, `.st-notegroup`, `.st-guide`, `#help`, `#mute`, `#theme span`, `.lab-now dd`, `.lab-table tr`; lớp `.on` vẫn được ghi cạnh `aria-*` |
| Bí danh tới L8 | `[data-tab]`, `[data-lab]` (mới: `[data-ui="tab:…"]`, `[data-ui="dock:…"]`); `#studio .st-body` (mới: `[data-ui="inspector"][data-open]`); `__studio.safe` (mới: `__studio.ui.viewport()`) |
| Đổi | phím `1` `2` chọn nhân vật và `]` sang cảnh kế (`tests/studio.mjs:224-228, 346-354`): L1 · `Esc` đóng ngăn, ngăn mở đẩy nhân vật, bố cục 1024 và 1920 (`tests/studio.mjs:394, 414-418, 434-443`): L4 · số frame (`tests/studio.mjs:256, 258, 364, 375`): L5 · đúng 4 bước mốc (`tests/studio-lab.mjs:311`): L7 · `[data-backdrop]`: A1 |

| Thuật ngữ | Danh sách |
|---|---|
| Giữ tiếng Anh: danh từ kỹ thuật mà bạn, tên tệp và công cụ dựng hình vẫn dùng nguyên; tên chiêu chưa có tên Việt được duyệt | VFX, Shader, Uniform, Rig, Blendshape, Bloom, Hit-stop, Cutscene, Clip, frame, FPS, LOD, GLB, Preset, JSON; tên bảng màu (Havoc, Glacio, Spectro); Stringblade, Echo Slam; Qingxiao, Suhsin, Tacet Construct |
| Dịch: mọi động từ và danh từ giao diện thông thường (nhãn viết hoa chữ đầu câu) | workspace: không gian làm việc · browser: danh mục · inspector: thuộc tính · dock: bảng dưới · timeline: dòng thời gian · command palette: bảng lệnh · baseline: mốc · draw call: lệnh vẽ · skeleton: khung xương · socket: điểm gắn · weight: trọng số · arena: sân thử · target dummy: hình nộm · loop: lặp · in place: tại chỗ · reduce flash: giảm chớp · undo, redo: hoàn tác, làm lại · library room: phòng thử · dossier: hồ sơ |

### L0 · Số đo gốc, helper kiểm thử chung, ba hướng vỏ
**Mục tiêu:** Đo giao diện hôm nay để các vòng sau có số so sánh, tách bài kiểm tra khỏi các nút điều hướng, và lấy lựa chọn hướng hình ảnh của bạn. Vòng này không sửa `src/`.
**Việc làm:**
- Thêm `tests/lib/studio-page.mjs`: `open(url, w, h)` (headless, `--mute-audio`, thư mục ghi chú tạm như `tests/studio.mjs:12-14`), `show(page, id)` và `has(page, id)` (gọi `__studio.ui` khi đã có; chưa có thì dùng `[data-tab]`, `[data-lab]` cũ), `metrics()` qua CDP `Performance.getMetrics`, bộ đếm `MutationObserver` trên `#studio`.
- Chuyển `tab()` ở `tests/studio.mjs:103` và 17 dòng đọc hoặc bấm `[data-tab]`, `[data-lab]` trong `tests/studio-lab.mjs` (từ dòng 36 đến 319) sang helper. Từ đây mỗi vòng chỉ sửa phần kiểm tra của mình (R9).
- Thêm `tests/studio-ui.mjs` (cổng 14261; bắt buộc có tham số thư mục build, không mặc định `dist/`). Phần `baseline` ghi `work/<name>/studio-ui.json`: khung các vùng ở 1024x768, 1366x768, 1920x1080, 2560x1080; số phần tử không có kiểu focus, không có tên, chữ dưới 4,5:1, mục tiêu bấm dưới 24 px; số bản ghi mutation và số CDP mỗi giây khi phát `E` của Rin, `R` của Qingxiao, clip `A1` lặp, với ngăn Hiệu năng mở và đóng.
- Thêm dòng `studio-ui` vào bảng cổng của kế hoạch và vào vòng `for` ở `tools/test/suite.sh:40`.
- Skill: `huashu-design` dựng ba hướng vỏ tĩnh trong `work/studio-ui/mock/` (ngoài git), chụp mỗi hướng ở 1366x768 và 1920x1080, gửi bạn. `ui-ux-pro-max` (`--design-system`, `--domain color`, `--domain typography`) soát chéo bảng token, kết quả để ở `work/studio-ui/`. `design-taste-frontend` chỉ mượn nguyên tắc để soát mock, không chạy cổng kiểm của nó (đó là luật cho trang web công ty). Nếu bạn bật plugin Design: `design-critique` soát sáu ảnh.
**File chính:** `tests/lib/studio-page.mjs`; `tests/studio-ui.mjs`; `tests/studio.mjs`; `tests/studio-lab.mjs`; `tools/test/suite.sh`; `STUDIO_LOOP_LOG.md`
**Đạt khi:**
- `git diff --stat -- src` rỗng; `node tests/studio-ui.mjs work/<name> baseline` qua; cổng đầy đủ xanh và có bước `studio-ui`.
- `studio-ui.json` có đủ số cho 4 cỡ màn hình và 3 chiêu. Chạy hai lần, số bản ghi mutation mỗi giây lệch dưới 10%; nếu lệch hơn, log ghi rõ chỉ số đó chưa đủ ổn để làm cổng.
- `grep -c "data-tab\|data-lab" tests/studio.mjs` cho 0; ở `tests/studio-lab.mjs` chỉ còn dòng 261 và 265 (phần `battle`, G5 sửa).
- `node tests/studio-ui.mjs` không có tham số thì thoát mã 2 và in cách dùng.
- Sáu ảnh mock đã gửi; hướng bạn chọn và danh sách plugin đã bật có trong `STUDIO_LOOP_LOG.md`.
**Rủi ro:**
- Thời gian khung hình nhiễu khi máy bận: chỉ ghi, không làm cổng; đậu ngăn Browser ở trang tĩnh trước khi đo.
- `tests/fixtures/` và `notes/studio/` đang có việc dở của phiên khác: không ghi, không commit.
**Cần bạn duyệt:** chọn một trong ba hướng vỏ; trả lời Q7 (bật plugin nào trong: frontend-design, Design, VectorLab UI/UX Skills, UI/UX Behaves, A11y Enforcer).

### L1 · Lệnh, bảng phím và hợp đồng `__studio` v2
**Mục tiêu:** Mọi thao tác thành một lệnh gọi được từ nút, phím và `__studio.commands`; một bảng phím có phạm vi theo R5, dựng trên cờ chế độ mà G5 đã tạo. Hình ảnh không đổi.
**Việc làm:**
- Commit đầu, trước mọi việc lọc phím: thêm `src/studio/ui/commands.ts`, `src/studio/ui/keymap.ts` và đăng ký `audio.mute` (`M`), `palette.next` (`C`) trên listener capture của keymap. Hai lệnh bấm `#mute` và `#theme` như `src/main.ts:1184-1185` đang làm.
- Chuyển ba listener capture (`src/studio/studio.ts:262-302`, `src/studio/timeline.ts:192-214`, `src/studio/notes.ts:391-402`) vào keymap với phạm vi `global`, `viewport`, `list`, `text`, `captured`; phạm vi `captured` đọc cờ ở `src/studio/arenas/mode.ts`. Không thêm lớp chặn phím thứ hai trên `document`; cổng chặn phím đánh là của G5.
- Gán phím theo R5: bỏ chọn nhân vật bằng `1` `2` (`SQUAD`, `studio.ts:117, 294-300`); `R` là lệnh `play.replay`; thêm `Home`, `End`; `[` `]` và `,` `.` tua 10 frame; `PageUp`, `PageDown` thay `[` `]` để sang clip trước, sau. `1` `2` `3` để trống cho A1, `P` cho A5, `Ctrl+K` cho L7.
- `Space` chỉ phát hoặc dừng khi tiêu điểm ở `body` hoặc viewport; bấm chuột vào nút transport trả tiêu điểm về viewport. Nếu `Tab` còn bị `preventDefault` ở `src/main.ts:1139` thì dời dòng đó ra sau cổng chế độ của G5 (một dòng, chỉ khi `git diff --quiet -- src/main.ts`).
- Thêm `src/studio/api.ts` (`StudioApi`, `version`), `__studio.commands`, `__studio.ui.show` và `list`; đăng ký mọi thao tác đang có trong `studio.ts`, `timeline.ts`, `notes.ts`, `perf.ts`, `motion.ts`, `shaderlab.ts`, `compare.ts`, `rig.ts`; nút mang `data-cmd`. Đưa `#display` (`index.html:81-84`, chứa `#reduceFlash`) vào ngăn Cảnh bằng `move()`.
- Kiểm thử: thêm `tests/contracts/studio-api-v1.json`; viết lại `tests/studio.mjs:224-228` (phím `]`) và `346-354` (phím `1` `2`); mở rộng bài rò phím duy nhất trong `tests/practice.mjs` của G5, không viết bản thứ hai. `src/studio/guide.ts` và bảng phím trong `docs/studio.md` đổi cùng commit.
- Skill: `ui-ux-pro-max --domain ux` làm danh sách soát bàn phím. Nếu bật: UI/UX Behaves và VectorLab `keyboard` soát tiêu điểm và phím.
**File chính:** `src/studio/api.ts`; `src/studio/ui/commands.ts`; `src/studio/ui/keymap.ts`; `src/studio/studio.ts`; `src/studio/timeline.ts`; `src/studio/notes.ts`; `src/studio/guide.ts`; `tests/practice.mjs`; `tests/studio.mjs`; `tests/studio-ui.mjs`; `docs/studio.md`
**Đạt khi:**
- `node tests/studio-ui.mjs work/<name> keys` qua: 0 thành viên v1 thiếu so với `studio-api-v1.json`; 0 nút nhìn thấy trong `#studio` thiếu `data-cmd` hoặc trỏ tới lệnh không có (trừ danh sách cho phép các nút game còn được chuyển vào theo id). Số lệnh ghi vào log.
- `M` đổi `vesper_audio_mix_v1.muted` và trạng thái `#mute` khi tiêu điểm ở `body`, ở một danh sách và ở viewport; `C` đi hết 3 bảng màu (`tests/studio.mjs:412`).
- Ngoài điều khiển trực tiếp: E, Q, F, Shift, T, I, X, B, 4, V, Tab, W, A, S, D không đổi `__studio.state().pos` (lệch dưới 0,001), `canvas.dataset.scene`, `__studio.now().name`; `1` `2` `3` không đổi `__studio.state().item`; `R` phát lại đúng clip hoặc chiêu đang chọn. Trong điều khiển trực tiếp, `R` là chiêu cuối.
- Một vòng `Tab` đi qua ít nhất 20 phần tử khác nhau rồi về điểm đầu; `Shift+Tab` đi ngược.
- `Space` khi tiêu điểm bàn phím ở `[data-act="loop"]` bật tắt lặp và không đổi `__studio.tl.stopped`; `#reduceFlash` nhìn thấy trong Studio và là lệnh `scene.reduceFlash`.
**Rủi ro:**
- `studio.ts`, `timeline.ts` là CRLF: sửa theo byte, giữ kiểu xuống dòng. `deadcode.mjs` cấm export chưa dùng trong ba tệp mới.
- `guide.ts:23` đang ghi "E Q F R Shift: bấm chiêu như trong game"; R5 bỏ điều đó ngoài Phòng tập: log phải nói rõ. G6 phải giữ `#display` khi dọn `index.html`.

### L2 · Token, một theme tối trung tính, vòng focus, biểu tượng, lần vẽ đầu
**Mục tiêu:** Thay màu và cỡ chữ viết cứng bằng token của một theme tối trung tính, cho mọi điều khiển một vòng focus, thay ký tự mơ hồ bằng biểu tượng. Vòng này sở hữu lần vẽ đầu của `index.html` (sau G6, gốc `/` đã là Studio). Bố cục chưa đổi.
**Việc làm:**
- Thêm `src/studio/styles/tokens.css`, `base.css`, `first.css`. `index.html` nạp `first.css` bằng `<link rel="stylesheet">` (chặn render; chỉ có token và khung chờ). `index.html` không có script nội tuyến nào.
- `index.html`: `<html lang="vi">`; `#loading` thành khung chờ tĩnh (dải rail, thanh trên, nền `--surface-0`, chữ "Đang tải Studio…"); thêm `<header data-ui="top">` chứa sẵn `#mute` và `#help`, đặt ở góc trên phải như hôm nay cho tới L4.
- Thay mọi mã màu hex trong `studio.css` (85 dòng) và `lab.css` (7 dòng) bằng token; xóa khối đổi màu theo nền (`studio.css:51-56`) và màu sáng của hộp thoại; xóa bốn `backdrop-filter` (`studio.css:95, 129, 149, 654`); nâng 15 chỗ cỡ chữ 10 và 11 px lên 12; bỏ viết hoa và giãn chữ trên nhãn tiếng Việt.
- Thêm `:focus-visible` (viền 2 px `--focus`, khe 1 px) cho nút, ô nhập, select, summary, range, hàng cây; `prefers-reduced-motion` đưa chuyển động về 0 ms.
- Thêm `src/studio/ui/icons.ts`, thay ký tự ở `timeline.ts:84-95, 228`, `studio.ts:334, 379-380, 458, 725`, `rig.ts:257, 313`, `shaderlab.ts:240`; nút phát và nút tới một frame dùng hai biểu tượng khác nhau. Thêm `LICENSES/lucide.txt` (ISC, kèm ghi chú MIT của Feather).
- Thêm `axe-core` (devDependency ghim phiên bản, nạp từ `node_modules`) và phần `tokens` của `tests/studio-ui.mjs`.
- Skill: `ui-ux-pro-max --domain color` và `--domain typography` soát chéo. Nếu bật: `design-system` (plugin Design) kiểm bảng token; A11y Enforcer hoặc `accessibility-review` soát tương phản.
**File chính:** `index.html`; `src/studio/styles/tokens.css`; `src/studio/styles/base.css`; `src/studio/styles/first.css`; `src/studio/studio.css`; `src/studio/lab.css`; `src/studio/ui/icons.ts`; `package.json`; `tests/studio-ui.mjs`
**Đạt khi:**
- `node tests/studio-ui.mjs work/<name> tokens` qua. `grep` thấy 0 mã hex và 0 `backdrop-filter` trong `studio.css`, `lab.css`.
- axe luật `color-contrast`: 0 vi phạm và 0 kết quả "incomplete" trong `#studio`, với từng ngăn trong sáu ngăn mở, trên cả ba sân thử. Viền điều khiển, vòng focus và sáu loại vạch đạt từ 3:1.
- 100% phần tử nhận tiêu điểm có viền từ 2 px khi tới bằng `Tab`; cỡ chữ tính được nhỏ nhất trong `#studio` là 12 px.
- `index.html` trong bản build có `<html lang="vi">`, chữ "Đang tải Studio…" và 0 thẻ `<script>` không có `src`; tệp CSS của `first.css` không quá 6 KB và tên tệp sinh ra không khớp mẫu `studio-*` mà `tests/studio.mjs:40` đếm.
- Chuỗi thử "Ễ Ộ Ử ặ ằ ỡ Huyết Nhật" trong nút cao 24 px và trong ô bảng: hộp bao của chữ (đo bằng Range) nằm trọn trong hộp nội dung.
- `#mute` có biểu tượng và nhìn thấy trước khi chunk studio tải xong.
**Rủi ro:**
- `studio.css` có kiểu xuống dòng lẫn lộn, `index.html` và `package.json` là CRLF: không chuẩn hóa tệp.
- Mọi ảnh chụp đổi vì bỏ kiểu đổi màu theo nền: gửi cặp ảnh trước và sau. Hướng bạn chọn ở L0 có thể đổi giá trị token; ngưỡng tương phản giữ nguyên.

### Bổ sung 2026-12-19 · Phong cách shadcn/ui, dựng bằng DOM thuần

Bạn chọn dùng shadcn/ui làm chuẩn giao diện cho Studio nhưng giữ luật "không thêm framework" (mục 3). Nghĩa là lấy token, hình dáng, khoảng cách và hành vi bàn phím của shadcn/ui (dựa trên Radix và mẫu WAI-ARIA), dựng lại bằng hàm DOM `h()` và store tín hiệu của L3. Không thêm React, Tailwind hay Radix vào `package.json`.

**Token (L2).** `src/studio/styles/tokens.css` dùng đúng tên biến của shadcn/ui: `--background`, `--foreground`, `--card`, `--popover`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive` (mỗi biến có cặp `-foreground`), `--border`, `--input`, `--ring`, `--radius` 0.5rem. Giá trị lấy từ theme "neutral" bản tối của shadcn/ui v4 (oklch), đặt trên `:root` vì Studio chỉ có một theme tối. Token riêng của Studio mang tiền tố `--st-` và suy ra từ các biến trên. Vòng focus dùng `--ring`.

**Bộ thành phần (L3 mở rộng thành L3a và L3b).**
- **L3a, chạy ngay:** chỉ thêm file mới trong `src/studio/ui/` và một trang mẫu. Mỗi thành phần là một hàm trả về phần tử DOM và một vài hàm điều khiển, không vẽ lại theo khung hình:

| shadcn/ui | Studio (`src/studio/ui/`) | Hành vi bàn phím phải có |
|---|---|---|
| Button (default, secondary, outline, ghost, destructive, link; size sm, default, icon) | `button.ts` | Enter, Space |
| Input, Textarea, Label | `field.ts` | nhãn gắn `for`, lỗi có `aria-invalid` |
| Select | `select.ts` (dựa trên `<select>` gốc, kiểu shadcn) | như `<select>` gốc |
| Slider | `slider.ts` (dựa trên `<input type=range>`) | mũi tên, PageUp/PageDown, Home/End |
| Switch, Checkbox, Toggle, Toggle Group | `toggle.ts` | Space; Toggle Group dùng roving tabindex |
| Tabs | `tabs.ts` | mũi tên trái phải, Home/End, `aria-selected` |
| Tooltip | `tooltip.ts` | hiện khi focus, Esc đóng, trễ 300 ms |
| Dialog, Alert Dialog, Sheet | `dialog.ts` (đã có trong L3) | bẫy tiêu điểm, Esc, trả tiêu điểm |
| Dropdown Menu, Context Menu | `menu.ts` | mũi tên, Enter, Esc, gõ chữ để nhảy |
| Command | `command.ts` (L7 dùng cho `Ctrl+K`) | lọc khi gõ, mũi tên, Enter |
| Toast (Sonner) | mở rộng `src/studio/toast.ts` | `role=status`, lỗi `role=alert` |
| Badge, Card, Separator, Kbd, Skeleton, Scroll Area, Progress | `bits.ts` | không có |
| Resizable | `resizable.ts` (L4 dùng cho vỏ) | mũi tên trên thanh chia, `aria-valuenow` |

  Thêm `src/studio/ui/ui.css` (chỉ dùng token, không mã màu hex), trang mẫu "Bộ thành phần" mở bằng `__studio.ui.kit()` (nạp động, không vào chunk tải đầu), `LICENSES/shadcn-ui.txt` (MIT) và `tests/studio-kit.mjs`: mỗi thành phần có kiểm bàn phím, 0 lỗi axe ở mức serious trở lên, ảnh mốc ở 1366x768.
- **L3b, sau khi L1 và L2 vào main:** việc cũ của L3 (bỏ sáu hàm `el`, thay `prompt()` và `confirm()`, bỏ `setInterval`, tách `sync()` của timeline) dùng các thành phần trên. Mọi nút của Studio đổi sang `button.ts`; mọi thanh trượt sang `slider.ts`.

**Các vòng sau dùng bộ này.** L4 dựng vỏ bằng `resizable.ts` và `tabs.ts`; L5 dùng `tabs.ts`, `badge` và `kbd`; L6 dùng `field.ts`, `select.ts`, `slider.ts`, `toggle.ts`; L7 dùng `command.ts` và `menu.ts`; bốn xưởng (A2–A5) và thư viện VFX (V4–V9) không tự viết điều khiển riêng.

**Luật giữ nguyên.** Giá trị theo khung hình vẫn ghi thẳng vào nút chữ (R2); thành phần không đăng ký vòng lặp khung hình. JS tải đầu của L3a tăng không quá 6 KB vì trang mẫu nạp động. Cổng đếm DOM thay đổi của L0 không được tăng.

### L3 · Bộ thành phần I: một helper DOM, store tín hiệu, hộp thoại, thông báo, tiến độ
**Mục tiêu:** Bỏ các helper chép lại, mọi vòng hỏi định kỳ, mọi `prompt()` và `confirm()`, và mọi lần ghi DOM theo khung hình không cần thiết (luật R2). Việc dài có tiến độ và nút dừng.
**Việc làm:**
- Thêm `src/studio/ui/dom.ts` (`h()`, `keyed()`); xóa sáu định nghĩa `el` (`studio.ts:140`, `timeline.ts:42`, `notes.ts:58`, `tree.ts:11`, `guide.ts:47`, `words.ts:4`); đổi 57 lời gọi `createElement` trong `perf.ts`, `rig.ts`, `motion.ts`, `shaderlab.ts`, `compare.ts` sang `h()`, mỗi tệp một commit.
- Thêm `src/studio/ui/store.ts` (signal, computed, effect; hiệu ứng DOM gộp về một lần mỗi rAF). Thay ba `setInterval` (`perf.ts:164`, `rig.ts:330`, `compare.ts:175`) bằng effect; số đo trực tiếp là các nút chữ cố định, chỉ ghi khi chuỗi đổi.
- Tách `sync()` ở `timeline.ts:216-237`: mỗi khung hình chỉ ghi giá trị thanh tua và ô thời gian, và chỉ khi frame làm tròn đổi; phần còn lại chạy khi trạng thái đổi.
- Thêm `src/studio/ui/dialog.ts` (bẫy tiêu điểm, `Esc`, trả tiêu điểm) cho thẻ hướng dẫn (`guide.ts`), khung ghi chú (`notes.ts:162`), "Chưa được" (`notes.ts:345`), "Lưu preset" (`shaderlab.ts:174`); thay `confirm()` ở `shaderlab.ts:201` bằng một nút xóa preset nhìn thấy được.
- Mở rộng `src/studio/toast.ts`: hàng đợi tối đa 3, nút hành động, `role=status` (lỗi là `role=alert`). Thêm `src/studio/ui/tasks.ts`, `progress.ts`; nối "Đo tất cả" (`measureAll`, `studio.ts:654`), "Quét tất cả" (`motion.ts:183`) và ba nút của So sánh, kiểm `AbortSignal` giữa các mục.
- Skill: `ui-ux-pro-max --domain ux` cho trạng thái tải, trống, lỗi. Nếu bật: `ux-copy` (plugin Design) soát câu chữ tiếng Việt; VectorLab `loaders`, `empty-states`.
**File chính:** `src/studio/ui/dom.ts`; `src/studio/ui/store.ts`; `src/studio/ui/dialog.ts`; `src/studio/ui/tasks.ts`; `src/studio/ui/progress.ts`; `src/studio/toast.ts`; `src/studio/timeline.ts`; `src/studio/perf.ts`; `tests/studio-ui.mjs`
**Đạt khi:**
- `node tests/studio-ui.mjs work/<name> kit` qua. `grep -rcE "setInterval|\bprompt\(|\bconfirm\(" src/studio` cho tổng 0 (hôm nay 6); trong `src/studio` chỉ còn một định nghĩa helper tạo phần tử.
- Dừng và để yên 3 giây: 0 bản ghi mutation trong `#studio`.
- Phát lặp clip `A1` của Rin khi Hiệu năng đang hiện: 0 bản ghi `childList` mỗi giây; tổng bản ghi mỗi giây không quá 90 (60 lần ô thời gian, cộng 7 ô số đo mỗi ô 4 lần) và thấp hơn số của L0.
- Mỗi hộp thoại: `role=dialog`, `aria-modal`, có nhãn; 10 lần `Tab` không ra ngoài; `Esc` đóng; tiêu điểm về nút đã mở.
- "Đo tất cả" hiện `role=progressbar` với `aria-valuenow` đi từ 1 đến N; "Dừng" kết thúc trong một chiêu cộng 0,5 giây; `__studio.perf.all()` không bị dừng vẫn trả đủ N bản ghi (`tests/studio-lab.mjs:45-48`).
- Thời gian style và layout mỗi giây phát: ghi lại và so với L0, không làm cổng.
**Rủi ro:**
- Bài kiểm tra bám `.st-note textarea`, việc `.st-note` rời DOM và `.st-guide`: giữ các lớp đó trên gốc hộp thoại mới.
- Store không được cấp phát theo khung hình: tín hiệu theo khung hình chỉ là số.

### L4 · Vỏ gắn cố định, giai đoạn A, năm workspace
**Mục tiêu:** Chuyển từ các lớp phủ đặt tuyệt đối sang lưới có rail, browser, viewport, transport, inspector, dock, status; kéo cỡ và thu gọn được. Canvas vẫn phủ cả cửa sổ bên dưới. Năm workspace của R3 có mặt trên rail.
**Việc làm:**
- Thêm `src/studio/ui/shell.ts`, `splitter.ts`, `tabs.ts` và `src/studio/styles/shell.css`; dựng các vùng trong `mount()` thay khối vỏ ở `studio.ts:305-463`; `shell.ts` nhận `header[data-ui="top"]` có sẵn làm thanh trên (đường dẫn mục, nút Ghi chú kèm số, `#mute`, `#help`).
- Thay `fit()` (`studio.ts:538-547`) bằng một `ResizeObserver` trên ô viewport, ghi `safe` (lùi vào 12 px) và các biến CSS `--vp-*`; bảng đọc nhỏ của Phòng tập nằm trong các biến đó.
- Xếp lại nội dung: cây mục, danh sách clip, danh sách chiêu vào browser và luôn có trong DOM; Rig vào inspector của `character`, Shader vào inspector của `vfx`; Hiệu năng, Chuyển động, So sánh thành tab dock; "Cảnh" thành lớp nổi trên hàng transport; "Âm thanh" thành lớp nổi cạnh `#mute`; Ghi chú là tab inspector ở mọi workspace; dòng gợi ý `.st-hints` xuống thanh status. Mở mặc định `animation`; `?practice` mở `arena`; `library` hiện trạng thái trống nói rõ V2 đến V4 sẽ thêm.
- Xóa các luật đặt tuyệt đối, hai `@media` (`studio.css:681, 696`) và luật `translate` (`studio.css:713-715`); thêm các mốc cỡ màn hình và lưu bố cục. `Esc` chỉ đóng lớp nổi; khi không còn lớp nổi và đang điều khiển trực tiếp thì trả điều khiển.
- Viết lại `tests/studio.mjs:394` (`Esc`), `414-418` (ngăn mở, chữ tiếng Anh), `434-443` (bố cục) thành kiểm tra lưới; thêm phần `shell` ở bốn cỡ màn hình và bộ đếm yêu cầu trong helper (V3 nối mẫu đường dẫn của thư viện).
- Skill: `design-taste-frontend` chỉ mượn nguyên tắc (một hệ thống, mép đều) để soát ảnh chụp; `ui-ux-pro-max --domain ux` soát điều hướng. Nếu bật: `frontend-design` cho bố cục, `design-critique` soát ảnh, VectorLab `spacing`.
**File chính:** `src/studio/ui/shell.ts`; `src/studio/ui/splitter.ts`; `src/studio/ui/tabs.ts`; `src/studio/styles/shell.css`; `src/studio/studio.ts`; `src/studio/studio.css`; `tests/studio.mjs`; `tests/studio-ui.mjs`; `docs/studio.md`
**Đạt khi:**
- `node tests/studio-ui.mjs work/<name> shell` qua ở 1024x768, 1366x768, 1920x1080, 2560x1080: các vùng chồng nhau 0 px², phủ kín cửa sổ, cỡ khớp bảng mặc định trong 1 px, viewport từ 560x360, trang không cuộn, không nhãn rail nào bị cắt.
- `__studio.safe` bằng khung viewport lùi 12 px (lệch tối đa 1 px); kiểm tra đóng khung ở `tests/studio.mjs:133-144` qua với inspector mở và thu.
- `#mute` nhìn thấy và có biểu tượng ở cả năm workspace và khi đang điều khiển trực tiếp; một cú bấm đổi `vesper_audio_mix_v1.muted`.
- Số `.st-item`, `.st-clip`, `.st-fx` như nhau ở cả năm workspace. Mỗi `tablist` có đúng một `tabindex=0`; thanh chia dịch 8 px mỗi lần bấm mũi tên và dừng ở cỡ nhỏ nhất, lớn nhất.
- Mở `/` rồi đi qua `character`, `animation`, `vfx`, `arena`: 0 yêu cầu tới thư viện hay tệp vendor; dưới `?qa`: 0 yêu cầu loại đó và 0 chunk `studio-*`.
- p95 từng chiêu khi mọi bảng mở và khi ẩn hết: đo A/B/A/B, ghi và so, không làm cổng.
**Rủi ro:**
- Thay đổi lớn nhất trong `studio.ts` (CRLF) khi phiên khác có thể đang sửa: chia bốn commit (vùng, cây, tab, xóa CSS), mỗi commit qua `tsc`, `deadcode.mjs` và phần `shell`.
- Ảnh ghi chú vẫn chụp cả canvas dưới các bảng cho tới L9: cắt ảnh theo khung viewport.

### L5 · Dock: bảng số liệu, làn thời gian, số frame theo tốc độ gốc
**Mục tiêu:** Bảng rộng nằm gọn trong dock và đọc được; dòng thời gian chính xác tới từng frame theo tốc độ riêng của mỗi clip.
**Việc làm:**
- Thêm `src/studio/ui/table.ts` (đầu bảng dính, cột sắp xếp có `aria-sort`, trạng thái hàng bằng biểu tượng kèm chữ, cột số căn phải `tabular-nums`, `<th scope>`); dựng lại bảng Hiệu năng (7 cột, `perf.ts:155`), Chuyển động (5 cột, `motion.ts:323`), So sánh; giữ lớp `.lab-now`, `.lab-table`, `.lab-compare`. Mỗi bảng một commit.
- Thêm `src/studio/ui/lanes.ts`: tab dock "Dòng thời gian" có một làn có nhãn cho mỗi loại (Trúng đòn, Vung, Hit-stop, Hủy đòn, Cắt máy, Ghi chú), mỗi loại một hình dạng, thước giây và frame, bảng mốc bấm để nhảy; `Ctrl+←` `Ctrl+→` tới mốc trước, sau. Dấu trên làn dùng `.ui-lane-mark[data-kind]`, không dùng `.st-tl-hit` (`tests/studio.mjs:271` đếm lớp này trên cả trang).
- `Clip.fps` (`timeline.ts:6-21`): theo R9, V1 sở hữu trường này, nhưng theo thứ tự R8 thì L5 chạy trước V1. Vì vậy L5 thêm trường tùy chọn (mặc định 30, là `FPS` ở `timeline.ts:4`), còn V1 dùng lại và không thêm lần hai. Clip Rin04 nhận 60 (`RIN_FPS`, `ticks.ts:7`); ô thời gian và phím `←` `→` theo tốc độ đó; ghi chú lưu `fps` cạnh `frame` (`studio.ts:885`), ghi chú cũ hiện với 30.
- Lưới So sánh xếp các bước thành hàng cuộn trong dock, bấm để phóng to, chịu được số bước bất kỳ (L7 đổi số bước).
- Số: số nguyên tách nhóm bằng khoảng trắng hẹp, số đo dùng dấu chấm thập phân kèm đơn vị (thay `toLocaleString("vi")` ở `perf.ts:175`, `rig.ts:277`, vì dấu chấm tách nghìn dễ bị đọc thành thập phân).
- Viết lại `tests/studio.mjs:256, 258, 364, 375` theo số frame mới. Skill: `dataviz` cho màu đồ thị Chuyển động; `ui-ux-pro-max --domain ux` soát bảng. Nếu bật: `design-critique` soát ảnh dock.
**File chính:** `src/studio/ui/table.ts`; `src/studio/ui/lanes.ts`; `src/studio/timeline.ts`; `src/studio/ticks.ts`; `src/studio/perf.ts`; `src/studio/motion.ts`; `src/studio/compare.ts`; `tests/studio.mjs`; `tests/studio-ui.mjs`; `docs/studio.md`
**Đạt khi:**
- `node tests/studio-ui.mjs work/<name> dock` qua. Ở 1366x768, dock cao 200 px: bảng Hiệu năng hiện đủ 7 cột, bảng Chuyển động đủ 5 cột, `scrollWidth <= clientWidth`.
- Cuộn bảng 300 px: mép trên của hàng đầu bảng bằng mép trên vùng nội dung dock. Bấm hoặc `Enter` trên đầu cột thì sắp xếp và đặt `aria-sort`; hàng bị cờ có biểu tượng và chuỗi lý do không rỗng.
- Sáu làn đều có nhãn chữ; số hàng bảng mốc bằng số vạch trên thanh tua; `Ctrl+→` đi qua mọi mốc theo thứ tự; `.st-tl-hit` trên cả trang với `A1` của Rin vẫn là 2.
- Lần chạm đầu của `A1` đọc là frame 14; một lần `→` tiến 1/60 giây ở clip Rin04 và 1/30 giây ở clip 30 fps.
- Ở 1366x768, dock cao 260 px: mỗi ảnh So sánh từ 160x90 px, hàng cuộn bên trong dock, trang không cuộn.
**Rủi ro:**
- Nghĩa của `frame` trong ghi chú đổi: ghi chú cũ không có `fps` được đọc là 30; không sửa dữ liệu cũ trong `notes/studio/`.
- `timeline.ts` là CRLF và V1 cũng sửa tệp này: L5 chỉ thêm một trường và đổi ô thời gian.

### L6 · Điều khiển trong inspector, vai trò của cây, hoàn tác và làm lại
**Mục tiêu:** Ô điều khiển đúng chuẩn, có tên và có đường bàn phím; mọi lần sửa tham số đều hoàn tác được.
**Việc làm:**
- Thêm `src/studio/ui/field.ts`: thanh trượt đi kèm ô số (min, max, bước, đơn vị, nút trả về giá trị gốc), Select có nhãn, ô màu, Toggle (`aria-pressed`), ô tìm. Đổi hàng blendshape (`rig.ts:290-327`) và hàng uniform (`shaderlab.ts:205-249`); uniform vector (đang bị bỏ qua ở `shaderlab.ts:212`) thành 2 đến 4 ô số, `hold()` nhận mảng.
- Thêm `src/studio/ui/history.ts` (sâu 100, mục `{ label, undo, redo, mergeKey }`); đưa qua nó: `shader.hold`, `rig.hold`, áp và xóa preset, "Trả hết", đổi sân thử, bảng màu, Bloom, độ nét, tốc độ, lặp, tại chỗ, hình nộm, xóa bảng. Thông báo có nút "Hoàn tác" trong 8 giây; ghi đè mốc mở hộp thoại và giữ lại mốc trước.
- Cây mục (`tree.ts`): `role=tree`, `treeitem`, `group`, tabindex luân chuyển, phím mũi tên, `Home`, `End`, gõ chữ để nhảy. Nối mọi nhãn với ô của nó; thêm `aria-pressed` cho nút góc máy, Xoay, sân thử, hình nộm, tốc độ, bộ lọc (vẫn ghi lớp `.on`).
- Mở `__studio.history`; `Ctrl+Z`, `Ctrl+Shift+Z`, `Ctrl+Y` chạy ngoài ô chữ.
- Skill: `ui-ux-pro-max --domain ux` soát biểu mẫu. Nếu bật: UI/UX Behaves soát tiêu điểm và bàn phím; VectorLab `icon-buttons`.
**File chính:** `src/studio/ui/field.ts`; `src/studio/ui/history.ts`; `src/studio/rig.ts`; `src/studio/shaderlab.ts`; `src/studio/tree.ts`; `src/studio/studio.ts`; `src/studio/compare.ts`; `tests/studio-ui.mjs`; `tests/studio-lab.mjs`; `docs/studio.md`
**Đạt khi:**
- `node tests/studio-ui.mjs work/<name> fields` qua. axe các luật `label`, `select-name`, `button-name`: 0 vi phạm trong `#studio`; mọi nút bật tắt có `aria-pressed` (0 thiếu).
- Gõ 0.4321 rồi `Enter` vào ô số của một uniform: `__studio.shader.value(key, name)` lệch dưới 1e-6.
- Sau năm lần sửa (uniform số, uniform màu, blendshape, sân thử, tốc độ), năm lần `Ctrl+Z` trả đúng giá trị đầu và năm lần `Ctrl+Shift+Z` áp lại. Một lần kéo thanh trượt 60 sự kiện `input` tạo đúng 1 mục lịch sử.
- "Trả hết", hai nút "Xóa" và xóa preset hoàn tác được từ thông báo trong 8 giây. "Lưu mốc" lên chiêu đã có mốc mở hộp thoại ghi ngày của mốc cũ; bấm hủy thì mốc cũ giữ nguyên từng byte.
- Cây: đúng một `treeitem` có `tabindex=0`; mũi tên lên xuống di chuyển, trái phải gập mở; gõ "qi" đưa tiêu điểm tới Qingxiao.
**Rủi ro:**
- Bài kiểm tra đọc qua `__studio.shader` và `__studio.rig` (`tests/studio-lab.mjs:106-109`): giữ nguyên chữ ký.
- Hoàn tác các nút cảnh: ghi lệnh ngược lại, không ghi trạng thái bên trong.

### L7 · Trạng thái đi một vòng: liên kết sâu, ghi chú, mốc, bảng lệnh
**Mục tiêu:** Một đối tượng `StudioState` mà URL, ghi chú và mốc cùng mang và khôi phục đúng; một bảng lệnh tới được mọi lệnh.
**Việc làm:**
- Thêm `src/studio/state.ts` (`snapshot`, `restore`, `link`, `parse`); đọc URL qua nó (thay `studio.ts:925`); chỉ gọi `history.replaceState` khi có thay đổi rời rạc. `restore()` áp theo thứ tự cố định và trả `{ applied, skipped }`.
- `src/studio/replay.ts`: thêm `holdAt(start, n)` (bước 1/60 giây, `Math.random` có hạt giống, rồi giữ) cho `fx` cộng `step`. Thêm "Khung 16:9": khi chụp theo bước cố định, máy quay đóng khung theo một khung 16:9 trong canvas và `grab()` chỉ lấy khung đó (hôm nay `grab()` ép cả canvas về 320x180).
- Ghi chú: lưu `state` cạnh các trường cũ (server gộp khóa lạ, `tools/vite-studio-notes.ts:85`), khôi phục qua `restore()`, ghi chú cũ đi đường cũ; thêm "Sao chép liên kết"; ảnh lấy từ canvas của viewport đang hiện (V2 nối canvas của phòng).
- Mốc: lưu `state`, danh sách bước, cỡ chụp, ngày và số phiên bản khung `rev`. Bước lấy từ chính chiêu: các frame trúng đòn, các mốc, và các bước cách đều tới hết chiêu (thay `STEPS = [15, 30, 45, 60]` ở `compare.ts:10`); thêm nút "Thêm frame này". Mốc khác `rev` hiện là "mốc cũ" kèm ngày và không được so.
- Vào và ra điều khiển trực tiếp ở Phòng tập dùng `snapshot()` và `restore()` thay đoạn lưu tay của G5.
- Thêm `src/studio/ui/palette.ts` (`Ctrl+K`): tìm không cần dấu (dùng lại `plain()` ở `tree.ts:18`), lệnh vừa dùng lên đầu, hiện phím tắt và lý do bị khóa. Tham số URL ghi vào `docs/studio.md` cùng commit.
- Skill: `ui-ux-pro-max --domain ux` soát bảng lệnh. Nếu bật: VectorLab `keyboard`; `ux-copy` soát tên lệnh.
**File chính:** `src/studio/state.ts`; `src/studio/replay.ts`; `src/studio/notes.ts`; `src/studio/compare.ts`; `src/studio/ui/palette.ts`; `src/studio/studio.ts`; `tests/studio-ui.mjs`; `tests/studio-lab.mjs`; `docs/studio.md`
**Đạt khi:**
- `node tests/studio-ui.mjs work/<name> state` qua: với 12 trạng thái mẫu (Rin, Qingxiao, Suhsin, mỗi mục một clip tại `t` và một chiêu tại `step`; một cutscene; giá vũ khí), `restore(snapshot())` rồi `snapshot()` bằng nhau, số thực lệch dưới 1e-3.
- Mở `link()` ở trang mới rồi chụp: `changed <= 0.02` so với ảnh gốc ở trạng thái giữ (ngưỡng sẵn có ở `tests/studio-lab.mjs:312`). Mốc lưu khi inspector mở, so khi inspector thu: `changed <= 0.02` ở mọi bước.
- Mốc của chiêu `R` của Rin có ít nhất một bước sau giây thứ 1; `tests/studio-lab.mjs:311` sửa theo số bước mà mốc tự khai.
- Sau 5 giây điều khiển trực tiếp với Qingxiao rồi `Esc`: cùng clip, thời gian lệch tối đa một frame, `__studio.tip()` lệch dưới 0,06 m.
- 0 lần `replaceState` trong 5 giây phát, tối đa 4 lần mỗi giây khi tua. Gõ "do tat" tìm ra "Đo tất cả"; mọi lệnh trong `commands.list()` có trong bảng lệnh.
**Rủi ro:**
- Hiệu ứng còn đọc đồng hồ thật sẽ không lặp lại đúng ở bước cố định: báo theo từng hiệu ứng, không nới ngưỡng.
- `tools/test/docs.mjs` chỉ nhận `?switch` được đọc trong `src/`: đọc URL bằng `URLSearchParams` với `get`, `has`.

### L8 · Rà ngôn ngữ, tiếp cận về không, skill của dự án
**Mục tiêu:** Tiếng Việt nhất quán theo một bảng thuật ngữ, không còn vi phạm tiếp cận mức nặng, một đường đi chỉ bằng bàn phím qua các việc chính, và một skill của dự án để mọi phiên dựng cùng một kiểu giao diện.
**Việc làm:**
- Áp bảng thuật ngữ và cách viết hoa: "Vòng Nhật Thực", "Huyết Nhật" ở `src/studio/fxlist.ts:49, 53, 54` (khớp `clips.ts`); mục Suhsin thứ hai thành "Suhsin khổng lồ" (`studio.ts:111`); giao diện ghi "Qingxiao", ô tìm nhận cả "Xiao"; nút "Mục tiêu" thành "Hình nộm"; `translate="no"` trên mã clip, `lang="en"` trên tên chiêu tiếng Anh dài.
- Sinh thẻ hướng dẫn (`SECTIONS` trong `guide.ts`) và bảng phím của `docs/studio.md` từ keymap để hai nơi không lệch nhau; thêm công tắc "Tắt phím tắt một ký tự" ngay trong thẻ hướng dẫn (lệnh `keys.single`), vì v2 chưa có trang Cài đặt.
- Chạy axe (thẻ `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`) trên 9 trạng thái: năm workspace, một hộp thoại mở, bảng lệnh mở, một lớp nổi mở, đang điều khiển trực tiếp; sửa mọi vi phạm `serious` và `critical`. Thêm kịch bản chỉ dùng bàn phím. Gỡ các bí danh: `[data-tab]`, `[data-lab]`, `.st-body`, `__studio.safe`.
- Viết `.agents/skills/studio-ui/SKILL.md` bằng `skill-creator`. Dàn ý: (1) Studio là gì, ai dùng (một đạo diễn, các agent qua `__studio` và Playwright); (2) luật cứng: giao diện tiếng Việt, kiểm thử im lặng, font hệ thống, xám trung tính một màu nhấn, không ghi DOM theo khung hình, không `setInterval`, `prompt`, `confirm`, mọi thao tác là lệnh, thành phần vào cùng nơi dùng đầu tiên, tài liệu vào cùng mã, giữ kiểu xuống dòng; (3) token; (4) thành phần và khi nào dùng; (5) các vùng và `data-ui`; (6) thuật ngữ; (7) hợp đồng `__studio` và cách bỏ một thành viên (bí danh một vòng, tăng phiên bản); (8) bảng phím và phạm vi; (9) công thức: thêm lệnh, bảng, tab dock, workspace, phòng qua `LabHost`; (10) kiểm thử: helper, lệnh cổng, bốn cỡ màn hình, ngân sách mutation; (11) danh sách soát trước khi commit.
- Kèm `references/tokens.md`, `hooks.md`, `terms.md`, `scripts/check-ui.mjs`; thêm `docs/studio-hooks.md`; ghi một dòng vào `SESSION-STATE.md` mục 3; thêm một dòng trỏ trong `AGENTS.md` nếu bạn đồng ý.
- Skill: `ui-ux-pro-max --domain ux` soát lần cuối. Nếu bật: `accessibility-review`, A11y Enforcer, `ux-copy`, `design-critique`, VectorLab `ux-audit`; phát hiện của chúng ghi vào `STUDIO_LOOP_LOG.md`.
**File chính:** `src/studio/fxlist.ts`; `src/studio/guide.ts`; `src/studio/ui/keymap.ts`; `tests/studio-ui.mjs`; `docs/studio.md`; `docs/studio-hooks.md`; `.agents/skills/studio-ui/SKILL.md`; `.agents/skills/studio-ui/scripts/check-ui.mjs`; `AGENTS.md`
**Đạt khi:**
- `node tests/studio-ui.mjs work/<name> a11y` qua: axe trên 9 trạng thái có 0 vi phạm `serious` hoặc `critical` (gồm luật `target-size`) và 0 kết quả "incomplete" về tương phản trong các bảng.
- Kịch bản không có sự kiện chuột chạy hết: chọn Qingxiao, phát `Stringblade_2`, tới một frame, viết và lưu ghi chú, mở Hiệu năng, chạy rồi dừng "Đo tất cả", gõ một giá trị uniform, hoàn tác, mở và đóng hướng dẫn. Số lần bấm phím ghi vào log.
- 0 lần xuất hiện trong chữ của `#studio`, ở mọi bảng: Combat Test, Reset Fight, Fox Incarnate, Bloom on, Victory, Synchronizing, Mute Audio, Master, Audio Mix, Display.
- `node .agents/skills/studio-ui/scripts/check-ui.mjs` báo 0: hex ngoài `tokens.css`, `setInterval`, `prompt`, `confirm`, `backdrop-filter`, cỡ chữ dưới 12 px, thuật ngữ ngoài bảng.
- `node tools/test/docs.mjs` qua; `grep -rn "data-tab\|data-lab\|st-body\|__studio\.safe" src tests` cho 0 dòng.
**Rủi ro:**
- Tên chiêu không bị bài kiểm tra bám theo chữ (chỉ theo `data-fx`), nhưng `docs/studio.md` có trích: đổi cả hai cùng commit.
- `.agents/skills/` có nhiều phiên cùng sửa: chỉ tạo thư mục mới `studio-ui`, không đụng ba skill đang có.
**Cần bạn duyệt:** một dòng trỏ tới `.agents/skills/studio-ui/SKILL.md` trong `AGENTS.md`.

### L9 · Viewport là vùng canvas thật, màn siêu rộng
**Mục tiêu:** Renderer lấy cỡ từ ô viewport qua một bộ cấp cỡ do vòng này sở hữu; xóa mã bù `safe` của máy quay; hoàn tất bố cục siêu rộng. Vòng này viết theo bố cục mã sau G8 (không còn `src/main.ts`, `src/ui.ts`) và chạy trước G10.
**Việc làm:**
- Bước đầu: chạy `grep -rn "innerWidth\|innerHeight" src` và ghi danh sách vào log. Hôm nay có 17 dòng trong `render.ts`, `fx.ts`, `team.ts`, `main.ts`, `ui.ts`, `studio/camera.ts`, `studio/studio.ts`; sau G8, hai chỗ `main.ts:1365` và `ui.ts:94-96` nằm trong module máy quay và module bảng đọc mà miền G đã tách.
- `resize()` ở `src/render.ts:110-129` nhận bộ cấp cỡ `size(): { width, height }`; `shell.ts` cấp cỡ ô viewport từ `ResizeObserver`; nhiều nhất một `setSize` mỗi khung hình, không gọi khi đứng yên. Mọi chỗ trong danh sách trên đọc bộ cấp cỡ, mỗi tệp một commit.
- Canvas thôi phủ cả cửa sổ (luật `position: fixed; inset: 0`, hôm nay ở `src/style.css:14-21`) và được đặt theo các biến `--vp-*` của ô viewport, không dời nút DOM. Xóa `Safe`, `cx`, `cv` và véc-tơ trượt trong `src/studio/camera.ts:25, 51-52, 162-174`; `__studio.safe` trả khung canvas cho tới khi L8 gỡ; `look()` ở `tests/studio.mjs:113-121` dùng khung canvas.
- "Khung 16:9" của L7 tính trong ô viewport. Nếu ảnh chụp lệch mốc thời L7 quá `0.02` thì tăng `rev`. Cuối vòng này là thời điểm duy nhất kế hoạch đề nghị bạn lưu lại các mốc.
- Inspector hai cột từ 2400 px ngang; thêm kiểm tra ở 2560x1080 và 3440x1440. Phòng của `LabHost` và bảng đọc của Phòng tập dùng chung ô viewport này.
- Skill: `threejs-performance`, `threejs-postprocessing` cho việc đổi cỡ composer và bloom; ba skill giao diện không cần ở vòng này. Nếu bật: `design-critique` soát ảnh siêu rộng.
**File chính:** `src/render.ts`; `src/studio/camera.ts`; `src/studio/ui/shell.ts`; `src/studio/studio.ts`; `src/studio/replay.ts`; `src/fx.ts`; `src/team.ts`; tệp CSS giữ luật `canvas`; `tests/studio.mjs`; `tests/studio-ui.mjs`
**Đạt khi:**
- `node tests/studio-ui.mjs work/<name> viewport` qua: khung canvas bằng ô viewport (lệch tối đa 1 px) ở 1024x768, 1366x768, 1920x1080, 2560x1080, 3440x1440.
- Khi kéo thanh chia: nhiều nhất 1 lần `renderer.setSize` mỗi khung hình, 0 lần khi con trỏ đứng yên, 0 chương trình shader được liên kết do đổi cỡ (móc `shaderSource` như `tools/studio/warm-audit.mjs`); sau khi kéo, `renderer.info.memory.textures` về đúng số trước khi kéo.
- `grep -rn "innerWidth\|innerHeight" src` chỉ còn dòng trong module cấp cỡ; `grep -rn "\bSafe\b" src` cho 0 dòng; kiểm tra đóng khung mọi mục trên sân thử vẫn qua.
- Mốc lưu ở 1366x768, so ở 1920x1080 hoặc sau khi bật tắt các bảng: `changed <= 0.02`.
- Tỉ lệ điểm ảnh ở 1366x768 khi các bảng mở: ghi trước và sau (trần 2,1 triệu điểm ảnh nay tính trên ô viewport). p95 từng chiêu so A/B/A/B với bản build trước L9, không gác theo số tuyệt đối.
**Rủi ro:**
- Đụng `render.ts`, `fx.ts`, `team.ts` (tệp các phiên Xiao đang sửa): `git diff --quiet -- <file>` trước mỗi commit, một tệp một commit, ghi vào `SESSION-STATE.md` mục 3.
- Độ phân giải đổi có chủ ý nên ảnh so giữa bản trước và sau L9 sẽ lệch: vòng này dùng phép so "Khung 16:9"; bộ ảnh vàng của G10 phải chụp lại sau L9.

## 7. Bốn xưởng và sân thử

### Thiết kế

- **Xây trên cái đã có.** Ở `ec95231`, 22 file của `src/studio/` (5 263 dòng) đã làm phần lớn bốn xưởng. Mỗi vòng A dời module sẵn có vào đúng workspace, nối nó với lệnh của L1, rồi chỉ thêm phần còn thiếu. Không vòng nào viết lại một module có trong bảng.

| Vòng | Dùng lại | Thêm mới |
|---|---|---|
| A1 | `stage.ts` (đổi nền, đèn fill chỉ làm mờ), `weapons.ts` (giá vũ khí), `host.arena`, `host.fill` | `src/studio/arenas/`, ba sân, bộ đèn cố định |
| A2 | `rig.ts` (khung xương, điểm gắn, bản đồ trọng số, blendshape), `tools/studio/manifest.mjs`, `tools/studio/budgets.json`, `src/xiao-gaze.ts`, `XIAO_ONLY` của D1 | sổ nhân vật, mở model từ máy, wireframe, hướng nhìn, ghi chú Spine |
| A3 | `timeline.ts` (danh sách clip, phát, lặp, tốc độ, tại chỗ, vạch `cues` và `phases`), `clips.ts`, `ticks.ts`, `motion.ts` (vết, trượt chân), `refvideo.ts`, `measure.ts` | dấu xương, dấu khóa chân, gắn nhanh clip |
| A4 | `shaderlab.ts` (giữ uniform, `uProgress`, preset), `fxlist.ts`, `replay.ts` (Mulberry32), `compare.ts`, `perf.ts`; nguồn và lớp của V1 | lớp hiệu ứng, seed, đường tốc độ, preset JSON có phiên bản |
| A5 | `perf.ts`, `replay.ts` `grab()` và `holdAt()` của L7, `studioCtl` trong `src/main.ts` (D3), `StudioState` của L7 | công tắc hit-stop và rung, Perf HUD, ước lượng bộ nhớ GPU, chụp ảnh, gói QA |

```ts
// src/studio/arenas/index.ts — sân là cảnh và cường độ đèn; đèn có từ trước warm-up, chỉ làm mờ
export type ArenaId = "neutral-grid" | "ink-wash-stage" | "legacy-game-arena";
export interface LightRig { names(): string[]; count(): number; fade(to: Record<string, number>, ms: number): void }
export interface Arena { readonly id: ArenaId; readonly label: string; readonly key: "1" | "2" | "3";
  readonly root: T.Object3D; readonly lights: Record<string, number>; readonly ground: "light" | "dark" | "fixed";
  enter(rig: LightRig): void; leave(): void } // không có dispose: ba sân tạo ẩn lúc khởi động và cùng qua warm-up
// src/studio/characters/registry.ts
export interface CharacterEntry { id: string; name: string; item?: string; // mục cây: rin, qing, suhsin, colossus, tacet
  files: string[]; needsRin: boolean; origin: "repo" | "local"; // files theo khóa path của asset-manifest.json; local chỉ sống trong phiên
  rigRoot?: string; sockets?: string[]; gaze?: { head: string; neck?: string; eyes?: string[] };
  spine?: { version: "4.1"; notes: string }; notes?: string } // Spine chỉ là ghi chú tham chiếu
// src/studio/inspect.ts
export interface ClipRef { id: string; item: string; name: string; fps: number; frames: number; dur: number; source: "game" | "file" }
export interface AttachReport { ok: boolean; matched: number; total: number; root: boolean; missing: string[] }
export interface InspectorApi { clips(): ClipRef[]; play(id: string, o?: { loop?: boolean; speed?: number }): void; pause(): void;
  frame(n?: number): number; markers(o: { bones?: string[]; feet?: boolean }): void; attach(c: ClipRef, to: string): AttachReport; detach(): void }
// src/studio/vfx/preset.ts
export interface SkillPreset { schema: "vesper-skill-preset"; version: 1; source: string; // id nguồn của V1, ví dụ "game:qing:R"
  seed: number; ramp: [t: number, rate: number][]; // t từ 0 đến 1 trên độ dài chiêu, rate từ 0.05 đến 4
  layers: Record<string, { on: boolean; gain?: number }>; // blade, sword-rig, trail, shockwave, shake, shader:<tên uniform>
  blade?: { ink: [number, number, number]; qi: [number, number, number]; erosion: number }; uniforms?: Record<string, number | number[]> }
// src/studio/qa.ts
export interface QaBundle { schema: "vesper-studio-qa"; version: 1; when: string; build: string; state: StudioState;
  perf: { fps: number; calls: number; tris: number; programs: number; gpuBytes: number };
  shots: { file: string; frame: number; fps: number; w: number; h: number; sha256: string }[]; presets?: SkillPreset[] }
```

- **Tên cũ vẫn chạy.** `Backdrop` của `stage.ts` thành bí danh: `"studio"` mở Lưới trung tính nền sáng, `"arena"` mở Đấu trường cũ. Ghi chú cũ (`studio.ts:961`) và `__studio.backdrop()` không phải sửa. `__studio.rig`, `__studio.shader`, `__studio.motion`, `__studio.replay` giữ nguyên chữ ký.
- **Giá trị theo khung hình (R2).** Perf HUD, ô frame và `uProgress` ghi thẳng vào một nút chữ hoặc uniform, nhiều nhất một lần mỗi rAF; không bao giờ dựng lại danh sách hay bảng. **Đèn và shader.** Số đèn không đổi sau warm-up. Ba sân và các lớp phủ của Nhân vật được biên dịch bằng `renderer.compileAsync` trước lần hiện đầu; sau đó `tools/studio/warm-audit.mjs` phải đếm 0 program được link.
- **Ghi file.** Chỉ qua plugin Vite chạy ở dev, từ chối yêu cầu khác site như `fbac56b`, chỉ ghi dưới `work/studio/qa/`. Bản build thì tải về qua trình duyệt. Không ghi vào `public/`. Model chọn từ máy đọc bằng object URL như `refvideo.ts`, không tải lên, không chép vào repo.
- **Kiểm thử.** Một bài mới `tests/studio-workshops.mjs` (port 14271, bắt buộc truyền `DIST`, `chromium.launch` có `--mute-audio`) với các phần `arena`, `character`, `inspect`, `skill`, `qa`; mỗi vòng thêm phần của mình và một dòng vào `tools/test/suite.sh`. Các phần sẵn có của `tests/studio-lab.mjs` (`perf rig motion ticks shader replay compare ref measure load`) vẫn chạy như kiểm thử hồi quy.
- **Thứ tự.** A1 chạy sau G5 và L1, trước G6, nên nằm trong ngăn Cảnh hiện nay. A2 đến A5 chạy sau V1 và sau vỏ L4 đến L7, nên vào thẳng workspace. Mỗi vòng ghi vào `STUDIO_LOOP_LOG.md`: file đã đổi, nợ mã cũ còn lại, lệnh kiểm tra đã chạy kèm kết quả.

### A1 · Sổ sân thử, bộ đèn cố định, ba sân
**Mục tiêu:** Ba sân thử đổi bằng phím `1` `2` `3`, cùng một bộ đèn cố định: đổi sân hay mở giá vũ khí không thêm đèn và không biên dịch shader. Chạy sau G5 và L1, trước G6.
**Việc làm:**
- Thêm `src/core/lights.ts` với `lightRig(scene)`: gom các đèn mà `src/main.ts` đã tạo trước warm-up (gồm `host.fill`, chỗ đánh dấu studio-10) và thêm một `DirectionalLight` tên `stand` tạo cùng lúc. Chỉ sửa `src/main.ts` khi `git diff --quiet -- src/main.ts`.
- `src/studio/weapons.ts`: `weaponStand(scene, key)` nhận đèn `stand` của bộ đèn thay cho `new T.DirectionalLight` ở dòng 55 đến 57 (bản nháp ghi dòng 28, nay đã dời); ẩn giá thì cường độ 0, hiện thì 2.2; giữ phép lọc `c !== key`.
- Thêm `src/studio/arenas/index.ts` (sổ sân, `setArena(id)`, làm mờ đèn 160 ms). `neutral-grid/`: lưới bằng `ShaderMaterial` không dùng đèn (vạch 0.5 m, vạch đậm 1 m), dùng lại đĩa sàn và `ShadowMaterial` của `stage.ts`; công tắc nền sáng (#e6e8ec như đĩa hôm nay) hoặc tối (#1c1c1c) chỉ đổi uniform và màu nền. Lưới này thay "Nền studio".
- `ink-wash-stage/`: phông giấy và sàn mực vẽ bằng `CanvasTexture` trong mã, một lớp sương; không thêm file nào vào `public/`. `legacy-game-arena/index.ts` bọc `host.arena` (cảnh Torii); file cảnh chỉ dời vào thư mục này ở G10. Ba sân dùng chung đầu dò môi trường nướng từ sanctuary.
- `stage.ts` còn là lớp mỏng gọi sổ sân. Hàng `.st-backdrop` thành ba nút `[data-arena]` có gợi ý phím, cộng nút `[data-ground]`. Lệnh `arena.neutral`, `arena.ink`, `arena.legacy` gắn phím `1` `2` `3` ở phạm vi `global` của keymap (L1), không có trong phạm vi `captured`. Mở `__studio.arena(id?)`; cutscene vẫn ép Đấu trường cũ như `studio.ts:852`.
- Viết lại các kiểm tra dùng `[data-backdrop]` trong `tests/studio.mjs` (gồm `#abilities` hiện trên sân Torii); thêm phần `arena` của `tests/studio-workshops.mjs`; sửa mục "Ngăn Cảnh và Âm thanh" của `docs/studio.md`.
**File chính:** `src/core/lights.ts`; `src/studio/arenas/index.ts`, `neutral-grid/`, `ink-wash-stage/`, `legacy-game-arena/`; `src/studio/stage.ts`; `src/studio/weapons.ts`; `src/studio/studio.ts`; `src/main.ts`; `tests/studio-workshops.mjs`; `tests/studio.mjs`; `docs/studio.md`
**Đạt khi:**
- `node tests/studio-workshops.mjs work/<name> arena` qua. Số đèn theo từng loại trong cảnh bằng nhau lúc khởi động, sau mỗi sân, và sau khi hiện lần lượt `w:eclipse`, `w:jian`, `w:heaven`.
- Sau warm-up, đi vòng `1` `2` `3` `1` rồi mở ba vũ khí: `renderer.info.programs.length` không đổi (0 program link).
- Sân trống, không nhân vật: Lưới trung tính tối đa 4 lệnh vẽ, Sân thủy mặc tối đa 8; số thật ghi vào log. JS tải đầu tăng tối đa 8 KB.
- Ghi chú cũ có `backdrop: "studio"` mở Lưới trung tính nền sáng, `"arena"` mở Đấu trường cũ. Trong điều khiển trực tiếp, `1` `2` `3` không đổi sân.
- Ảnh `w:eclipse` trên giá trước và sau khi đổi đèn: `changed <= 0.02`.
**Rủi ro:**
- Đèn giá vũ khí hôm nay được thêm lúc gắn giá, sau warm-up: đổi sang đèn của bộ đèn có thể đổi sắc thép. Chặn bằng phép so ảnh ở trên.
- Đầu dò môi trường nướng từ Torii làm phản chiếu trên lưới mang màu Torii. Giữ như vậy để mốc so sánh không đổi; ghi trong `docs/studio.md`.

### A2 · Quản lý nhân vật và rig
**Mục tiêu:** Workspace Nhân vật có sổ nhân vật cục bộ (GLB, GLTF), mở model, xem khung xương, điểm gắn, trọng số, blendshape, hướng nhìn và chế độ vật liệu; có trang ghi chú tham chiếu Spine 4.1. Chạy sau V1, L4 và L6.
**Việc làm:**
- Thêm `src/studio/characters/registry.ts` với năm `CharacterEntry` (rin, qing, suhsin, colossus, tacet). `needsRin` lấy từ `XIAO_ONLY` (`studio.ts:105`, D1 commit `ca11ebc`), không tính lại.
- Số liệu model: plugin dev `tools/vite-studio-assets.ts` phát `work/studio/asset-manifest.json` (schema `studio-manifest/1`) và `tools/studio/budgets.json` ở `/__studio/assets`. Bảng tô đỏ ô vượt ngân sách (byte, tam giác, số xương, cỡ texture). Ở bản build, bảng chỉ có số đọc từ cảnh (`__studio.rig.info()`) và một câu chỉ lệnh `npm run studio:assets`.
- "Mở model từ máy": `input[type=file]` nhận `.glb` và `.gltf` tự chứa, đọc bằng object URL, nạp bằng GLTFLoader cùng bộ giải nén meshopt mà game đang dùng, vào một ô ẩn cạnh sân, biên dịch bằng `compileAsync` rồi mới hiện. Mục mang `origin: "local"`, mất khi tải lại trang; nút "Bỏ" gọi dispose cho geometry, texture và material của nó.
- Dời ngăn của `rig.ts` vào tab "Rig" của inspector. Thêm vào `rig.ts` chế độ vật liệu `Gốc`, `Wireframe`, `Trọng số`, `Xương chi phối`: wireframe là một mesh skinned phủ lên cùng bộ xương như bản đồ trọng số, thân gốc ẩn khi bật; material của game không bị đụng.
- Hướng nhìn: với Qingxiao dùng `gaze()` của `src/xiao-gaze.ts`; với nhân vật khác vẽ tia từ xương `gaze.head` tới một điểm đích kéo được trong viewport và đọc góc lệch. Hàng blendshape gom theo tiền tố (mắt, miệng, mày) và vẫn đi qua `hold()` của `rig.ts`.
- Thêm `docs/spine-4.1.md`: dữ liệu Spine 4.1 (bone, slot, skin, attachment, event) ứng với gì ở GLB (skin, morph, sự kiện clip), cách xuất ảnh tham chiếu; ghi rõ không có runtime và không có dependency. Trường `spine.notes` hiện chỉ đọc trong inspector.
- Hàng Charakuru ở nhóm Công cụ (chỉ dev) giữ nguyên.
**File chính:** `src/studio/characters/registry.ts`; `src/studio/rig.ts`; `tools/vite-studio-assets.ts`; `vite.config.ts`; `src/studio/studio.ts`; `docs/spine-4.1.md`; `tests/studio-workshops.mjs`; `docs/studio.md`
**Đạt khi:**
- `node tests/studio-workshops.mjs work/<name> character` qua: sổ có 5 mục; số xương khớp manifest (Rin 183, Qingxiao 160 theo `budgets.json`); `?item=qing` mở Nhân vật mà không yêu cầu `Rin04.glb`.
- Sau lần mở đầu, bật tắt Wireframe, Trọng số, Khung xương, Điểm gắn: 0 program link, số đèn không đổi; sau `reset()`, `__studio.rig.added()` bằng 0.
- Nạp `public/assets/dummy.glb` qua ô chọn file: mục `local` có số tam giác bằng manifest, 0 yêu cầu mạng tới đường dẫn đó; sau "Bỏ", `renderer.info.memory.geometries` và `textures` về đúng số trước khi nạp.
- Kéo một thanh blendshape 60 sự kiện `input`: 0 bản ghi `childList` trong inspector.
- `grep -ci spine package.json` in ra 0; `node tools/test/docs.mjs` qua với trang mới.
**Rủi ro:**
- Wireframe của Qingxiao (gần 370 000 tam giác theo ngân sách) tăng chi phí vẽ: ẩn thân gốc khi bật, ghi số lệnh vẽ và tam giác vào log.
- Model lạ từ máy có thể rất nặng: cảnh báo khi trên 40 MB và luôn hiện so sánh với ngân sách `default` của `budgets.json`.
- `vite.config.ts` là CRLF và được nhiều phiên sửa: kiểm `git diff --quiet` trước, sửa theo byte.

### A3 · Xem hoạt ảnh
**Mục tiêu:** Workspace Hoạt ảnh gom danh sách clip, phát, dừng, lặp, tốc độ, tua theo frame gốc của từng clip, dấu xương và dấu khóa chân, và gắn nhanh clip sang nhân vật khác khi tên xương trùng. Chạy sau L5 (giá trị `Clip.fps`) và A2.
**Việc làm:**
- Thêm `src/studio/inspect.ts` (`InspectorApi`) bọc `TimelineHost` của `timeline.ts`; danh sách và nhóm vẫn từ `clips.ts`, vạch hủy đòn, hit-stop, `cues`, `phases` vẫn từ `ticks.ts`. Mở `__studio.inspect`.
- Tốc độ gốc: clip chưa có `fps` sau L5 thì đọc bước khóa trung vị của `KeyframeTrack.times` trong GLB; bảng clip, fps và số frame của Rin và Qingxiao ghi vào log. Số frame là `round(t * fps)`.
- Dấu xương: mở rộng bộ lấy mẫu của `motion.ts` (hôm nay lấy hai bàn chân và gốc mỗi frame vẽ) cho tối đa 6 xương chọn từ `__studio.rig.bones()` (tay, mũi kiếm, đầu); vẽ vết có chấm theo frame.
- Dấu khóa chân: luật "chạm đất" của `motion.ts` (trong 2.5 cm, dưới 0.3 m/s, như `src/rin04/player.ts`) vẽ thành vòng trên sàn, màu theo độ trượt; thêm làn "Khóa chân" vào `lanes.ts` của L5. Với Qingxiao vẽ thêm làn `footLocks` khai trong `QClipMeta` (`src/stringblade.ts:107`) để so khóa khai báo với khóa đo được.
- Gắn nhanh: `attach(clip, to)` lấy clip từ một mục khác của sổ A2 hoặc file chọn từ máy, khớp track theo tên xương (`PropertyBinding.parseTrackName`), từ chối khi khớp dưới 90% hoặc thiếu xương gốc. Clip chạy trên một `AnimationMixer` của Studio, đồng hồ game đặt rate 0 như đường cutscene; `detach()` trả lại. Không có bộ giải retarget (mục 11).
- Ngăn Tham khảo (`refvideo.ts`) và Số đo (`measure.ts`) thành tab của workspace này, không đổi mã. Lệnh mới: `anim.attach`, `anim.detach`, `anim.markers.feet`, `anim.markers.bones`.
**File chính:** `src/studio/inspect.ts`; `src/studio/motion.ts`; `src/studio/timeline.ts`; `src/studio/ui/lanes.ts`; `src/studio/studio.ts`; `tests/studio-workshops.mjs`; `docs/studio.md`
**Đạt khi:**
- `node tests/studio-workshops.mjs work/<name> inspect` qua: mọi clip của `rin` và `qing` trong `clips()` có `fps` khác rỗng; một bước `frame(+1)` ở `A1` của Rin tiến đúng 1/60 giây, ở clip 30 fps đúng 1/30 giây.
- `Walk` của Rin tại chỗ: số khoảng chạm đất mỗi chân và độ trượt lớn nhất bằng số của `__studio.motion` (cùng mã, lệch dưới 1e-6).
- Gắn `Idle_Graceful` của `src/xiao-performance.glb` lên `qing`: `ok` đúng, tỉ lệ khớp ghi vào log; gắn `Fox_Idle_Float` của `boss_fox.glb` lên `qing`: bị từ chối, `missing` không rỗng.
- Sau `detach()`: `__studio.now().name` như trước khi gắn, `__studio.tip()` lệch dưới 0.001 m.
- Phát có bật dấu: 0 bản ghi `childList` mỗi giây trong các bảng; khi tua, ô frame được ghi nhiều nhất một lần mỗi rAF.
**Rủi ro:**
- Thân Qingxiao được rig ẩn của nhân vật chính điều khiển: gắn vào rig đó, theo trường `rigRoot` của sổ, không vào mesh nhìn thấy.
- Hai mixer cùng điều khiển một bộ xương: đồng hồ game giữ ở rate 0 suốt lúc gắn; bài kiểm `detach()` ở trên chặn lỗi trả lại.

### A4 · Xưởng VFX kỹ năng
**Mục tiêu:** Workspace Kỹ năng VFX coi mỗi chiêu là một nguồn của V1 với các lớp: kiếm (`BladeStyleConfig`), rig kiếm (`src/sword-rig.ts`, chính là "Sword_Rig_v2" trong yêu cầu), vệt, sóng xung kích, rung camera, uniform. Có tua tất định, phát lại, đường tốc độ, seed và preset JSON. Chạy sau V1 và L6.
**Việc làm:**
- Thêm `src/studio/vfx/layers.ts`, gắn vào `layers()` và `setLayer()` của `EffectSource`: `blade` đọc ghi `ink`, `qi`, `erosion`, `uProgress` của `BladeStyleConfig` (`src/blade-style.ts:5-8`); `sword-rig` giữ `style.uProgress` (`src/sword-rig.ts:74`) qua `hold()` của `shaderlab.ts`; `trail` bật tắt nhóm vệt của `effects()` (`src/fx.ts:104`); `shockwave` bật tắt vòng của `src/impact.ts` và `src/havoc.ts` theo một bảng tên; `shake` là hệ số rung; `shader:<tên>` là các giá trị giữ của `shaderlab.ts`. Chỉ đổi `visible` và uniform, không thay material.
- Rung camera: thêm trường `shake` (0 đến 1) vào `studioCtl` (`src/main.ts:310`), nhân vào `trauma` và `fovKick` ở `src/main.ts:835-841`. A5 dùng lại trường này. Chỉ sửa khi `git diff --quiet -- src/main.ts`.
- Seed: hằng `SEED` của `src/studio/replay.ts:10` thành tham số, mặc định vẫn `0x9e3779b9` để mốc cũ còn so được; ô seed trong inspector; ghi vào `StudioState.seed` của L7.
- Đường tốc độ: các điểm `[t, rate]` nối thẳng, áp trong hàm `each(raw)` mà Studio đưa cho `host.view`; ô vẽ nhỏ 2 đến 8 điểm. Ở chế độ bước cố định, đường tốc độ quy ra số bước nên hai lượt chạy như nhau.
- Preset: đọc preset cũ ở khóa `studio_shader_presets_v1`, ghi `SkillPreset` phiên bản 1 vào khóa `studio_skill_presets_v1`; "Lưu tệp" và "Mở tệp" JSON có `validate()`; phiên bản lạ bị từ chối kèm lý do. `prompt()` ở `shaderlab.ts:174` đã được L3 thay bằng hộp thoại.
- `fxlist.ts` vẫn là kịch bản phím của từng chiêu; vòng này không đổi nó sang dữ liệu.
**File chính:** `src/studio/vfx/layers.ts`; `src/studio/vfx/preset.ts`; `src/studio/replay.ts`; `src/studio/shaderlab.ts`; `src/studio/studio.ts`; `src/main.ts`; `tests/studio-workshops.mjs`; `docs/studio.md`
**Đạt khi:**
- `node tests/studio-workshops.mjs work/<name> skill` qua: với `game:qing:R`, bật tắt từng lớp trong lúc phát: 0 program link, số đèn không đổi.
- Giữ `uProgress` của rig kiếm ở 0.5: `__studio.shader.value()` đọc 0.5 suốt 120 frame phát; 0 bản ghi `childList` trong inspector.
- Hai lượt cùng seed: `changed` không cao hơn mức của phần `replay` trong `tests/studio-lab.mjs` hôm nay; hai seed khác nhau trên một chiêu có tia lửa của `havoc` cho `changed > 0`.
- Đường tốc độ `[[0, 1], [0.4, 0.25], [0.6, 1], [1, 1]]`: số bước cố định đúng bằng số tính trước (ghi log), hai lượt cho ảnh như nhau.
- Lưu tệp, tải lại trang, mở tệp: lớp, seed, đường tốc độ và giá trị bằng nhau (lệch dưới 1e-6); tệp `version: 2` bị từ chối và không đổi gì.
**Rủi ro:**
- Hiệu ứng đọc đồng hồ thật không lặp lại được: báo theo từng hiệu ứng, không nới ngưỡng.
- Tên đối tượng sóng xung kích có thể đổi theo mã game: bảng tên có bài kiểm từng tên còn tồn tại.

### A5 · Tiện ích kiểm thử
**Mục tiêu:** Công tắc hit-stop và rung trên hình nộm và trên sân, Perf HUD nhẹ, chụp ảnh và chuỗi frame cho QA, tệp xuất nhập preset và gói QA. Phần giải phóng bộ nhớ thật khi đổi mục thuộc G9d; A5 chỉ đưa số đo cho nó.
**Việc làm:**
- Thêm trường `stop` vào `studioCtl`; đường trúng đòn trong `src/main.ts` (tham số `freeze`, quanh dòng 437) bỏ qua đóng băng khi `stop` tắt. Lệnh `arena.hitstop` và `arena.shake` (dùng `shake` của A4) hiện trong inspector của Phòng tập (G5) và cạnh nút `[data-act="dummy"]`.
- Thêm `src/studio/perfhud.ts`: một dải trong thanh trạng thái hiện FPS, lệnh vẽ, tam giác, program và bộ nhớ GPU ước lượng; lấy mẫu từ `perf.ts` (đã đọc `renderer.info` qua callback của cảnh); cập nhật 4 lần mỗi giây vào một nút chữ.
- Ước lượng bộ nhớ GPU: tổng `byteLength` của attribute và index của geometry trong cảnh, texture tính rộng x cao x số byte mỗi điểm theo định dạng (nhân 4/3 khi có mipmap), cộng render target; nhãn ghi "ước lượng". Mở `__studio.perf.memory()` trả `{ geometries, textures, programs, gpuBytes }`; G9d dùng nó làm mốc rò rỉ.
- Chụp `P`: PNG cỡ bộ đệm vẽ, đọc ngay sau lần vẽ trong cùng rAF (renderer không giữ bộ đệm); dùng khung 16:9 của L7 nếu bật. Chuỗi frame: N bước cố định qua `holdAt()` của L7, tối đa 240 frame. Ở dev, plugin `tools/vite-studio-qa.ts` ghi `work/studio/qa/<ngày>/<item>-<clip>-f<frame>.png`; ở bản build thì tải về.
- "Xuất gói QA" ghi `QaBundle` (trạng thái, số hiệu năng, danh sách ảnh kèm sha256, preset); "Nhập gói" kiểm `schema` và `version`, gọi `__studio.restore()` rồi nạp preset.
**File chính:** `src/studio/perfhud.ts`; `src/studio/qa.ts`; `src/studio/perf.ts`; `tools/vite-studio-qa.ts`; `vite.config.ts`; `src/main.ts`; `src/studio/studio.ts`; `tests/studio-workshops.mjs`; `docs/studio.md`; `docs/testing.md`
**Đạt khi:**
- `node tests/studio-workshops.mjs work/<name> qa` qua. Tắt hit-stop: `A1` của Rin trên hình nộm ở bước cố định ngắn đi đúng tổng `stops` của `ticks.ts`, sai tối đa 1 frame. Rung 0: độ lệch chuẩn vị trí mắt camera trong cửa sổ trúng đòn dưới 1e-4 m.
- 10 giây phát với HUD mở: HUD tạo tối đa 40 bản ghi mutation và 0 bản ghi `childList`; số lệnh vẽ và tam giác bằng `renderer.info.render` của cùng frame.
- Nạp cùng một mục hai lần cho cùng `gpuBytes`; đi `rin`, `qing`, `rin` thì số này ghi vào log (cổng cứng về mốc là của G9d).
- `P` ghi 1 PNG đúng cỡ bộ đệm vẽ, không một màu; chuỗi 60 frame ghi 60 file số frame liên tiếp; hai lần chụp một nguồn `pure` cho sha256 như nhau.
- Xuất rồi nhập ở trang mới: `snapshot()` bằng nhau như phép thử của L7; plugin trả 403 với `Origin` khác site; 0 file mới ngoài `work/studio/qa/` (`git status --porcelain`).
**Rủi ro:**
- Ước lượng bộ nhớ khác số thật của driver: chỉ dùng để so trước và sau, nhãn ghi rõ "ước lượng".
- Đọc canvas gây khựng: chỉ đọc khi bấm chụp, không bao giờ theo khung hình.
- `src/main.ts` do phiên Xiao sửa cùng lúc: hai trường `stop`, `shake` vào chung một commit nhỏ, kiểm `git diff --quiet` trước.

### X1 · Báo cáo khả thi WebGPU
**Mục tiêu:** Viết một báo cáo về chi phí chuyển từ WebGL2 sang `WebGPURenderer` của three 0.180. Không chuyển renderer, không thêm dependency.
**Việc làm:**
- Kiểm kê bằng lệnh lặp lại được: số `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile` và chỗ vá chuỗi GLSL (như `replace('void main()', ...)` ở `src/blade-style.ts`) trong `src/` và `src/vfxlib/`; chuỗi hậu kỳ của `src/render.ts`; shader trọng số của `rig.ts`.
- Mẫu thử chỉ nằm trong `work/x1-webgpu/`: một trang có một nhân vật và Lưới trung tính chạy `WebGPURenderer`, đo thời gian khung và đọc thông tin renderer.
- Đối chiếu luật của Studio: `compileAsync` và luật 0 program link, `renderer.info`, 98 hiệu ứng tham khảo (đều là GLSL cho WebGL), phiên bản Chrome trên máy này.
- Viết `docs/webgpu-feasibility.md`: bảng theo từng phần, số vòng ước tính, rủi ro, đề xuất và điều kiện để xem lại.
**File chính:** `docs/webgpu-feasibility.md`; `work/x1-webgpu/`
**Đạt khi:**
- Mọi con số trong báo cáo có lệnh tạo ra nó đi kèm và chạy lại cho cùng số.
- `git diff --stat` của vòng chỉ có `docs/` và `STUDIO_LOOP_LOG.md`; `package.json` không đổi; `node tools/test/docs.mjs` qua.
**Rủi ro:**
- Mẫu thử dễ kéo thành việc chuyển renderer: giới hạn trong `work/`, một phiên làm việc.

## 8. Thư viện VFX của skill vào Studio

### Thiết kế

- **Nguồn và đích.** Thư viện là `.agents/skills/aaa-combat-vfx/assets/library`: 238 file trong git, 46,8 MB, đang khớp từng byte với commit `28ceb0b`. Sau V9 thư mục này rỗng và bị xóa khỏi HEAD. Bản niêm phong lấy lại bằng tag `vfx-library-frozen`.
- **Mã nằm ở đâu.** 25 module chạy được (171.051 byte mã nguồn) dời bằng `git mv` sang `src/vfxlib/`, giữ đuôi `.mjs`, thêm file kiểu `.d.mts` bên cạnh. Phòng, bộ chuyển và bảng điều khiển là TypeScript mới trong `src/studio/vfx/`. File bên thứ ba dời nguyên byte sang `vendor/` ở gốc repo. Lõi `spec-check` và `seek-check` ở lại thư mục `scripts/` của skill; Studio import từ đó, nên skill vẫn tự kiểm được một mình.
- **Mở niêm phong có ghi nhận.** V0 sửa `references/archive-policy.md`, mục "Frozen Studio" của `SKILL.md` và `references/studio.md` trong một commit, rồi ghi một dòng vào `SESSION-STATE.md`. Vòng nào đụng file của skill đều chạy `git diff --quiet -- <file>` trước và ghi vào mục 3 của `SESSION-STATE.md`.
- **Bậc chuyển.** B1: module chạy nguyên trạng. B2: giao diện dựng lại bằng bộ UI của Studio, vẽ trong khung phòng (B2-phòng) hoặc trong cảnh Studio (B2-cảnh). B3: bỏ khỏi HEAD, còn ở tag. Không phần nào còn là trang riêng hay iframe.

| Phần của thư viện | Trở thành | Bậc | Vòng |
|---|---|---|---|
| Nền: `textures`, `shaders`, `slash`, `particles`, `impact`, `cinematic` | `src/vfxlib/`, dùng chung cho mọi phòng | B1 | V2 |
| Nhật thực: `lab.mjs`, `duel.mjs`, `eclipse-fx.mjs`, `qa.mjs` | Phòng thử `eclipse` | B1, B2-phòng | V2 |
| Lục thức, Nét chém, Thiên Lôi, Tứ Linh: 4 file `*-lab.mjs`, 7 module | Phòng `arts`, `brush`, `tempest`, `bloom`; bảng vẽ dùng chung | B1, B2-phòng | V7 |
| Nguyệt Môn, Long Ấn, Tam Ấn, Cẩm Lý: 4 file `*-lab.mjs`, 9 module | Phòng `moon`, `wyrm`, `trinity`, `koi` | B1, B2-phòng | V8 |
| Bàn phối: `prism-lab.mjs`, `prism.mjs` | Phòng `prism`, trình soạn bố cục | B1, B2-phòng | V9 |
| 00GameDevs: `gallery.mjs`, `collection.mjs`, `preview.mjs`, 98 file `.js` (42.424.165 byte) | Lưới 98 thẻ tham khảo; file ở `vendor/00gamedevs/` | B2-phòng; B2-cảnh có điều kiện | V3, V4 |
| Mẫu vật liệu: `materials/lab.mjs`, 67 file `.js` (3.872.772 byte) | Phòng `materials` với 66 mẫu; file ở `vendor/00gamedevs-materials/` | B2-phòng | V9 |
| Vỏ `studio.html`, 4 file build, 13 trang HTML | Thay bằng khu "Thư viện VFX", Vite và khung phòng | B3 | V2 đến V9 |
| Test của thư viện: `qa.mjs`, 9 file `*-test.mjs`, `studio-test.mjs`, `materials/check.mjs` | `tests/vfxlib.mjs`, `tests/studio-vfx.mjs`, `tests/vfx-vendor.mjs`, hai bài chạy dài | chuyển | V2 đến V9 |
| Hợp đồng, mẫu và script của skill (`references/`, `assets/*.json`, `scripts/`) | Ở lại skill; tab "Hồ sơ" đọc và gọi chúng | ở lại | V5, V6 |

- **98 hiệu ứng và 66 mẫu vật liệu là tài liệu tham khảo.** Mỗi mục mang `origin: "vendor"` và nhãn "Tham khảo, không phải hiệu ứng của Vesper". Chúng không gắn được vào bộ chiêu của nhân vật và không mở được hồ sơ. File giữ nguyên từng byte, kèm sha256 trong `manifest.json` và ghi chú MIT trong từng file.
- **Cách phát.** Plugin `tools/vite-vfx-vendor.ts` kiểm sha256 và dòng "The MIT License" lúc khởi động, rồi phát file nguyên văn, không qua Rollup. Studio nạp từng file bằng `import()` của trình duyệt. Một import map trỏ `three` về chính bản three của ứng dụng, vì hai bản three trên một renderer sẽ trùng id. Mặc định theo câu 5 ở mục 9: chỉ phát ở dev và preview, bản build không chứa file nào. Trang `studio/00gamedevs.html` (35.620.474 byte trong `dist/` ngày 18-12) bị bỏ ở cả hai phương án.
- **"Đặt vào cảnh"** chỉ hiện với hiệu ứng link 0 program sau `warm()`; danh sách đạt nằm ở `tools/studio/vfx-scene-ok.json`, do bài chạy dài sinh ra. Hiệu ứng còn lại chỉ xem trong khung phòng. Bộ chọn điểm neo có: vị trí nhân vật, mũi kiếm, chuôi, điểm gắn của rig.

```ts
// src/studio/vfx/source.ts
export type Scrub = "pure" | "resim" | "live"; export type Outcome = "hit" | "miss" | "cancel" | "block";
export interface EffectSource {
  readonly id: string; readonly name: string; // id: "game:rin:E" | "clip:rin:Held_Burst" | "spec:rin04-e" | "lib:koi" | "vendor:fireball" | "mat:oil-paint"
  readonly origin: "game" | "spec" | "library" | "vendor"; readonly stage: "scene" | "room"; readonly scrub: Scrub;
  readonly fps: number; readonly frames: number; readonly loop: boolean; readonly root: T.Object3D | null; // null với nguồn live
  readonly markers: readonly { frame: number; kind: string }[]; readonly outcomes: readonly Outcome[];
  readonly licence?: { spdx: "MIT"; holder: string; page: string; sha256: string };
  layers(): { id: string; name: string; on: boolean }[]; setLayer(id: string, on: boolean): void;
  warm(gl: T.WebGLRenderer, camera: T.Camera, scene: T.Scene): Promise<void>; // sau warm, phát không link program nào
  seek(frame: number, state: { outcome: Outcome; cancelAt: number }): void; at?(): number | undefined; dispose(): void;
}
export interface LabHost { readonly id: string; readonly title: string; mount(el: HTMLElement, ctx: LabCtx): Promise<void>; unmount(): void; sources(): EffectSource[]; state?(): unknown } // src/studio/vfx/labhost.ts
```

- **Sáu bộ chuyển** trong `src/studio/vfx/adapters/`: `game.ts` bọc các mục của `src/studio/fxlist.ts` (live). `clip.ts` cho hiệu ứng chạy theo thời gian clip như bộ Rin04, `src/tsvk/heaven.ts`, `src/sword-rig.ts` với `uProgress` (pure; phép phát hai lần chỉ ra chỗ chưa đúng). `frame.ts` cho hợp đồng khung hình `create(T, opt)` của skill (pure). `stage.ts` cho sân của thư viện tính theo giây (pure; lớp tàn lửa của Nguyệt Môn là resim). `vendor.ts` cho `createVFX(options)` có `update(dt)` (resim). `material.ts` cho mẫu vật liệu (pure).
- **Giao diện báo loại tua.** `pure` (hình chỉ phụ thuộc số khung): thanh tua kéo tự do. `resim` (muốn lùi phải đặt lại rồi chạy bước cố định): kéo được, có nhãn "mô phỏng lại"; hiệu ứng dài hơn 120 khung chỉ áp giá trị khi thả tay. `live` (trận đấu giữ đồng hồ): thanh có `data-scrub="live"`, gạch chéo, không kéo được, chú thích "Chiêu này chạy bằng trận đấu: chỉ phát lại từ đầu"; "Về khung N" là phát lại rồi chạy N bước cố định, có đếm tiến độ.
- **Khung phòng và `LabHost`.** Phòng không nằm trong cây mục. Phòng gắn vào ô khung hình `[data-ui="viewport"]` qua `LabHost`; `ctx` cấp bảng thuộc tính, đồng hồ khung hình, đăng ký lệnh, thông báo và tiến độ. `src/studio/vfx/viewport.ts` dựng renderer WebGL thứ hai trên canvas `.vx-view`, cùng một bản three, với đèn và bloom riêng của phòng; rời phòng thì gọi `forceContextLoss()`. Nhờ vậy cảnh Studio không thêm đèn và không biên dịch lại shader. Lưới thẻ nằm ở bảng dưới, nên nhân vật vẫn đứng trên sân khi bạn duyệt thư viện. Mọi nút là một lệnh (`data-cmd`) dựng bằng bộ UI của các vòng L; giá trị theo khung hình ghi thẳng vào uniform. Trước khi vỏ chia vùng của L4 có mặt, phòng và nguồn chỉ mở qua `window.__studio.vfx`.
- **Trình duyệt hay Node.** Chạy trong trình duyệt: `spec-check`, `seek-check`, làn lớp, phát hai lần, đo hiệu năng, ảnh tĩnh. Chạy bằng Node qua plugin `tools/vite-studio-vfx.ts` (chỉ máy này, chỉ dev và preview): đọc ghi dưới `work/vfx-ref/`, `capture.mjs`, `measure.mjs`, `compare.mjs`, `audit.mjs`. Không có đường nào ghi `log.md`: duyệt vẫn qua trò chuyện. Hoãn, không thuộc bản 2: job `motion-kit.mjs` và `compare-motion.mjs`, số đo kích cỡ trên màn hình từ `screen_lod.mjs`, khung xem video tham chiếu.
- **Ngân sách (cổng cứng).** Không file nào của thư viện nằm trong chunk tải đầu, và danh sách file JS tải đầu không đổi sau mỗi vòng V. JS tải đầu tăng tối đa 6 KB mỗi vòng. Ngoại lệ duy nhất là V3: chunk mặt nạ `export * from "three"` làm mất tree-shaking của three, nên `three-core-*.js` cộng `webgl-*.js` tăng tối đa khoảng 144 KB (bản đủ 720.032 byte trừ 575.727 byte hiện nay); V3 đo số thật, trần 160 KB. Mở một hiệu ứng tải đúng 1 file. Nhiều nhất 2 ngữ cảnh WebGL. Phát sau `warm()` link 0 program. Số program của renderer chính không đổi sau khi mở rồi đóng phòng. Kích thước từng chunk phòng được đo và ghi ở vòng của nó. Thời gian khung hình và thời gian cổng chỉ ghi lại và so với bản build trước.

### V0 · Mở lại thư viện trên giấy tờ và đo mốc
**Mục tiêu:** Gỡ niêm phong trong chính tài liệu của skill, giữ đường quay về bản niêm phong, và ghi các số mốc để các vòng sau so. Chưa dời file nào của thư viện.
**Việc làm:**
- Kiểm `git rev-parse vfx-library-frozen` in ra `28ceb0b…` (tag do P0 tạo) và `git diff --quiet -- .agents/skills/aaa-combat-vfx` sạch trước khi sửa.
- `references/archive-policy.md`: đổi tiêu đề "Frozen Studio and retained library"; thay đoạn "Freeze in place…" bằng ghi nhận mở lại ngày 19-12-2026 theo yêu cầu của bạn; sửa bốn dòng bảng (Studio, Gallery, Techniques, Evidence) theo chỗ ở mới; giữ câu "Keep hashes, attribution and licenses intact". Lệnh kiểm lệch mới: `git diff -M100% --name-status vfx-library-frozen HEAD` chỉ có dòng `R100` và `D` cho file của thư viện.
- `SKILL.md`: mục "## Frozen Studio" (dòng 55 đến 57) thành "## Studio and library", trỏ sang khu "Thư viện VFX". `references/studio.md` dòng 5: thay câu "**Frozen archive.**".
- `SESSION-STATE.md`: thêm một dòng ở mục 1 (mở lại, tag, ngày); sửa dòng "Workflow 13 bước 00–12" thành 22 bước 00 đến 21; ghi ở mục 3 rằng các vòng V sẽ dời file trong skill.
- Chạy cổng một lần và ghi vào `STUDIO_LOOP_LOG.md`: thời gian `vite build`, thời gian cả cổng, số byte của `studio-*.js`, `index-*.js`, `three-core-*.js`, `webgl-*.js`, `studio/00gamedevs.html`, và danh sách file JS tải đầu.
**File chính:** `references/archive-policy.md`, `SKILL.md`, `references/studio.md` của skill; `SESSION-STATE.md`; `STUDIO_LOOP_LOG.md`.
**Đạt khi:**
- `git diff --exit-code 28ceb0b -- .agents/skills/aaa-combat-vfx/assets/library` vẫn rỗng (238 file).
- `python .agents/skills/aaa-combat-vfx/scripts/test_upgrade.py` và `node .agents/skills/aaa-combat-vfx/scripts/test.mjs` qua.
- `grep -c "Frozen Studio" .agents/skills/aaa-combat-vfx/SKILL.md` in ra 0.
- `STUDIO_LOOP_LOG.md` có đủ bảy số mốc và danh sách file; cổng đầy đủ xanh.
**Rủi ro:**
- `test_upgrade.py` cần Pillow. Nếu máy thiếu thì chỉ chạy phần `test_links` và ghi rõ trong nhật ký.
- Phiên khác cũng sửa `SESSION-STATE.md`: chỉ thêm và sửa đúng dòng, không dàn lại đoạn.
**Cần bạn duyệt:** Câu 4 ở mục 9: yêu cầu ngày 19-12 chính là "yêu cầu riêng, rõ ràng" mà `archive-policy.md` đòi để mở lại thư viện.

### V1 · Một hợp đồng hiệu ứng; chiêu của Studio thành nguồn
**Mục tiêu:** Vòng này chạy ở giai đoạn 4, trước A2 đến A5 và trước V2 đến V9. Nó đưa vào `EffectSource`, đồng hồ khung hình và ba bộ chuyển đầu, chưa dùng mã nào của thư viện. Sau vòng, timeline, phát hai lần, đo hiệu năng và so sánh chạy được trên chiêu của game (live), hiệu ứng theo clip và một mẫu hợp đồng khung hình (pure).
**Việc làm:**
- Thêm `src/studio/vfx/source.ts` và `player.ts`. Đồng hồ được gọi trong hàm `each()` của `src/studio/studio.ts`, ngay sau `replay.step(raw)`, nên khi chạy bước cố định nó tiến đúng 1/60 giây.
- `adapters/game.ts` bọc từng mục `FX` của `src/studio/fxlist.ts`, phát bằng `runFx`. `adapters/clip.ts` gọi `host.playClip(name)` rồi `host.seek(f / fps)`. `adapters/frame.ts` bọc `create(T, opt)`; nguồn mẫu là `assets/effect.sample.mjs` của skill, import tại chỗ, kèm file kiểu `effect.sample.d.mts`.
- Tách lõi ngay trong skill: `scripts/seek-core.mjs` chứa `snapshot()` và `check()`, không import `node:`, kèm `seek-core.d.mts`. `seek-check.mjs` giữ phần dòng lệnh và xuất lại hai hàm. Kiểm `git diff --quiet` trước, ghi mục 3 của `SESSION-STATE.md`.
- `src/studio/timeline.ts`: chỉ thêm trường `fps?: number` vào `Clip` (nếu L5 đã thêm thì dùng lại). Không gán giá trị cho clip nào và không đổi dòng đọc khung; hai việc đó thuộc L5.
- Khu "Kỹ năng VFX": đầu mục nguồn `.vx-source`, thuộc tính `data-scrub` trên `.st-scrub`, nhãn cho resim và live, danh sách lớp `.vx-layer[data-layer]`. Thêm `src`, `outcome`, `cancelAt`, `layers` vào trạng thái lưu của L7. Mở `window.__studio.vfx = { sources, active, pick, seek, layers, setLayer, seekCheck }`.
- `tests/studio.mjs`: tách hằng `ITEMS` (mục trên sân, vẫn qua vòng kiểm khung hình) khỏi hằng mới `SOURCES` (nguồn hiệu ứng, kiểm qua `__studio.vfx.sources()`); nguồn thư viện không bao giờ là `.st-item`. Tạo `tests/studio-vfx.mjs` (port 14241, bắt buộc truyền `DIST`, `chromium.launch` có `--mute-audio`) và thêm một dòng vào `tools/test/suite.sh`.
**File chính:** `src/studio/vfx/source.ts`, `player.ts`, `adapters/game.ts`, `adapters/clip.ts`, `adapters/frame.ts`; `src/studio/timeline.ts`; `src/studio/studio.ts`; `tests/studio-vfx.mjs`; `tests/studio.mjs`; `scripts/seek-core.mjs` của skill.
**Đạt khi:**
- Với mục `rin`, `__studio.vfx.sources()` trả đúng số mục `FX.rin` (10 ở HEAD hôm nay), tất cả là `live`; `.st-scrub[data-scrub="live"]` không kéo được.
- Với nguồn mẫu: `seek(40)` hai lần cho `changed` bằng 0; `seek(10)`, `seek(80)`, `seek(10)` trả lại đúng hình đầu; `seekCheck()` không báo lỗi.
- `node .agents/skills/aaa-combat-vfx/scripts/seek-check.mjs .agents/skills/aaa-combat-vfx/assets/effect.sample.mjs` thoát mã 0; `scripts/test.mjs` của skill vẫn qua.
- Sau `warm()`, phát mẫu 120 khung link 0 program; ở khung 44 mẫu thêm đúng 2 lệnh vẽ (một `Mesh` vòng và một `Points`).
- Phát một nguồn pure trong 2 giây: DOM thay đổi không quá 1 lần mỗi khung (đếm bằng `MutationObserver`).
- Danh sách file JS tải đầu không đổi; JS tải đầu tăng không quá 6 KB; `node tests/studio-vfx.mjs work/<tên>` và cổng đầy đủ xanh.
**Rủi ro:**
- `src/studio/studio.ts` dùng kiểu xuống dòng CRLF và nhiều phiên cùng sửa: sửa một đoạn, giữ CRLF.
- Mẫu gắn vào cảnh Studio. Nó chỉ dùng `MeshBasicMaterial` và một `ShaderMaterial` cho hạt, không có đèn; bài test kiểm `renderer.info.programs.length` chỉ tăng trong `warm()`.

### V2 · Khung phòng và phòng đầu tiên, Nhật thực
**Mục tiêu:** Chứng minh cách làm "phòng thử" từ đầu đến cuối với nhóm phụ thuộc nhỏ nhất: dời module nền, dựng renderer thứ hai, `LabHost`, một phòng, chuyển bài test của nó, bỏ file offline của nó.
**Việc làm:**
- `git mv` tám module sang `src/vfxlib/`: `textures`, `shaders`, `slash`, `particles`, `impact`, `cinematic`, `duel`, `eclipse-fx`; thêm tám file `.d.mts`. Thêm một dòng vào `tools/test/deadcode.mjs` để file `.d.mts` được tính là khai báo như `.d.ts`.
- `src/studio/vfx/labhost.ts` và `viewport.ts`: canvas `.vx-view` nằm trong ô `[data-ui="viewport"]`, đổi cỡ theo `ResizeObserver` của ô. `EffectComposer` gồm `RenderPass`, pass riêng của phòng nếu có, `UnrealBloomPass` theo số của phòng, `OutputPass`. Không vẽ khi ẩn. Rời phòng gọi `forceContextLoss()` và `dispose()`.
- `src/studio/vfx/rooms.ts` (bảng phòng lấy từ `tabs` của `studio-build.mjs`) và `rooms/eclipse.ts` dựng lại `lab.mjs` (198 dòng) thành mô tả phòng: hai cảnh, bốn loại hạt, kết cục hit, miss, cancel (cancel từ 0,61 giây), vòng dài 2,2 giây. `adapters/stage.ts` đổi số khung sang giây.
- Khu "Thư viện VFX": danh sách "Phòng thử" `.vx-room[data-room]` trong danh mục. Mở phòng gọi `host.rate(0)`, đóng phòng trả tốc độ cũ. Thêm `open(id)`, `close()`, `rooms()` vào `__studio.vfx`.
- `src/studio/replay.ts` (`grab()`) và `src/studio/notes.ts` (`grab(host.canvas)`) lấy hình từ canvas đang hiện, để phát hai lần và ghi chú chụp đúng khung phòng. `src/studio/perf.ts` thêm `watch(scene)` cho cảnh của phòng.
- `tests/vfxlib.mjs` (Node, không cần trình duyệt, thêm vào `suite.sh`) và phần phòng trong `tests/studio-vfx.mjs` nhận các phép kiểm của `qa.mjs`. Xóa `lab.mjs`, `lab.html`, `qa.mjs`; sửa liên kết trong `references/library.md` và `references/eclipse.md` sang `../../../../src/vfxlib/`.
**File chính:** `src/vfxlib/` (8 module, 8 file `.d.mts`); `src/studio/vfx/labhost.ts`, `viewport.ts`, `rooms.ts`, `rooms/eclipse.ts`, `adapters/stage.ts`; `src/studio/replay.ts`, `notes.ts`, `perf.ts`; `tests/vfxlib.mjs`.
**Đạt khi:**
- `git diff -M100% --name-status vfx-library-frozen HEAD` cho `R100` với tám module đã dời.
- Trước khi mở phòng: 1 canvas, không yêu cầu nào tới chunk chứa `src/studio/vfx/rooms` hay `src/vfxlib`, kể cả dưới `?qa`. Mở `eclipse`: 2 canvas. Đóng: 1 canvas, và `info.programs.length` của renderer chính bằng trước khi mở.
- Khung ở 0,817 giây giống hệt sau khi sang 1,9 giây rồi quay lại (`changed` bằng 0). Mỗi lớp bật tắt đều đổi hình; hit và miss khác nhau ở 0,9 giây.
- Sau `warm()` của phòng, phát trọn 2,2 giây với mọi lớp và mọi kết cục link 0 program trong renderer của phòng.
- Ghi chú viết khi phòng đang mở lưu ảnh của canvas phòng; mở lại ghi chú cho hình lệch dưới ngưỡng `changed < 0.02` đang dùng trong `tests/studio-lab.mjs`.
- `test_upgrade.py` của skill qua; cổng xanh. Thời gian khung hình khi phòng mở được ghi và so hai lượt với bản build trước.
**Rủi ro:**
- Vòng lặp chính vẫn vẽ cảnh Studio bên dưới phòng. Nếu p95 xấu đi quá 15% ở cả hai lượt so thì thêm cờ bỏ vẽ cảnh chính khi phòng che kín ô khung hình, và ghi trong nhật ký.
- Chrome headless có thể từ chối ngữ cảnh GPU thứ hai khi máy bận: bài test phải báo lỗi rõ, không lặng lẽ bỏ qua.

### V3 · Phát 98 hiệu ứng tham khảo nguyên văn; bỏ trang 35 MB
**Mục tiêu:** File bên thứ ba rời skill mà không đổi byte nào, được nạp từng file một trong Studio bằng chính bản three của ứng dụng, và `vite build` thôi sinh `studio/00gamedevs.html`.
**Việc làm:**
- `git mv` cả thư mục `assets/library/00gamedevs` sang `vendor/00gamedevs` (100 file, gồm `manifest.json` và `.gitattributes` có `*.js -text`). Thêm `vendor/README.md`: nguồn, giấy phép MIT, "không sửa", cách cập nhật lấy từ `references/atlas.md`.
- `tools/vite-vfx-vendor.ts`: lúc khởi động kiểm sha256 và chuỗi "The MIT License" của từng file, sai thì dừng. Module ảo `virtual:vfx-vendor` cấp đường gốc và danh sách. Dev nạp từ `/vendor/00gamedevs/<id>.js`. Preview có middleware phát nguyên văn ở `/vfx-vendor/00gamedevs/<id>.js`. Build thêm hai chunk mặt nạ (`export * from "three"` và `three/addons/postprocessing/Pass.js`, năm file cần cái sau) và chèn import map vào đầu `<head>` qua `transformIndexHtml`, không sửa `index.html`. File chỉ được chép vào bản build khi bạn chọn phương án đó ở câu 5.
- `vite.config.ts`: xóa `atlasPage`, `atlas()`, middleware phát trang và `generateBundle` trong `studioRoute()`; đăng ký plugin mới; thêm `three/addons/postprocessing/Pass.js` vào `optimizeDeps.include`.
- `src/studio/vfx/adapters/vendor.ts` dựng lại `preview.mjs` (132 dòng): đặt lại rồi tiến từng bước 1/30 giây, dùng `seek` hoặc `seekVisual` nếu hiệu ứng có. `shots.ts` lấy nhãn và góc nhìn từ `collection.mjs` và `gallery.mjs`. Mỗi nguồn có `origin: "vendor"`, `licence` và nhãn "Tham khảo, không phải hiệu ứng của Vesper".
- Khu "Thư viện VFX": danh sách 98 tên có ô tìm. Chọn một tên thì nạp file bằng `import()` và xem trong khung phòng, không tone mapping, không bloom. Nút "00GameDevs ↗" trong `src/studio/studio.ts` (đang gọi `window.open`) thành lệnh mở khu này.
- `tests/vfx-vendor.mjs` (Node, trong cổng): băm 98 file trong `vendor/00gamedevs/` so với `manifest.json`. `tests/studio-vfx.mjs`: sáu mẫu. `tests/vfx-vendor-all.mjs` (ngoài cổng, port 14242): cả 98, chạy một lần trước khi xóa `gallery.mjs`, `gallery.html`, `gallery-build.mjs`, `gallery-test.mjs`, `collection.mjs`, `preview.mjs`. Sửa liên kết trong `references/atlas.md` và `references/techniques.md`.
**File chính:** `vendor/00gamedevs/`; `tools/vite-vfx-vendor.ts`; `vite.config.ts`; `src/studio/vfx/adapters/vendor.ts`, `shots.ts`, `library.ts`; `tests/vfx-vendor.mjs`; `tests/vfx-vendor-all.mjs`.
**Đạt khi:**
- `work/<tên>/studio/00gamedevs.html` không tồn tại. `git diff -M100% --name-status vfx-library-frozen HEAD -- vendor` chỉ có dòng `R100`.
- 98 file `.js` tổng 42.424.165 byte. Với sáu mẫu, sha256 của nội dung nhận qua preview bằng mục trong `manifest.json`.
- Không chunk nào trong `work/<tên>/assets` chứa chuỗi `__vfxModule` (chuỗi có trong cả 98 file).
- Sáu mẫu (`fireball`, `dark-annihilation-beam`, `impact-frame`, `interactive-ground-fog`, `thunderstorm`, `stellar-explosion`): tua năm điểm, `gl.getError()` bằng 0, không lỗi trang, hình khác nền; `fx.group` là `Object3D` của chính ứng dụng.
- Mở Studio mà không vào khu "Thư viện VFX": không yêu cầu nào dưới `/vfx-vendor/` hay `/vendor/`, kể cả dưới `?qa`.
- `three-core-*.js` cộng `webgl-*.js` tăng không quá 160 KB so với mốc V0; số thật và thời gian `vite build` được ghi cạnh mốc V0. Cổng xanh.
**Rủi ro:**
- Import map phải đứng trước mọi thẻ script module, và hai chunk mặt nạ phải dùng chung bản three với ứng dụng. Nếu Vite 7 không làm được thì dừng vòng và báo; không tự chuyển sang gói bằng Rollup, vì byte phát ra sẽ khác bản gốc.
- `dark-annihilation-beam` có lỗi dispose đã biết trên three 0.180: chờ `warm()` xong mới dispose và vẽ theo đường thường như `preview.mjs`.
**Cần bạn duyệt:** Câu 5 ở mục 9 (file bên thứ ba chỉ ở dev và preview, hay vào cả bản build), và thư mục mới `vendor/` ở gốc repo.

### V4 · Lưới thẻ, tìm kiếm, thử trên sân có điểm neo
**Mục tiêu:** Biến 98 hiệu ứng thành thư viện duyệt được: lưới có hình, bộ lọc, giấy phép, bản xem trung thực trong khung phòng. Hiệu ứng nào đạt thì thử được ngay trên nhân vật đang đứng trên sân, gắn vào mũi kiếm, chuôi, điểm gắn hoặc vị trí nhân vật.
**Việc làm:**
- `tools/studio/vfx-thumbs.mjs` (headless, tắt tiếng, port 14244, chạy trên một bản build): tua từng hiệu ứng tới thời điểm chụp, đọc ảnh 256x144, ghép atlas WebP 10x10 vào `vendor/thumbs/00gamedevs.webp` kèm `thumbs.json` (id, ô, sha256 của file gốc). Plugin phát atlas ở `/vfx-vendor/thumbs/`.
- `src/studio/ui/thumbgrid.ts` (lưới ảo hóa, ô 160x90) và `library.ts`: 98 thẻ `.vx-card[data-fx]` ở bảng dưới của khu "Thư viện VFX", nên sân và nhân vật vẫn hiện phía trên. Thẻ có tên, nhãn tiếng Việt, nhóm, thời lượng và nhãn tham khảo. Tìm không cần dấu; lọc theo mười nhóm của `gallery.mjs`.
- Bảng thuộc tính của thẻ: "MIT · © 2026 00GameDevs", liên kết `page`, 12 ký tự đầu của sha256, three của nhà cung cấp 0.187.0 so với 0.180.0 của dự án. Không có nút gắn vào bộ chiêu, không có nút tạo hồ sơ.
- "Đặt vào cảnh": chỉ hiện khi id có trong `tools/studio/vfx-scene-ok.json`. Tạo một bản thứ hai của hiệu ứng trong `host.scene`, ẩn mọi con có `isLight`. Bộ chọn điểm neo: "Vị trí nhân vật" (`host.pos`), "Mũi kiếm" (ba số đầu của `host.tip()`), "Chuôi" và "Điểm gắn" (xương do `sockets()` của `src/studio/rig.ts` trả về), kèm độ lệch và tỉ lệ. Vị trí cập nhật mỗi khung; hiệu ứng phát cùng clip đang chọn.
- Chi phí riêng của hiệu ứng: `src/studio/perf.ts` thêm phép đo chênh lệch. Cùng các khung, một lượt ẩn `root`, một lượt hiện; báo hiệu số lệnh vẽ, tam giác và program. Thẻ, phòng và tab "Hồ sơ" dùng chung số này. Nguồn live không có `root` thì ghi rõ "số của cả khung hình".
- `tests/vfx-vendor-all.mjs` chạy cả 98 trong cảnh Studio và ghi `vfx-scene-ok.json`: đạt khi lượt phát thứ hai sau `warm()` link 0 program và số đèn của cảnh không đổi.
**File chính:** `tools/studio/vfx-thumbs.mjs`; `vendor/thumbs/`; `src/studio/ui/thumbgrid.ts`; `src/studio/vfx/library.ts`; `src/studio/perf.ts`; `tools/studio/vfx-scene-ok.json`.
**Đạt khi:**
- Lưới có 98 thẻ; tìm "impact-frame" còn 2; lọc nhóm `screen` còn 2. Mở lưới tải đúng 1 ảnh, atlas không quá 1,5 MB, 0 yêu cầu file `.js` dưới `/vfx-vendor/`.
- Chọn một thẻ tải đúng 1 file hiệu ứng. Mọi sha256 trong `thumbs.json` bằng `manifest.json`.
- `fireball` đặt ở mũi kiếm của Qingxiao trong clip `Stringblade_2`: ở ba khung lấy mẫu, gốc hiệu ứng cách `host.tip()` không quá 5 cm; lượt phát thứ hai link 0 program; số đèn của cảnh không đổi. Nhân vật vẫn hiện trong lúc lưới mở.
- Số chênh lệch lệnh vẽ của mẫu hợp đồng khung hình ở khung 44 bằng 2.
- Với hiệu ứng không có trong `vfx-scene-ok.json`, DOM không có nút "Đặt vào cảnh". Cổng xanh.
**Rủi ro:**
- Hiệu ứng bên thứ ba giả định không tone mapping; trong cảnh Studio chúng đi qua ACES và bloom nên màu khác. Thẻ ghi rõ điều này; bản trung thực là khung phòng.
- Vòng phải kiểm trước xem rig của Rin và Qingxiao có xương khớp mẫu `SOCKET` cho chuôi không. Nếu không, thêm `hilt()` cạnh `tip()` trong `StudioHost` (một dòng ở `src/main.ts`, kiểm `git diff --quiet` trước).

### V5 · Tab "Hồ sơ": brief, spec, làn lớp, ngân sách, phép kiểm
**Mục tiêu:** Đưa quy trình 22 bước của skill và các hợp đồng của nó lên màn hình cho từng hiệu ứng của Vesper. Tab chỉ đọc và ghi dưới `work/vfx-ref/`, chỉ hiện trạng thái duyệt, không có nút duyệt và không có điểm cuối duyệt.
**Việc làm:**
- Tách lõi ngay trong skill: `scripts/spec-core.mjs` chứa các hằng, `check(spec)` và `toReference(spec, f)`, không import `node:`, kèm `spec-core.d.mts`. `spec-check.mjs` giữ phần dòng lệnh và xuất lại, nên `measure.mjs`, `compare.mjs` và `test.mjs` không đổi. Kiểm `git diff --quiet` trước.
- `tools/vite-studio-vfx.ts` (dev và preview; chỉ nhận địa chỉ máy này và yêu cầu cùng nguồn): `GET /__studio/vfx/effects`, `GET /__studio/vfx/effect?id=`, `PUT` cho `brief.md` và `spec.json` (bản trước đó được giữ thành `<tên>.r<n>.<đuôi>`), `POST` ảnh tĩnh. Mọi đường dẫn phải nằm trong `work/vfx-ref/`. Không có đường nào ghi `log.md`.
- `POST /__studio/vfx/effect { character, effect, from }` tạo thư mục `work/vfx-ref/<character>/<effect>/` với `brief.md` lấy từ `assets/brief.template.md`. Hai tên chỉ gồm chữ thường, số và gạch nối. Nút "Tạo hồ sơ từ hiệu ứng này" chỉ có trên nguồn `origin` là `game` hoặc `spec`. Brief được điền sẵn id nguồn, clip, số khung, mốc, điểm neo và chi phí đã đo.
- `src/studio/vfx/dossier.ts`, tab `[data-ui="tab:dossier"]` ở bảng dưới của khu "Kỹ năng VFX": brief; 22 dòng bước 00 đến 21 với trạng thái đọc từ `log.md` và file mong đợi đã có hay chưa; trình sửa spec có kết quả `spec-check` cạnh từng trường; làn trên timeline (mỗi lớp một thanh `birth`, `peak`, `end`, cùng nhịp, mốc, khung chính); dòng ngân sách so `spec.budget.drawCalls` với số chênh lệch của V4.
- Ảnh tĩnh chụp trong trình duyệt ở các khung nhấn và khung chính: tắt lớp hiệu ứng (`pose-<f>.png`), bật (`take-<f>.png`), bốn góc quay quanh (`orbit-<n>.png`). Nút xem xám, tắt bloom, giảm chớp.
- Phần hồ sơ trong `tests/studio-vfx.mjs` dùng thư mục mẫu trong thư mục tạm, đổi gốc bằng biến môi trường như `STUDIO_NOTES_DIR`. `references/workflow.md` thêm ghi chú "trong Studio" cho từng nhóm bước.
**File chính:** `tools/vite-studio-vfx.ts`; `src/studio/vfx/dossier.ts`; `scripts/spec-core.mjs` của skill; `vite.config.ts`; `tests/studio-vfx.mjs`.
**Đạt khi:**
- `spec-check.mjs` chạy trên `assets/spec.sample.json` thoát mã 0 như trước; spec có `birth` lớn hơn `peak` hiện cùng một câu báo trong tab và ở dòng lệnh.
- Với thư mục mẫu: 22 dòng bước; số làn bằng số lớp của spec; `PUT` ra ngoài `work/vfx-ref/` trả 403; `PUT` hay `POST` nhắm vào `log.md` trả 403; yêu cầu từ địa chỉ khác máy trả 403.
- `POST /__studio/vfx/effect` tạo đúng 1 file `brief.md`; gọi lần hai cùng tên trả 409 và không ghi đè; với nguồn `vendor` trả 400.
- Tab không có nút duyệt: 0 phần tử có `data-cmd` chứa `approve`. Khi tab đóng, nó gây 0 lần DOM thay đổi mỗi khung.
- `test_upgrade.py`, `scripts/test.mjs` của skill và cổng đầy đủ xanh.
**Rủi ro:**
- `work/` nằm ngoài git và bị `tools/work-prune.mjs` dọn: tab hiện "Chưa có hồ sơ" khi thiếu thư mục, coi thiếu `log.md` là chưa duyệt gì, và ghi rõ trạng thái duyệt chỉ có trên máy này.
- Điểm cuối ghi file trên server dev: chỉ máy này, kiểm `Origin`, không có trong bản build tĩnh.

### V6 · Chạy script Node của skill từ tab "Hồ sơ"
**Mục tiêu:** Chạy các script dùng ffmpeg và Playwright của skill từ tab "Hồ sơ" và hiện kết quả tại chỗ. Điểm cuối không bao giờ đứng chờ khóa của cổng. Đường QA giữ nguyên `?qa&story=0`; `capture.mjs` không bị sửa.
**Việc làm:**
- `tools/vite-studio-vfx.ts`: `POST /__studio/vfx/job { tool, args }` với danh sách cho phép `capture`, `measure`, `compare`, `audit`. Tham số được kiểm: nhân vật và chiêu của `capture` phải là khóa trong `assets/capture.json`, `--out` bị ép vào `work/vfx-ref/`, số được đọc lại thành số. Mỗi lúc một job. `GET /__studio/vfx/job` trả trạng thái và 200 dòng log cuối.
- Khóa: chỉ `capture` và `measure` cần khóa đo. Plugin tự tạo `work/.perf-lock` bằng cờ `wx`, cùng file và cùng cách tạo như `tools/test/locked.sh`, nhưng không gọi `locked.sh`. Nếu file đã có thì trả 409 ngay, kèm nội dung khóa. Xong việc chỉ xóa khóa khi nội dung còn là của mình. `compare` và `audit` chạy không khóa.
- `dossier.ts`: nút ở bước 01, 10, 18, 19 ("Quay bản sạch", "Đo", "So sánh", "Kiểm sự kiện"). Kết quả hiện tại chỗ: `compare.md` thành bảng, `accents.png` và `strip.png` là ảnh, `clean.mp4`, `take.mp4`, `compare.mp4` trong thẻ `<video muted>`.
- Bước 20, "Đo hiệu năng": chạy bảng hiệu năng ba kiểu trên nguồn đang chọn (tắt hết lớp, lớp lõi, đủ lớp), mỗi kiểu một lần nguội và ba lần lặp; ghi `perf.md` (thiết bị, độ phân giải, trung vị, p95, khung xấu nhất, lệnh vẽ, program sau `warm()`).
- Xiao: `assets/capture.json` hôm nay chỉ có `rin04` với bốn chiêu `E`, `K`, `R`, `Held_Burst`. Vòng này không thêm khối cho Qingxiao. `capture.mjs` chỉ nhận một tên lớp hiệu ứng, còn hiệu ứng của Xiao nằm dưới nhiều gốc (`qingxiao_vfx`, `qingxiao_swarm`, "Xiao · Kiếm khí"), và file của Xiao không được đụng khi phiên Xiao còn chạy. Với nhân vật không có trong `capture.json`, nút "Quay bản sạch" tắt và ghi lý do. Chuẩn đo của Xiao vẫn ở `work/xiao-kit` (`measure.py`, `measure_ult.py`, `kit.json`).
**File chính:** `tools/vite-studio-vfx.ts`; `src/studio/vfx/dossier.ts`; `tests/studio-vfx.mjs`; `references/workflow.md` và `references/verification.md` của skill.
**Đạt khi:**
- Job có `--out` ngoài `work/vfx-ref/` hoặc tên công cụ lạ bị từ chối với mã 400.
- Khi `work/.perf-lock` đang có, `POST` job `capture` trả 409 trong 1 giây và không sinh tiến trình nào. Job thứ hai gửi khi job đầu đang chạy cũng trả 409.
- Trong cổng, điểm cuối được kiểm bằng `compare.mjs --dry-run` trên thư mục mẫu, và cổng không treo.
- Vòng không có commit nào đụng `scripts/capture.mjs`. Sau một job `capture`, không tiến trình nào còn nghe port 5263.
- Với mục Qingxiao, nút "Quay bản sạch" có `aria-disabled="true"` kèm lý do.
**Rủi ro:**
- Điểm cuối sinh tiến trình: chỉ máy này, danh sách cho phép, tham số được kiểm, mỗi lúc một job, không có trong bản build tĩnh.
- `capture.mjs` mở Vite và Chrome riêng trên cùng GPU với tab Studio: hình thì đúng, thời gian khung hình thì không. Số của bước 20 lấy từ bảng hiệu năng trong Studio khi máy rảnh.

### V7 · Phòng nhóm A: Lục thức, Nét chém, Thiên Lôi, Tứ Linh
**Mục tiêu:** Chuyển bốn phòng, mỗi phòng một commit, cùng bảng vẽ dùng chung.
**Việc làm:**
- `src/studio/vfx/paintpad.ts`: nét vẽ bằng con trỏ trên canvas gắn với `CanvasTexture`, mực và tẩy, năm bước hoàn tác, nhập và xuất PNG.
- Lục thức: `git mv` `arts.mjs`, `arts-primitives.mjs`; `rooms/arts.ts` từ `arts-lab.mjs` (202 dòng). Mỗi chiêu trong `spells` là một nguồn `lib:arts:<id>`, có kết cục và `cancelAt`.
- Nét chém: `git mv` `brushes.mjs`, `brush-fx.mjs`; `rooms/brush.ts` từ `brush-lab.mjs` (187 dòng), dùng bảng vẽ.
- Thiên Lôi: `git mv` `tempest.mjs`; `rooms/tempest.ts` từ `tempest-lab.mjs` (168 dòng); pass của `ultimate()` vào composer của phòng.
- Tứ Linh: `git mv` `bloom.mjs`, `bloom-stage.mjs`; `rooms/bloom.ts` từ `bloom-lab.mjs` (220 dòng); pass của `regalia()` vào composer.
- Mỗi commit gồm: file `.d.mts`; nửa thuần của bài test cũ vào `tests/vfxlib.mjs`, nửa trình duyệt vào `tests/studio-vfx.mjs`; xóa `*-lab.mjs`, trang `.html` và `*-test.mjs` của phòng đó; sửa liên kết trong `references/arts.md`, `brush.md`, `tempest.md`, `bloom.md`. Mọi nút là lệnh dựng bằng bộ UI của Studio.
**File chính:** `src/vfxlib/` (7 module); `src/studio/vfx/paintpad.ts`; `rooms/arts.ts`, `brush.ts`, `tempest.ts`, `bloom.ts`; `tests/vfxlib.mjs`; `tests/studio-vfx.mjs`.
**Đạt khi:**
- Mỗi phòng: module dời chỉ có dòng `R100`; tua hai lần tới khung mà bài test cũ dùng cho hình giống hệt; mỗi lớp bật tắt đều đổi điểm ảnh; phát trọn sau `warm()` link 0 program; không lỗi trang hay lỗi GL.
- Bảng vẽ: một nét làm đổi texture và hình; hoàn tác trả lại mã băm trước; xuất PNG rồi nhập lại cho cùng mã băm.
- Mở lần lượt bốn phòng rồi rời: còn 1 canvas; `info.memory.geometries` và `textures` của renderer phòng về giá trị trước phòng đầu.
- Danh sách file JS tải đầu không đổi; kích thước chunk từng phòng được ghi vào nhật ký.
- Sau mỗi commit: `npx tsc --noEmit`, `deadcode.mjs`, `docs.mjs`, `tests/vfxlib.mjs`, `test_upgrade.py` qua. Cuối vòng cổng đầy đủ xanh.
**Rủi ro:**
- Bốn phòng trong một vòng: phòng nào kẹt thì giao ba phòng kia và chuyển phòng đó sang V8; file cũ của phòng chưa chuyển giữ nguyên.
- Pass viết cho composer của lab có thể đọc `tDiffuse` ở không gian màu khác: so một khung chính với ảnh dựng từ tag `vfx-library-frozen`.

### V8 · Phòng nhóm B: Nguyệt Môn, Long Ấn, Tam Ấn, Cẩm Lý
**Mục tiêu:** Chuyển bốn phòng nặng hơn, gồm lớp mô phỏng trên GPU, đồ thị nút và công cụ ghi điểm gắn.
**Việc làm:**
- Nguyệt Môn: `git mv` `moon-field.mjs`, `moon-motion.mjs`, `moon-stage.mjs`; `rooms/moon.ts` từ `moon-lab.mjs` (249 dòng). `moonStage(renderer)` nhận renderer của phòng. Mười lớp; lớp tàn lửa `embers` là resim. Thiếu `EXT_color_buffer_float` thì hiện "Đã tắt hạt GPU" như lab cũ.
- Long Ấn: `git mv` `wyrm-art.mjs`, `wyrm-stage.mjs`; `rooms/wyrm.ts` từ `wyrm-lab.mjs` (236 dòng). Vẽ flipbook trên bảng vẽ; đồ thị nút (`graphDefault`, `compileGraph`) thành biểu mẫu có nhập và xuất JSON.
- Tam Ấn: `git mv` `trinity-art.mjs`, `trinity-stage.mjs`; `rooms/trinity.ts` từ `trinity-lab.mjs` (406 dòng). Preset đi qua `validate()`; phép đo 30 khung thành một lượt của bảng hiệu năng.
- Cẩm Lý: `git mv` `koi-runtime.mjs`, `koi-stage.mjs`; `rooms/koi.ts` từ `koi-lab.mjs` (381 dòng). Vẽ flow map; hit, miss, cancel; pass `refraction()` vào composer; bảng điểm gắn từ `recordSockets`.
- Mỗi commit như V7: file `.d.mts`, chuyển test, xóa file lab cũ, sửa liên kết trong `references/moon.md`, `wyrm.md`, `trinity.md`, `koi.md`.
- Hai bộ điều khiển lớn nhất (`trinity-lab.mjs`, `koi-lab.mjs`) được chuyển thành dữ liệu mô tả nút, không chép từng dòng.
**File chính:** `src/vfxlib/` (9 module); `src/studio/vfx/rooms/moon.ts`, `wyrm.ts`, `trinity.ts`, `koi.ts`; `tests/vfxlib.mjs`; `tests/studio-vfx.mjs`.
**Đạt khi:**
- `tests/vfxlib.mjs` giữ nguyên các phép kiểm thuần của `koi-test.mjs`, gồm bể hai phần tử từ chối lần lấy thứ ba và kết quả của `eventCursor`.
- Nguyệt Môn: tua tới một thời điểm, lùi lại, rồi tới lại cho cùng một hình; lớp tàn lửa hiện nhãn "mô phỏng lại".
- Cẩm Lý: ở 1,12 giây, kết quả hit khác miss và cancel đúng như bài test cũ.
- Tam Ấn: phép đo 30 khung hiện thành một dòng trong bảng hiệu năng, có p95 và số lệnh vẽ.
- Mỗi phòng: phát sau `warm()` link 0 program; danh sách file JS tải đầu không đổi; kích thước chunk được ghi. Cuối vòng cổng đầy đủ xanh.
**Rủi ro:**
- Mô phỏng trên GPU ở renderer của phòng cần `EXT_color_buffer_float`; GL phần mềm có thể thiếu, khi đó bài test kiểm nhánh "Đã tắt hạt GPU".
- Không đụng file của Xiao. `createPool` và `eventCursor` chỉ được dời; game chưa dùng chúng.

### V9 · Bàn phối, mẫu vật liệu, đóng thư viện của skill
**Mục tiêu:** Chuyển trình soạn bố cục và phòng mẫu vật liệu, bỏ các file offline cuối cùng, để skill chỉ còn trỏ sang Studio.
**Việc làm:**
- Bàn phối: `git mv` `prism.mjs`; `rooms/prism.ts` từ `prism-lab.mjs` (373 dòng): các công thức `recipes`, vẽ mặt nạ 1024x256 trên bảng vẽ, số người thi triển với `budget(count, limit)`, nhập và xuất JSON qua `validate()` và `adaptPalette()`. Preset lưu như `src/studio/shaderlab.ts`: `localStorage` và file JSON.
- Mẫu vật liệu: `git mv` `materials/exports`, `manifest.json`, `three-r180.json` sang `vendor/00gamedevs-materials/` (70 file). Plugin thêm gói thứ hai: kiểm sha256 từng file và `sharedSHA256` của `shared.js`, phát nguyên văn. `rooms/materials.ts` từ `materials/lab.mjs` (420 dòng): 42 mẫu shader và 24 mẫu vật thể, `origin: "vendor"`, cùng nhãn tham khảo và cùng điều kiện "Đặt vào cảnh". Thêm `adapters/material.ts`.
- `tests/vfx-materials.mjs` (ngoài cổng, port 14243) nhận các phép kiểm của `materials/check.mjs`; ba mẫu vào `tests/studio-vfx.mjs`. Phần còn lại của `studio-test.mjs` (tổng của `budget`, `validate`, `adaptPalette`, đi qua mọi phòng, bố cục 1024x768) vào `tests/vfxlib.mjs` và `tests/studio-vfx.mjs`.
- Kiểm tag `vfx-library-frozen` còn đó, rồi xóa `prism-lab.mjs`, `prism.html`, `studio.html`, `studio-build.mjs`, `studio-test.mjs`, `build.mjs` và bốn file còn lại trong `materials/` (`lab.mjs`, `lab.html`, `build.mjs`, `check.mjs`). Thư viện rỗng thì xóa thư mục.
- Tài liệu skill: `references/studio.md`, `material-studies.md`, `techniques.md`, `library.md` bỏ hướng dẫn build cũ và trỏ sang khu "Thư viện VFX". `archive-policy.md` có bảng dời cuối cùng: đường cũ, đường mới hoặc "đã bỏ, xem tag".
- Ghi số cuối vào `STUDIO_LOOP_LOG.md` cạnh mốc V0: byte JS tải đầu, byte bản build, thời gian build, thời gian cổng.
**File chính:** `src/vfxlib/prism.mjs`; `src/studio/vfx/rooms/prism.ts`, `rooms/materials.ts`, `adapters/material.ts`; `vendor/00gamedevs-materials/`; `tools/vite-vfx-vendor.ts`; `tests/vfx-materials.mjs`; tài liệu `references/` của skill.
**Đạt khi:**
- `git ls-files .agents/skills/aaa-combat-vfx/assets/library` rỗng. `git diff -M100% --name-status vfx-library-frozen HEAD` cho 195 dòng `R100` (25 module, 170 file bên thứ ba) và 43 dòng `D`.
- `grep -rn "assets/library" src vite.config.ts tools tests docs` không còn dòng nào. Mã trong `src` chỉ import từ skill ba file: `scripts/spec-core.mjs`, `scripts/seek-core.mjs`, `assets/effect.sample.mjs`.
- Bàn phối: xuất trạng thái rồi nhập lại cho cùng mã băm hình; `budget(n, m)` cộng lại đúng `m` với các cặp số của bài test cũ.
- Mở rồi đóng lần lượt 10 phòng thử và phòng mẫu vật liệu: còn 1 canvas, không lỗi trang, `info.programs.length` của renderer chính không đổi.
- JS tải đầu không quá mốc đầu V1 cộng 20 KB, không kể phần tăng của three đã ghi ở V3; danh sách file tải đầu không có file nào của thư viện.
- `test_upgrade.py` của skill và cổng đầy đủ xanh; thời gian cổng được ghi cạnh mốc V0.
**Rủi ro:**
- Hai mẫu vật liệu là shader toàn màn hình (`oil-paint`, `pixel-outline`): chúng chạy như pass của phòng, không vào composer chính.
- Xóa thư mục thư viện là điểm không quay lại ở HEAD. Đường lấy lại duy nhất là tag `vfx-library-frozen`, nên commit xóa chỉ chạy sau khi kiểm tag.
**Cần bạn duyệt:** Câu 4 ở mục 9 (xóa `assets/library` khỏi HEAD khi mọi phần đã dời hoặc bỏ). Mẫu vật liệu theo cùng câu trả lời của câu 5 như 98 hiệu ứng.

## 9. Cần bạn quyết

Trước khi xóa bất cứ thứ gì, vòng P0 tạo điểm khôi phục: tag git `game-final` ở commit hiện tại, tag `vfx-library-frozen` ở commit `28ceb0b`, và một bản sao có ngày của ba model không nằm trong git (`Rin04.glb`, `qingxiao-frostblade.glb`, `qingxiao.glb`). Bản `dist/` build ngày 18-12 là bản game cuối cùng chạy được, tôi không đụng vào.

| # | Việc | Tôi đề xuất | Nếu đồng ý thì mất gì | Chặn vòng |
|---|---|---|---|---|
| 1 | Bốn cutscene (Mở màn, Sang pha 2, Clash Finisher, Chiến thắng) | Giữ làm mục xem trong Studio, chỉ bỏ phần tự kích hoạt theo cốt truyện | Thẻ thắng trận, đấu lại, Anim Inspector, bảng hướng dẫn phím và thẻ tạm dừng của game | G3 |
| 2 | Nhạc nền | Bỏ mã phát nhạc, bỏ nhạc tổng hợp dự phòng, xóa 4 file OGG trong `public/assets/bgm` | Toàn bộ nhạc nền. Hiệu ứng âm thanh giữ nguyên. Xóa trong `public/` cần bạn duyệt | G2 |
| 3 | Pha hai của Suhsin (rượt trên cầu, đảo móc, đấu trường ô gạch) | Xóa. Suhsin pha một ở lại làm đối thủ trong Phòng tập và làm mục trong Studio | Khoảng 2.700 dòng mã màn chơi | G4 |
| 4 | Thư viện VFX trong skill đang "đóng băng" theo tài liệu của chính skill | Gỡ đóng băng có ghi lại; xóa dần các trang HTML rời, script build và phần điều khiển cũ khi phòng tương ứng đã chạy trong Studio | Các trang VFX mở rời bằng file. Dựng lại được từ tag | V0 |
| 5 | 98 hiệu ứng và 66 mẫu vật liệu của bên thứ ba trong bản build | Chỉ có ở bản chạy thử trên máy, chưa đưa vào bản build công khai cho tới khi kiểm xong quyền phát hành lại | Không mất gì. Phương án kia là đưa vào build, thêm khoảng 46 MB | V3 |
| 6 | Lúc các phiên khác tạm nghỉ để tôi tách `src/main.ts` và dời file | Bạn chỉ định ba khoảng: hai cho G7 và G8, một cho G10 | Các phiên Xiao dừng sửa `src/main.ts` trong các khoảng đó | G7, G8, G10 |
| 7 | Plugin UI/UX nào bật thêm | Bật `frontend-design` và `Design`; ba plugin còn lại tùy bạn | Không mất gì | không chặn |

Câu 1 đến 4 xóa thứ bạn đã duyệt trước đây. Khi bạn chưa trả lời câu nào thì vòng bị nó chặn sẽ đứng yên, các vòng khác vẫn chạy.

## 10. Skill UI/UX và frontend

**Đã có trên máy,** kế hoạch dùng ngay:

| Skill | Dùng ở vòng | Để làm gì |
|---|---|---|
| `huashu-design` | L0 | Dựng ba hướng giao diện dạng bản tĩnh cho bạn chọn |
| `ui-ux-pro-max` | L0, L2, L8 | Đối chiếu bảng màu, cỡ chữ và danh sách kiểm tra UX |
| `design-taste-frontend` | L2, L4 | Soát bố cục và chi tiết hình thức, tránh giao diện rập khuôn |
| các skill `threejs-*` | A1, A2, A5, G9 | Ánh sáng, tải model, đo hiệu năng, giải phóng tài nguyên |

**Đã đề xuất cài,** thẻ cài đặt đã hiện trong cuộc trò chuyện. Tính đến lúc viết, chưa plugin nào trong số này được bật:

| Plugin | Sẽ dùng ở vòng | Để làm gì |
|---|---|---|
| `frontend-design` (Anthropic) | L2 đến L6 | Hướng dẫn dựng giao diện có chất lượng sản phẩm |
| `Design` (Anthropic) | L0, L2, L8 | Phê bình thiết kế, hệ thống thiết kế, soát trợ năng, soát câu chữ |
| `VectorLab UI/UX Skills` | L3, L6 | Phím tắt, nút biểu tượng, trạng thái trống, trạng thái đang tải |
| `UI/UX Behaves` | L3, L5 | Quy tắc hành vi cho bảng, tab, hộp thoại, biểu mẫu |
| `A11y Enforcer` | L8 | Soát WCAG 2.2 trên HTML của Studio |

Kế hoạch không phụ thuộc plugin nào trong bảng thứ hai: thiếu chúng thì các vòng vẫn chạy với ba skill đã có.

**Skill riêng của dự án.** Vòng L8 thêm `.agents/skills/studio-ui/SKILL.md`, ghi lại bảng màu, bộ thành phần giao diện, bảng thuật ngữ Việt và Anh, và các móc `data-*` mà test dựa vào. Nhờ vậy Codex và các phiên Claude khác dựng giao diện Studio giống nhau.

## 11. Để sau, không nằm trong kế hoạch này

- Khung xem video tham chiếu chạy cùng timeline: **đã xong** ngày 19-12 (`src/studio/refvideo.ts`, commit `09a7a60`); A3 đưa nó vào khu Hoạt ảnh.
- Hai khu làm việc riêng "Kiểm định" và "Tài sản": công cụ của chúng nằm ở dải dưới và trong khu Nhân vật.
- Chuyển renderer sang WebGPU: chỉ có báo cáo khả thi ở vòng X1.
- Chạy asset Spine 4.1: chỉ có trang ghi chú tham chiếu ở vòng A2.
- Bộ giải retarget hoạt ảnh giữa hai bộ xương khác nhau: vòng A3 chỉ gắn clip khi tên xương trùng.
- Chỉ tải riêng Rin mà không tải Xiao: bị chặn bởi mã của Xiao, cần phiên Xiao cùng làm.
- Lỗi Phản đòn của Rin lệch 5,6% ở lần phát đầu trong trang: vẫn mở, bài kiểm tra phát lại chưa kiểm chiêu này.
- Nén `qingxiao-frostblade.glb` và bỏ rig Xiao cũ: chờ Xiao chốt.
