# Khảo sát khởi động và workspace

Số liệu tại thời điểm khảo sát. Xem trạng thái hiện hành ở [trang tổng quan](../overview/current-state.md).

Danh sách lỗi của Studio trước khi sửa, mỗi lỗi một vòng chủ của `docs/roadmap.md` (B1, B2, B3, N1–N3, W1–W7, F1).
Đo ngày 2026-12-20 trên bản build của nhánh S0 (main `c2ab969` cộng bài quét), headless, im lặng, 1366x768.

## 1. Cách đo

Bài quét là `tests/studio-sweep.mjs` (trong cổng từ S0, ở chế độ ghi: in và lưu, không làm cổng đỏ; F1 chuyển sang
chặn bằng `strict`):

```
LOCK_NAME=studio-loops bash tools/test/locked.sh timeout 900 node tests/studio-sweep.mjs work/<name> record
LOCK_NAME=studio-loops bash tools/test/locked.sh timeout 900 node tests/studio-sweep.mjs work/<name> record shots --shots work/<name>/shots
LOCK_NAME=studio-loops bash tools/test/locked.sh timeout 900 node tests/studio-sweep.mjs work/<name> record dev
```

- **boot**: mỗi địa chỉ (`/` và `/?item=hiyuki`) trong một ngữ cảnh trình duyệt mới (không có cache), ghi ở 0,5 s,
  1,5 s, 3 s và khi sẵn sàng: `#loading`, HUD trận đấu (`#target`, `#roster`, `#player`, `#abilities`, `#bars`),
  `#panel`, `#studio` có hiện không, tiêu đề tab, và chữ của game cũ đang hiện (VESPER, Synchronizing, Combat Test,
  Reset Fight, Tacet Construct, Lv. 80, Lv. 90, Qin Heart, Sword Cadence, Victory) cùng phần tử chứa nó.
- **ui**: mở từng đích của `__studio.ui.list()` (28 đích: 5 workspace, 12 tab, 6 tab dock, 5 bảng và lớp nổi).
- **items**: chọn từng mục của cây (14 mục: 4 nhân vật, 3 boss, 4 cutscene, 3 vũ khí) bằng `__studio.choose`.
- **commands**: trên một trang mới, ở từng workspace, mở bảng lệnh Ctrl+K, chạy mọi dòng không bị khóa và không cần
  tham số (dòng có `#` là lựa chọn có tham số, bỏ qua). Mỗi lệnh chạy một lần.
- Sau mỗi bước: lỗi trang, lỗi console, HTTP ≥ 400, lệnh ném lỗi, hộp thoại, tải file, bước quá 15 s (bỏ sau 25 s),
  và HUD hay chữ game cũ hiện ngoài Phòng tập. Chữ trong ô duyệt (hàng boss "Tacet Construct", clip "Victory"), thanh
  trên (tên mục đang mở) và bảng lệnh không tính: đó là nội dung của Studio.
- **shots**: một ảnh mỗi workspace ở 1366x768 và 1920x1080, cùng ảnh khởi động; lưu ở work/s0/shots (ngoài git).
- **dev**: server Vite một lần (cổng 14297): Studio, rồi Xưởng Charakuru từ hàng của cây (chỉ có trên máy dev, qua
  `tools/vite-vrm.ts`), dữ liệu nhân vật ở thư mục tạm.
- Ghi chú, gói QA, hồ sơ VFX mà lệnh có thể ghi đều vào thư mục tạm; khóa job VFX trỏ ra file tạm (bài quét đang giữ
  khóa test). Báo cáo JSON: `work/logs/<cổng>-sweep.json` trong cổng.

### Lệnh không chạy, và vì sao

| Lệnh | Vì sao |
|---|---|
| `practice.enter` | vào điều khiển trực tiếp của Phòng tập (phím lái trận đấu tới khi Esc) |
| `char.open`, `qa.import`, `skill.open`, `ref.open` | mở hộp chọn file của hệ điều hành |
| `qa.export`, `qa.shot`, `skill.download`, `notes.export`, `shader.download`, `perf.save` | tải file xuống |
| `link.copy` | ghi clipboard, Chrome headless từ chối khi không có thao tác người dùng |
| `dossier.job`, `dossier.perf`, `dossier.stills`, `dossier.create`, `dossier.saveBrief` | chạy script của skill VFX hay ghi hồ sơ (vài phút; `tests/studio-vfx.mjs` đã kiểm) |
| lệnh có "reload" trong id | tải lại trang (hôm nay không có lệnh nào như vậy) |

Hai lệnh `shader.download` và `perf.save` được thêm vào danh sách sau lượt đầu, khi chúng tải file thật (không lỗi).

## 2. Kết quả

