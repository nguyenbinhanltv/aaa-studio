# Khảo sát khởi động và workspace

Số liệu tại thời điểm khảo sát. Xem trạng thái hiện hành ở [trang tổng quan](../overview/current-state.md).

Danh sách lỗi của Studio trước khi sửa, mỗi lỗi một vòng chủ của `docs/roadmap.md` (B1, B2, B3, N1–N3, W1–W7, F1).
Đo ngày 2026-12-20 trên bản build của nhánh S0 (main `c2ab969` cộng bài quét), headless, im lặng, 1366x768.
Vòng F1 (2026-12-21) đo lại trên nhánh `studio-v2-f1` (trên `studio-v2-batch-20`, mọi vòng v3 trừ F1–F3), ghi kết quả
từng lỗi ở cột cuối của mục 3, kết quả quét ở mục 2b, và đưa bài quét vào cổng ở chế độ chặn.
Vòng audit-rooms (2026-12-21, nhánh `claude/audit-4-11-18-e697de` trên F3 `5e34611`) đóng lỗi 11 và 18, đo lại lỗi 4
trên trang dự án; số liệu ở cột cuối của ba hàng đó (mục 2c).

## 1. Cách đo

Bài quét là `tests/studio-sweep.mjs`. Từ S0 nó ở cổng ở chế độ ghi (in và lưu, không làm cổng đỏ); từ F1 cổng chạy nó
ở chế độ chặn, cùng phần `dev`:

```
LOCK_NAME=<tên> bash tools/test/queued.sh timeout 2400 node tests/studio-sweep.mjs work/<name> strict boot ui items commands dev
LOCK_NAME=<tên> bash tools/test/queued.sh timeout 900 node tests/studio-sweep.mjs work/<name> record shots --shots work/<name>/shots
```

`strict` làm bài đỏ khi có lỗi trang, lỗi console, HTTP ≥ 400, lệnh ném lỗi, lệnh còn chạy sau 25 s, hộp thoại, tải
file, lớp nổi bị che, canvas của một bảng vẽ ra ngoài bảng, hay HUD hoặc chữ game cũ hiện ngoài Phòng tập. Bước quá 15 s chỉ được ghi (tải lạnh `/` mất 11,6–19,3 s
trên máy đang bận, lỗi 4).

- **boot**: mỗi địa chỉ (`/` và `/?item=hiyuki`) trong một ngữ cảnh trình duyệt mới (không có cache), ghi ở 0,5 s,
  1,5 s, 3 s và khi sẵn sàng: `#loading`, HUD trận đấu (`#target`, `#roster`, `#player`, `#abilities`, `#bars`),
  `#panel`, `#studio` có hiện không, tiêu đề tab, và chữ của game cũ đang hiện (VESPER, Synchronizing, Combat Test,
  Reset Fight, Tacet Construct, Lv. 80, Lv. 90, Qin Heart, Sword Cadence, Victory) cùng phần tử chứa nó.
- **ui**: mở từng đích của `__studio.ui.list()` (28 đích ở S0: 5 workspace, 12 tab, 6 tab dock, 5 bảng và lớp nổi;
  37 từ F1: 7 workspace, 16 tab, 9 tab dock, 5 bảng và lớp nổi). Từ F1 thêm: lớp nổi Cảnh và Âm thanh mở ở từng
  workspace phải nằm trên cùng (phần tử ở tâm và bốn góc trong của nó thuộc về nó), cả trên xưởng thật ở phần `dev`.
- **items**: chọn từng mục của cây (14 mục: 4 nhân vật, 3 boss, 4 cutscene, 3 vũ khí) bằng `__studio.choose`.
- **commands**: trên một trang mới, ở từng workspace, mở bảng lệnh Ctrl+K, chạy mọi dòng không bị khóa và không cần
  tham số. Từ F1 cả dòng có `#` (lựa chọn có tham số: góc máy, workspace, chiêu, clip, tốc độ, đối thủ, phông…), qua
  `__studio.palette.run(id)`, mỗi cặp lệnh và nhãn một lần; dòng đã đổi hay bị khóa tới lượt nó thì bỏ qua và ghi lại.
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

### 2b. Kết quả F1 (2026-12-21)