Lượt cuối (bản build sau khi gộp main `c2ab969`), 2026-12-20:

| Phần | Số | Lỗi |
|---|---|---|
| boot `/` | sẵn sàng ở 16,2 s | 9 lỗi hình (màn tải game, HUD và `#panel` cũ sau nó, chưa có khung Studio, ở cả 0,5 s, 1,5 s, 3 s), 1 bước chậm |
| boot `/?item=hiyuki` | sẵn sàng ở 5,0 s | 6 lỗi hình (như trên, ở 0,5 s và 1,5 s; ở 3 s đã là Studio) |
| ui | 28 đích | 0 lỗi; mỗi đích mở trong tối đa 10 ms |
| items | 14 mục | 0 lỗi; lớp Cảnh mở thì hiện `#bossPick` "Tacet Construct" (lỗi 8) |
| commands | 155 lệnh có, 73 chạy, 12 bỏ qua, 70 không chạy được (mục 4) | 0 ném lỗi, 0 treo; sau `measure.dark` HUD trận đấu hiện ở 55 bước tiếp theo (lỗi 6, 7) |
| shots | 10 ảnh workspace, 8 ảnh khởi động | ngoài git, ở work/s0/shots |
| dev | server Vite: Studio sẵn sàng ở 6,2 s tính cả khởi động server (28 s khi Vite chưa có cache), xưởng mở trong 0,2 s | 0 lỗi; lỗi hình 20, 21 |

Tổng: **0 lỗi trang, 0 lỗi console, 0 HTTP ≥ 400, 0 lệnh ném lỗi, 0 lệnh treo**; 1 bước quá 15 s (tải `/`),
139 lỗi hình ở 71 bước. Lệnh chậm nhất: ba phòng VFX
(`vfx.cast.eclipse-13` 2,3 s, `vfx.cast.crystal-prism-slash` 1,8 s, `vfx.cast.crimson-starburst-leap` 1,1 s) và
`vfx.vendor` 0,6 s. Các lượt trước (trên `edf97bc` và `0290a92`) cho cùng kết quả, `/` sẵn sàng ở 15,1 s đến 17,6 s.

Lỗi của chính bài quét, đã sửa: lượt dev đầu không thấy hàng Charakuru vì `preview()` chạy trước đã đặt
`NODE_ENV=production`, và Vite dựa vào đó cho `import.meta.env.DEV`; bài quét nay đặt lại `development` trước khi mở
server dev. Lượt dev cuối chạy riêng sau lượt chính.

## 3. Danh sách lỗi

| # | Lỗi | Ở đâu | Tái hiện | Chủ |
|---|---|---|---|---|
| 1 | Màn tải là của game: chữ "V E S P E R / Synchronizing…" giữa màn hình ở 0,5 s, 1,5 s, 3 s. Không có màn tải của Studio. | `index.html` (`#loading`), `apps/studio/boot.ts` | mở `/` hay `/?item=hiyuki`, ảnh boot-root-0.5s.png | B1 |
| 2 | Chưa có khung Studio trước khi sẵn sàng: `#studio` không hiện ở 0,5 s, 1,5 s, 3 s; thanh trên và thanh bên chỉ đến lúc sẵn sàng. | `apps/studio/boot.ts` (`room.mount` sau `room.warm`) | như 1 | B1 |
| 3 | Trang game cũ hiện sau màn tải trong lúc tải: `#panel` (Combat Test, Reset Fight, Tacet Construct) và HUD (`#target` "Lv. 80", `#player` "Lv. 90") hiện ở 0,5 s, 1,5 s, 3 s. | `index.html` (`#hud`, `#panel`, `#target`, `#player`) | như 1, ảnh boot-root-1.5s.png (mờ sau chữ VESPER) | B3 (gỡ khỏi trang), B1 (khung che) |
| 4 | Tải lâu và tải cả trận đấu cũ: `/` sẵn sàng ở 16,2 s (lần đầu, không cache; 15,1–17,6 s qua bốn lượt), `/?item=hiyuki` ở 5,0 s. Mục mặc định (Rin) kéo theo model Rin, trận đấu, sân Torii, Suhsin, impact kit trước khi Studio mở. Ghi chú: kế hoạch đo 15 s ở `/?item=hiyuki` trên main `8b7831b`; từ bộ mục của G9b trang chậm là `/`, còn `/?item=hiyuki` nhanh hơn. | `apps/studio/boot.ts`, `projects/studio-demo/content/items.ts` | mở `/` trong ngữ cảnh mới, đo tới `#field[data-ready]` | B2 (R0 bỏ Rin khỏi trang mặc định; B1 cho màn tải theo bước) |
| 5 | Tiêu đề tab là của game trong lúc tải: "Vesper · Resonance Training", thành "Vesper · Studio" khi sẵn sàng; chưa có tên mục. | `index.html` (`<title>`), `apps/studio/studio.ts` | như 1, đọc `document.title` | B1 |
| 6 | HUD trận đấu hiện trong Studio trên Đấu trường cũ: thẻ đội, "Lv. 90" (`#player`), "Lv. 80 Tacet Construct" (`#target`), hàng chiêu. Đo lại: trên Sân thủy mặc (`arena.ink`) HUD **không** hiện (sân này vẫn có lớp `studio-backdrop`); kế hoạch nói cả hai. Cutscene không làm HUD hiện trong lượt quét. | `apps/studio/studio.css` (chỉ ẩn khi có `html.studio-backdrop`), `apps/studio/stage.ts` | `__studio.commands.run('arena.legacy')` ở Nhân vật | B3 |
| 7 | Nút "Nền tối" của tab Số đo (`measure.dark`) mở Đấu trường cũ (`goDark: () => setArena("arena")`) thay vì nền tối: sân đổi sang vách đá và HUD ở lỗi 6 hiện ra, kéo dài sang các bước sau tới khi đổi sân. | `apps/studio/studio.ts` (`goDark`), `apps/studio/measure.ts` | `__studio.commands.run('measure.dark')` | N1 (chế độ Tối của sân chung) |
| 8 | Lớp nổi Cảnh mang phần trận đấu của trang game: chọn boss (`#bossPick`, "Tacet Construct"), Cho boss đánh (`#test`), Đặt lại trận đấu (`#reset`), Bảng màu (`#theme`), Suhsin (`#foxDebug`), được dời từ `#panel` cũ vào lớp Cảnh. Hiện ở mọi workspace khi lớp Cảnh mở. | `apps/studio/studio.ts` (`move(fight, [...])`) | `__studio.ui.show('panel:scene')` ở Hoạt ảnh | W7 (B3 gỡ `#panel`) |
| 9 | Mọi workspace hiện cùng một cây mục (Nhân vật, Boss, Cutscene, Vũ khí): Hoạt ảnh, Kỹ năng VFX, Phòng tập trông giống Nhân vật. | `apps/studio/studio.ts` (khối "Browser: the tree…"), `apps/studio/ui/shell.ts` | ảnh animation-, vfx-, arena-1366x768.png | W1 |
| 10 | Thanh bên có 5 mục; thiếu Xưởng Charakuru và Thư viện SFX. Trên bản build không có lối vào xưởng nào (hàng `t:charakuru` chỉ có khi `import.meta.env.DEV`). | `apps/studio/ui/shell.ts` (`WORKSPACES`), `apps/studio/charakuru.ts` | `__studio.ui.list()` cho 5 `ws:` | W1, W3, W5 |
| 11 | Thư viện VFX: khung xem vẫn là nhân vật đang chọn trên sân chính, không phải phòng thử; thẻ tham khảo vẽ trên nền tối riêng, khác sân. | `apps/studio/vfx/library.ts`, `apps/studio/vfx/viewport.ts` | ảnh library-1920x1080.png | W6 (khung), N3 (nền) |
| 12 | Thư viện VFX: chữ tên thẻ bị cắt chân ("Blazing Fireball", "Frostcrystal Dart" mất phần dưới của g, y) vì hàng thẻ bị dock cắt ở 1920x1080. | lưới thẻ trong dock "Thư viện" | ảnh library-1920x1080.png, góc dưới trái | W6 |
| 13 | Kỹ năng VFX trùng Thư viện VFX: ô duyệt của Kỹ năng VFX có nút phòng (Eclipse 13s, Crystal Prism Slash, Crimson Starburst Leap), "Mẫu hợp đồng khung hình", "00GameDevs". | `apps/studio/studio.ts`, `apps/studio/vfx/*` | ảnh vfx-1366x768.png | W6 |
| 14 | Tab Shader của Kỹ năng VFX mở trên vật liệu không thuộc mục đang xem: đang xem Rin mà ô Vật liệu là "qingxiao_swarm (1)" (bầy kiếm của Qingxiao, có lẽ vì cảnh giữ cả hai đấu sĩ). Cần xem lại khi chia hai workspace VFX. | `apps/studio/shaderlab.ts` | ảnh vfx-1366x768.png | W6 |
| 15 | Sổ nhân vật: cột nhãn quá hẹp, nhãn bẻ từng chữ ("Nhân / vật", "Cần / model / Rin", "Điểm / gắn") ngay cả ở 1920x1080. | `apps/studio/characters/panel.ts` | ảnh character-1920x1080.png, cột phải | W2 |
| 16 | Nhân vật chưa có tab Vật liệu và LOD theo thiết kế đích; dock chỉ có Hiệu năng. | `apps/studio/ui/shell.ts`, `apps/studio/characters/` | ảnh character-1920x1080.png | W2 |
| 17 | Chưa có Thư viện SFX: âm tổng hợp, kho foley, cue HIYUKI không có chỗ duyệt hay nghe thử. | `packages/audio/`, `projects/studio-demo/content/characters/hiyuki-katana/sfx-cues.ts` | không có `ws:` nào cho SFX | W5 |
| 18 | Mỗi nơi một phông: cảnh chính (Lưới trung tính sáng), thẻ thư viện (nền tối), phòng VFX (canvas riêng), xưởng VRM (cảnh riêng). | xem mục 0 của kế hoạch | ảnh của từng workspace | N1, N2, N3 |
| 19 | Phòng tập: ô duyệt vẫn là cây mục đầy đủ, chưa có chọn đối thủ, phông thử, công tắc "HUD trận đấu". | `apps/studio/studio.ts` | ảnh arena-1366x768.png | W7 |
| 20 | Xưởng Charakuru (máy dev) mở đè lên khung xem và cột Thuộc tính nhưng không làm chủ khung Studio: thanh trên vẫn ghi "Hoạt ảnh › Rin Golden Eclipse", ô duyệt vẫn là cây mục cộng danh sách clip của Rin. Xưởng dùng giao diện sáng của kit và bàn xoay trong cảnh riêng, khác hẳn phần còn lại (tối, Lưới trung tính). Không có lỗi trang hay console; mở trong 0,2 s; với thư mục dữ liệu trống thì hiện hộp "Bắt đầu" chọn agent. | `apps/studio/charakuru.ts`, `apps/studio/vrm/` | server Vite, hàng "Charakuru" (nhóm Công cụ), ảnh dev-charakuru-1366x768.png | W3 (khung), N3 (sân) |
| 21 | Cây mục trên máy dev có thêm hai nhóm không có trên bản build: "Skill của tôi" (`skill:prism`, `skill:emberfall`, `skill:umbra`, `skill:eclipse`) và "Công cụ" (Charakuru). Hai bản khác nhau ở ô duyệt. | `apps/studio/skill-viewer.ts`, `apps/studio/charakuru.ts` | so cây trên server Vite và trên bản build | W1 (W6 cho Skill của tôi) |