Bản build `work/f1` của nhánh `studio-v2-f1`, `strict boot ui items commands dev`, lượt cuối `work/logs/f1-sweep5.log`
(báo cáo `work/logs/f1-sweep5.json`; các lượt trước `f1-sweep0` đến `f1-sweep4` cùng thư mục).

| Phần | Số | Lỗi |
|---|---|---|
| boot `/` | sẵn sàng ở 11,6–19,3 s qua bảy lượt (máy đang chạy cổng khác) | 0 lỗi hình: khung Studio ở 0,5 s, 1,5 s, 3 s; bước chậm ghi lại (lỗi 4) |
| boot `/?item=hiyuki` | canvas sẵn sàng ở 3,1–4,9 s, Studio ở 3,1–6,1 s | 0 |
| ui | 37 đích, mỗi đích mở trong tối đa 72 ms; 14 lớp nổi (2 lớp x 7 workspace) | 0 |
| items | 8 mục (qing, hiyuki, xueli, suhsin, colossus, tacet, w:jian, w:heaven), mỗi mục lên sân trong 6–258 ms | 0 |
| commands | 158 lệnh có; 98 lệnh chạy qua 261 dòng, trong đó 176 dòng lựa chọn; 13 bỏ qua (mục 1); 52 không bao giờ mở (mục 4) | 0 ném lỗi, 0 treo; 1 bước chậm ghi lại: `fx.again` 15,0 s, phát lại Thiên Sương Vạn Kiếm đang lặp ở tốc độ ¼ mà các lựa chọn trước đó để lại (phép đo của một chiêu dừng ở mức 15 s) |
| dev | Studio sẵn sàng ở 5,0–14,9 s tính cả khởi động server; xưởng mở trong 0,2–0,6 s; 2 lớp nổi trên xưởng | 0 |

Tổng: **0 lỗi trang, 0 lỗi console, 0 HTTP ≥ 400, 0 lệnh treo, 0 lệnh ném lỗi, 0 lớp nổi bị che, 0 canvas ra ngoài
bảng, 0 lỗi hình**.

Lỗi F1 tìm và sửa trong lúc mở rộng bài quét:

- Lớp nổi Cảnh và Âm thanh (`z-index` 20) nằm dưới xưởng Charakuru (40) trên server dev: phần lớn lớp bị
  `.st-vrm-canvas`, `.st-vrm-bar` che (đo với z 20: `work/logs/f1-sweep-dev-z20.log`). Nay 50, dưới thông báo (60).
- Chiêu gọi khi đang ở Xưởng Charakuru (phím R, bảng lệnh) chạy trên sân đang nghỉ sau xưởng: không thấy gì và phép đo
  kéo tới mức 15 s. Nay chiêu đưa về sân ở Nhân vật trước, như chọn một mục.
- `__studio.ui.list()` thiếu bảy tab có trong hợp đồng workspace (Vật liệu, LOD, Kỹ năng, Âm đang chọn, Hiệu ứng, Đo
  âm, Thư viện), nên bài quét và các bài duyệt theo danh sách này (`studio-ui fields`, `keys`, `tokens`) không mở chúng.
- Loại mục `tool` và tiền tố `t:` không còn ai dùng từ W3: bỏ.
- Đường tốc độ của tab Kỹ năng (canvas `sk-ramp`, A4) nằm ở góc trên trái cửa sổ, đè lên thanh trên và ô tìm của cây
  mục, vì `apps/studio/style.css` cho mọi canvas là lớp cố định phủ cả cửa sổ (của game). Lộ ra khi `ui.list()` có tab Kỹ năng
  và `studio-ui tokens` gặp ô tìm bị che. Nay canvas nằm trong bảng của nó; bài quét báo lỗi khi canvas của một bảng vẽ
  ra ngoài bảng (đo trên bản trước khi sửa: `work/logs/f1-sweep-escaped-before.log`).
- Nhãn "Tham khảo" trên thẻ của Thư viện VFX cỡ 10 px, dưới mức chữ nhỏ nhất 12 px của Studio (`studio-ui tokens`, nay
  mở cả tab dock Thư viện): nay 12 px.

### 2c. Kết quả vòng audit-rooms (2026-12-21)

Bản build `work/audit-rooms` (F3 cộng vòng này). Ảnh và log ngoài git, trong `work/`.

| Phần | Số | Bằng chứng |
|---|---|---|
| Góc khung của 12 phòng VFX so với cảnh chính, Tối / Sáng (mức lệch lớn nhất một kênh) | trước: 13–31 / 31–37 (Tứ Linh 6 / 20); sau: 0 / 0–2, Tứ Linh 4 / 34 (bộ sân và lớp chỉnh màu của thư viện ở góc) | `tests/studio-stagekit.mjs` phần 7, `work/logs/audit-rooms-stagekit.log`; ảnh trước `work/audit-rooms-scratch/before/room-*.png` (bản `work/f3-base`), sau `work/audit-rooms-scratch/after/room-*.png` và `work/audit-rooms/stagekit/room-*.png` |
| 98 ảnh thẻ Thư viện VFX | chụp lại trên sân chung (Tối) bằng `tools/studio/vfx-thumbs.mjs`; sha256 của 98 hiệu ứng không đổi | `vendor/thumbs/00gamedevs.webp`; so trước/sau `work/audit-rooms-scratch/thumbs-compare.png` (trên: atlas cũ, nền gallery) |
| Phòng tham khảo: phần dưới mặt đất của fire-explosion, energy-burst, shockwave | mất từ N3 (sàn đặc của `look` che), nay hiện như gallery | `work/audit-rooms-scratch/vendor-compare.png` (F3 / trước sửa), `vendor-nostage/` (không sân), `after3.png` (sau); `tests/vfx-vendor-all.mjs` (SCENE=0): 98/98 qua |
| Tải lần đầu, 4 lượt, độc quyền, không giới hạn mạng | `/` 0,1–0,2 s; `?project=studio-demo` 3,5–11,0 s; `&item=qing` 2,9–3,6 s; `&item=hiyuki` 4,7–7,3 s | `work/logs/audit-rooms-boot.log`, script `work/audit-rooms-scratch/boot-times.mjs` |
| Cổng và golden | `bash tools/test/suite.sh audit-rooms`: tất cả qua (bài quét: 0 lỗi, 1 bước chậm ghi lại, `fx.again` 15,0 s như F1); `tools/studio/golden.mjs work/audit-rooms --compare work/f3-base`: 114 khung, 0 vượt ngưỡng | `work/logs/audit-rooms.log`, `work/logs/audit-rooms-golden.log` |

## 3. Danh sách lỗi