### Đã biết từ trước

- **Lỗi trang chập chờn "Cannot read properties of undefined (reading 'duration')"** trên `?item=rin`: đã sửa ở
  `d62ed92` (bỏ qua lần phát lại dòng thời gian của clip mà nhân vật trên sân không có). Bài quét không gặp lại:
  0 lỗi trang ở mọi lượt.
- **HUD cũ và "VESPER / Synchronizing…" trong lúc tải `/?item=hiyuki`**: vẫn đúng (lỗi 1, 3); thời gian tải nay ở
  lỗi 4.
- **HUD trận đấu trong Studio trên sân không có lớp backdrop**: vẫn đúng cho Đấu trường cũ (lỗi 6), cùng một lối vào
  mới qua nút "Nền tối" (lỗi 7).

## 4. Chưa quét được (F1 mở rộng, mỗi vòng W thêm phần của mình)

- 70 lệnh không chạy: phần lớn cần tham số (bảng lệnh khóa chúng: `item.choose`, `ui.show`, `skill.layer`,
  `camera.shot`, `fight.boss`, `practice.opponent`, `scene.backdrop`, …) hay chỉ bật khi có clip, ghi chú, hiệu ứng
  đang mở (`time.*`, `anim.markers.*`, `notes.accept`, `vfx.goto`, …). Các lệnh `time.*` chạy ở lượt quét đầu (trong
  Phòng tập) nhưng bị khóa ở lượt sau: lệnh nào được mở phụ thuộc trạng thái trước đó.
- Thao tác trong từng tab ngoài bảng lệnh: kéo thả, thanh trượt, nút mang tham số, phát clip theo từng clip.
- Phòng tập ở chế độ điều khiển trực tiếp, hộp chọn file, tải file, clipboard (danh sách bỏ qua ở trên).
- Các mục không có trên `/` (bộ mục của G9b): mục mở ở trang khác bị từ chối kèm liên kết, không phải lỗi.
- Thời gian mở từng mục: `__studio.choose` trả về ngay (trước khi model lên sân), nên bài quét chỉ chờ cố định 1,2 s
  sau mỗi mục và không đo được mục nào chậm.
- R0 (gỡ Rin) sẽ bỏ `rin`, `w:eclipse` và bốn cutscene khỏi cây; bài quét đọc cây lúc chạy nên không cần sửa.