| # | Lỗi | Ở đâu | Tái hiện | Chủ | Kết quả (F1, 2026-12-21) |
|---|---|---|---|---|---|
| 1 | Màn tải là của game: chữ "V E S P E R / Synchronizing…" giữa màn hình ở 0,5 s, 1,5 s, 3 s. Không có màn tải của Studio. | `index.html` (`#loading`), `apps/studio/boot.ts` | mở `/` hay `/?item=hiyuki`, ảnh boot-root-0.5s.png | B1 | **Đóng (B1).** Khung Studio tĩnh trong `index.html` hiện ở 0,5 s, màn tải theo bước của `apps/studio/boot-screen.ts`; bài quét F1: không còn VESPER hay Synchronizing ở 0,5 s, 1,5 s, 3 s trên cả hai địa chỉ; `tests/studio-boot.mjs` trong cổng. |
| 2 | Chưa có khung Studio trước khi sẵn sàng: `#studio` không hiện ở 0,5 s, 1,5 s, 3 s; thanh trên và thanh bên chỉ đến lúc sẵn sàng. | `apps/studio/boot.ts` (`room.mount` sau `room.warm`) | như 1 | B1 | **Đóng (B1).** `#studio` hiện ở 0,5 s, 1,5 s, 3 s trên `/` và `/?item=hiyuki` (bài quét F1). |
| 3 | Trang game cũ hiện sau màn tải trong lúc tải: `#panel` (Combat Test, Reset Fight, Tacet Construct) và HUD (`#target` "Lv. 80", `#player` "Lv. 90") hiện ở 0,5 s, 1,5 s, 3 s. | `index.html` (`#hud`, `#panel`, `#target`, `#player`) | như 1, ảnh boot-root-1.5s.png (mờ sau chữ VESPER) | B3 (gỡ khỏi trang), B1 (khung che) | **Đóng (B3, B1).** HUD và `#panel` dựng bằng mã, chỉ có ở `?qa` và Phòng tập; bài quét F1: 0 lỗi hình lúc tải. |
| 4 | Tải lâu và tải cả trận đấu cũ: `/` sẵn sàng ở 16,2 s (lần đầu, không cache; 15,1–17,6 s qua bốn lượt), `/?item=hiyuki` ở 5,0 s. Mục mặc định (Rin) kéo theo model Rin, trận đấu, sân Torii, Suhsin, impact kit trước khi Studio mở. Ghi chú: kế hoạch đo 15 s ở `/?item=hiyuki` trên main `8b7831b`; từ bộ mục của G9b trang chậm là `/`, còn `/?item=hiyuki` nhanh hơn. | `apps/studio/boot.ts`, `projects/studio-demo/content/items.ts` | mở `/` trong ngữ cảnh mới, đo tới `#field[data-ready]` | B2 (R0 bỏ Rin khỏi trang mặc định; B1 cho màn tải theo bước) | **Một phần (B2), đo lại (audit-rooms): `/` đóng, Studio Demo không `item` còn nợ.** `/` nay là trang dự án: "Mở dự án" hiện ở 0,1–0,2 s lần đầu, không GLB, không chunk trận đấu, không game. `/?project=studio-demo` sẵn sàng (`__studio.ready`) ở 3,5–11,0 s (trung vị 3,7 s; 11,0 s là lượt đầu sau build), dưới mức 15 s của bài quét, nhưng vẫn tải chunk trận đấu (`/assets/runtime-*.js`) và Suhsin (`boss_fox.glb`, `boss_fox_colossal.glb`), 46,3 MB, theo `startSet` của `projects/studio-demo/content/items.ts`. `&item=qing` 2,9–3,6 s, 44,1 MB, không trận đấu; `&item=hiyuki` 4,7–7,3 s, 73 MB. Bốn lượt, ngữ cảnh mới mỗi lượt, `LOCK_EXCLUSIVE` (`work/logs/audit-rooms-boot.log`); bài quét trong cổng, khi máy chạy các bài khác: 10,6 s (`work/logs/audit-rooms.log`). Còn: cho Studio Demo không `item` mở như `&item=qing` (đổi kỳ vọng của nhiều bài trong cổng, một vòng riêng). |
| 5 | Tiêu đề tab là của game trong lúc tải: "Vesper · Resonance Training", thành "Vesper · Studio" khi sẵn sàng; chưa có tên mục. | `index.html` (`<title>`), `apps/studio/studio.ts` | như 1, đọc `document.title` | B1 | **Đóng (B1).** Tiêu đề tab "Vesper Studio" lúc tải, "Vesper Studio · <mục>" khi sẵn sàng (`tests/studio-boot.mjs`). |
| 6 | HUD trận đấu hiện trong Studio trên Đấu trường cũ: thẻ đội, "Lv. 90" (`#player`), "Lv. 80 Tacet Construct" (`#target`), hàng chiêu. Đo lại: trên Sân thủy mặc (`arena.ink`) HUD **không** hiện (sân này vẫn có lớp `studio-backdrop`); kế hoạch nói cả hai. Cutscene không làm HUD hiện trong lượt quét. | `apps/studio/studio.css` (chỉ ẩn khi có `html.studio-backdrop`), `apps/studio/stage.ts` | `__studio.commands.run('arena.legacy')` ở Nhân vật | B3 | **Đóng (B3, W7).** HUD chỉ hiện trong Phòng tập khi bật "HUD trận đấu"; bài quét F1 chạy mọi lệnh và lựa chọn (cả `arena.*`, `scene.backdrop`) ngoài Phòng tập: 0 lần HUD hiện. |
| 7 | Nút "Nền tối" của tab Số đo (`measure.dark`) mở Đấu trường cũ (`goDark: () => setArena("arena")`) thay vì nền tối: sân đổi sang vách đá và HUD ở lỗi 6 hiện ra, kéo dài sang các bước sau tới khi đổi sân. | `apps/studio/studio.ts` (`goDark`), `apps/studio/measure.ts` | `__studio.commands.run('measure.dark')` | N1 (chế độ Tối của sân chung) | **Đóng (N1).** `measure.dark` đổi sân chung sang Tối (`goDark` trong `apps/studio/studio.ts`), không mở Đấu trường cũ. |
| 8 | Lớp nổi Cảnh mang phần trận đấu của trang game: chọn boss (`#bossPick`, "Tacet Construct"), Cho boss đánh (`#test`), Đặt lại trận đấu (`#reset`), Bảng màu (`#theme`), Suhsin (`#foxDebug`), được dời từ `#panel` cũ vào lớp Cảnh. Hiện ở mọi workspace khi lớp Cảnh mở. | `apps/studio/studio.ts` (`move(fight, [...])`) | `__studio.ui.show('panel:scene')` ở Hoạt ảnh | W7 (B3 gỡ `#panel`) | **Đóng (W7, B3).** Lớp Cảnh không còn nút trận đấu; chọn đối thủ, Cho boss đánh, Đặt lại trận đấu ở ô duyệt của Phòng tập (`tests/practice.mjs`, `studio-workshops qa`). |
| 9 | Mọi workspace hiện cùng một cây mục (Nhân vật, Boss, Cutscene, Vũ khí): Hoạt ảnh, Kỹ năng VFX, Phòng tập trông giống Nhân vật. | `apps/studio/studio.ts` (khối "Browser: the tree…"), `apps/studio/ui/shell.ts` | ảnh animation-, vfx-, arena-1366x768.png | W1 | **Đóng (W1, W4).** Mỗi workspace có hợp đồng ô duyệt riêng (`apps/studio/workspaces.ts`); Hoạt ảnh dùng hàng chọn một dòng (W4). |
| 10 | Thanh bên có 5 mục; thiếu Xưởng Charakuru và Thư viện SFX. Trên bản build không có lối vào xưởng nào (hàng `t:charakuru` chỉ có khi `import.meta.env.DEV`). | `apps/studio/ui/shell.ts` (`WORKSPACES`), `apps/studio/charakuru.ts` | `__studio.ui.list()` cho 5 `ws:` | W1, W3, W5 | **Đóng (W1, W3, W5).** Bảy workspace trên thanh bên; Xưởng Charakuru có chỗ cả trên bản build (thông báo `npm run dev`). |
| 11 | Thư viện VFX: khung xem vẫn là nhân vật đang chọn trên sân chính, không phải phòng thử; thẻ tham khảo vẽ trên nền tối riêng, khác sân. | `apps/studio/vfx/library.ts`, `apps/studio/vfx/viewport.ts` | ảnh library-1920x1080.png | W6 (khung), N3 (nền) | **Đóng (W6, N3, audit-rooms).** Phòng thử chỉ ở Thư viện VFX (W6). 98 ảnh thẻ chụp lại trong phòng tham khảo trên sân chung, Tối, bằng `tools/studio/vfx-thumbs.mjs` (atlas `vendor/thumbs/00gamedevs.webp`, 404 KB; sha256 của 98 hiệu ứng không đổi, `tests/vfx-library.mjs`). Lúc chụp lộ hai lỗi của phòng từ N3, đã sửa: sàn đặc của `look` che phần dưới mặt đất của fire-explosion, energy-burst, shockwave (phòng tham khảo nay có sàn không ghi depth, `solid: false`, như lưới đường kẻ của gallery; sân vẽ đầu lượt opaque, impact-frame giấu sân khi lấy mặt nạ; `tests/vfx-vendor-all.mjs` 98/98), và comic-ink-arcs vẽ mực trên sàn tối (nay không sàn, nằm trên phông Sáng như trang giấy). Ảnh: `work/audit-rooms-scratch/thumbs-compare.png`, `vendor-compare.png`, `after3.png`. |
| 12 | Thư viện VFX: chữ tên thẻ bị cắt chân ("Blazing Fireball", "Frostcrystal Dart" mất phần dưới của g, y) vì hàng thẻ bị dock cắt ở 1920x1080. | lưới thẻ trong dock "Thư viện" | ảnh library-1920x1080.png, góc dưới trái | W6 | **Đóng (W6, `0d13169`).** Một hàng thẻ vừa dock ở 1920x1080. |
| 13 | Kỹ năng VFX trùng Thư viện VFX: ô duyệt của Kỹ năng VFX có nút phòng (Eclipse 13s, Crystal Prism Slash, Crimson Starburst Leap), "Mẫu hợp đồng khung hình", "00GameDevs". | `apps/studio/studio.ts`, `apps/studio/vfx/*` | ảnh vfx-1366x768.png | W6 | **Đóng (W6).** Kỹ năng VFX và Thư viện VFX không chung tab hay nút nào ngoài Ghi chú và Hiệu năng (`tests/lib/studio-ui-workspaces.mjs`). |
| 14 | Tab Shader của Kỹ năng VFX mở trên vật liệu không thuộc mục đang xem: đang xem Rin mà ô Vật liệu là "qingxiao_swarm (1)" (bầy kiếm của Qingxiao, có lẽ vì cảnh giữ cả hai đấu sĩ). Cần xem lại khi chia hai workspace VFX. | `apps/studio/shaderlab.ts` | ảnh vfx-1366x768.png | W6 | **Đóng (W6, `9a44130`, `6d0716d`).** Tab Shader mở trên vật liệu đang hiện của mục. |
| 15 | Sổ nhân vật: cột nhãn quá hẹp, nhãn bẻ từng chữ ("Nhân / vật", "Cần / model / Rin", "Điểm / gắn") ngay cả ở 1920x1080. | `apps/studio/characters/panel.ts` | ảnh character-1920x1080.png, cột phải | W2 | **Đóng (W2).** Không nhãn nào bẻ dòng ở 1366x768 và 1920x1080 (`tests/studio-character.mjs`). |
| 16 | Nhân vật chưa có tab Vật liệu và LOD theo thiết kế đích; dock chỉ có Hiệu năng. | `apps/studio/ui/shell.ts`, `apps/studio/characters/` | ảnh character-1920x1080.png | W2 | **Đóng (W2; F1).** Tab Vật liệu và LOD có; từ F1 `__studio.ui.list()` liệt kê chúng (và mọi tab trong hợp đồng của các workspace), nên bài quét mở cả hai. |
| 17 | Chưa có Thư viện SFX: âm tổng hợp, kho foley, cue HIYUKI không có chỗ duyệt hay nghe thử. | `packages/audio/`, `projects/studio-demo/content/characters/hiyuki-katana/sfx-cues.ts` | không có `ws:` nào cho SFX | W5 | **Đóng (W5).** Thư viện SFX: 146 âm, nghe dưới `#mute`, đo offline (`tests/studio-sfx.mjs`). |
| 18 | Mỗi nơi một phông: cảnh chính (Lưới trung tính sáng), thẻ thư viện (nền tối), phòng VFX (canvas riêng), xưởng VRM (cảnh riêng). | xem mục 0 của kế hoạch | ảnh của từng workspace | N1, N2, N3 | **Đóng (N1, N2, N3, audit-rooms).** Sân chung cho mọi mục, xưởng VRM, phòng tham khảo, và nay mọi phòng VFX: `apps/studio/vfx/labhost.ts` dựng sân của phòng bằng `look` (`ownStage`), mẫu shader không sàn lấy màu `look` ở giữa khung làm nền trơn. `tests/studio-stagekit.mjs` phần 7 (`__studio.vfx.roomStage()`): 12 phòng ở Tối và Sáng, góc khung lệch 0–2 mức so với cảnh chính (trước 13–37), trừ Tứ Linh mà bộ sân và lớp chỉnh màu của thư viện phủ góc (chỉ kiểm loại sân và chế độ). So với lab gốc (`tests/vfx-rooms-frozen.mjs`) vẫn mặc phông của lab nên không đổi. Ngoài sân theo thiết kế: cảnh duel của Nhật thực (cảnh của `packages/vfx/library/duel.mjs`) và ba phòng phim. Ảnh thẻ: hàng 11. |
| 19 | Phòng tập: ô duyệt vẫn là cây mục đầy đủ, chưa có chọn đối thủ, phông thử, công tắc "HUD trận đấu". | `apps/studio/studio.ts` | ảnh arena-1366x768.png | W7 | **Đóng (W7).** Ô duyệt của Phòng tập là bảng điều khiển: đấu sĩ, đối thủ, phông thử, nút trận đấu, công tắc "HUD trận đấu". |
| 20 | Xưởng Charakuru (máy dev) mở đè lên khung xem và cột Thuộc tính nhưng không làm chủ khung Studio: thanh trên vẫn ghi "Hoạt ảnh › Rin Golden Eclipse", ô duyệt vẫn là cây mục cộng danh sách clip của Rin. Xưởng dùng giao diện sáng của kit và bàn xoay trong cảnh riêng, khác hẳn phần còn lại (tối, Lưới trung tính). Không có lỗi trang hay console; mở trong 0,2 s; với thư mục dữ liệu trống thì hiện hộp "Bắt đầu" chọn agent. | `apps/studio/charakuru.ts`, `apps/studio/vrm/` | server Vite, hàng "Charakuru" (nhóm Công cụ), ảnh dev-charakuru-1366x768.png | W3 (khung), N3 (sân) | **Đóng (W3, N3).** Xưởng là workspace Xưởng Charakuru, mở dưới thanh trên (thanh trên ghi tên xưởng), sân qua `look`; bài quét F1 trên server dev: xưởng mở trong 0,5 s, 0 lỗi. F1 thêm: lớp Cảnh và Âm thanh mở đè lên xưởng (trước đó nằm dưới), chiêu gọi từ xưởng về sân ở Nhân vật. |
| 21 | Cây mục trên máy dev có thêm hai nhóm không có trên bản build: "Skill của tôi" (`skill:prism`, `skill:emberfall`, `skill:umbra`, `skill:eclipse`) và "Công cụ" (Charakuru). Hai bản khác nhau ở ô duyệt. | `apps/studio/skill-viewer.ts`, `apps/studio/charakuru.ts` | so cây trên server Vite và trên bản build | W1 (W6 cho Skill của tôi) | **Đóng (W1, W3).** Nhóm "Công cụ" đã bỏ (xưởng là workspace; F1 bỏ luôn loại mục `tool` và tiền tố `t:`). "Skill của tôi" chỉ có trên máy dev theo thiết kế, nằm trong cây của Kỹ năng VFX. |

### Đã biết từ trước

- **Lỗi trang chập chờn "Cannot read properties of undefined (reading 'duration')"** trên `?item=rin`: đã sửa ở
  `d62ed92` (bỏ qua lần phát lại dòng thời gian của clip mà nhân vật trên sân không có). Bài quét không gặp lại:
  0 lỗi trang ở mọi lượt.
- **HUD cũ và "VESPER / Synchronizing…" trong lúc tải `/?item=hiyuki`**: vẫn đúng (lỗi 1, 3); thời gian tải nay ở
  lỗi 4.
- **HUD trận đấu trong Studio trên sân không có lớp backdrop**: vẫn đúng cho Đấu trường cũ (lỗi 6), cùng một lối vào
  mới qua nút "Nền tối" (lỗi 7).

## 4. Chưa quét được

Sau F1 (2026-12-21):

- 52 lệnh không bao giờ mở trong lượt quét: cần một tham số mà không ai đưa lựa chọn cho bảng lệnh (`item.choose`,
  `skill.layer`, `rig.mode`, `ref.mode`, `vfx.pick`, `notes.accept`, …; chúng chạy từ nút của chúng trong bảng, mang
  sẵn tham số) hay chỉ bật khi có thứ đang mở (`time.mark*`, `anim.markers.*`, `practice.leave`, `task.cancel`, …).
  Danh sách đầy đủ ở dòng "not run" của log và `commands.disabled` trong báo cáo.
- Thao tác trong từng tab ngoài bảng lệnh: kéo thả, thanh trượt, nút mang tham số.
- Phòng tập ở chế độ điều khiển trực tiếp, hộp chọn file, tải file, clipboard (danh sách bỏ qua ở mục 1).
- Xưởng Charakuru bên trong: bài quét chỉ mở xưởng và trả lời hộp chọn agent lần đầu (thư mục dữ liệu tạm); các
  bước của xưởng là việc của `tests/studio-charakuru.mjs`.
- Đã giải quyết từ S0: mục mở ngoài bộ của trang nay nạp ngay trong trang (G9c); `__studio.choose` xong khi mục lên
  sân (G9c), nên bài quét đo được thời gian mở từng mục; Rin và các cutscene đã gỡ (R0), cây đọc lúc chạy.
