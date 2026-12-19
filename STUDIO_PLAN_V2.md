# Studio v2: tái cấu trúc dự án thành studio cho nhân vật 3D, moveset và VFX

Ngày viết: 2026-12-19. Trạng thái: **bản đề xuất, chờ user duyệt** (chưa phần nào được làm).
Kế thừa: `STUDIO_PLAN.md` (A–D của PLAN-4, đã xong trừ D2) và nhật ký `STUDIO_LOOP_LOG.md`.

## 1. Mục tiêu

Biến dự án từ "một game có trang /studio gắn kèm" thành **một studio làm nhân vật**, nơi game chỉ là một sân thử. Studio tập trung vào ba trụ, đúng ba skill của dự án:

| Trụ | Skill | Studio phải trả lời được |
|---|---|---|
| **Nhân vật 3D** | `aaa-character-3d` (bước 00–12) | Model có giống concept không, vật liệu đúng chưa, topology và LOD có đạt ngân sách, file xuất có sạch không |
| **Animation và moveset** | `aaa-combat-animation` (bước 00–21) | Rig và skin có gãy không, mỗi chiêu có đúng nhịp, frame đánh, cửa sổ hủy, root motion, combo nối có hợp lệ ở biên ±1 tick không |
| **VFX** | `aaa-combat-vfx` (bước 00–21) | Hiệu ứng có khớp 1:1 với video gốc (kích thước, độ phủ, thời lượng), từng lớp sinh và tắt lúc nào, tốn bao nhiêu frame time |

Thước đo thành công: một nhân vật mới (hoặc chiêu mới, hiệu ứng mới) đi qua đủ quy trình 22 bước **chỉ bằng Studio và dữ liệu**, không phải sửa `src/main.ts` hay viết móc riêng cho từng nhân vật.

## 2. Hiện trạng (đo ngày 2026-12-19)

- `src/` có 21 594 dòng. `src/main.ts` 2 145 dòng: vòng lặp trận, camera, nhập phím, bảng sát thương, cutscene và host của Studio nằm chung.
- **Hai nhân vật được nối theo hai cách khác nhau:**
  - Rin: dữ liệu chiêu trong `src/rin04/kit.ts` (frame wind, hits, cue, next, range, hit-stop), player trong `src/rin04/player.ts`, VFX theo điểm khóa của clip trong `src/rin04/vfx/` và `data/` (keys.bin, v2.json).
  - Qingxiao: meta clip `QClipMeta` trong `src/stringblade.ts` (1 694 dòng: hitboxWindow, vfxTrigger, swordShow, footLocks, cancel, root), điều khiển trong `src/team.ts` (1 482 dòng), VFX bắn từ `fireVfx` trong `team.ts`, kiếm bay `src/flysword.ts`, kiếm nhỏ `src/qingswarm.ts`.
- **Studio** (`src/studio/`, 22 file, 5 263 dòng) có: danh sách mục, sân khấu, camera, timeline có nhóm clip và mốc, ghi chú, rig (xương, IK), motion (quỹ đạo, trượt chân), so sánh, replay, Shader Lab, perf, ngăn Tham khảo (video gốc theo frame), Số đo (thước H, độ phủ, đo chiêu), giá vũ khí, Charakuru.
- Studio nhìn vào game qua `StudioHost` (dựng trong `main.ts`) và `studioCtl` (D3). Danh sách VFX (`fxlist.ts`) phát chiêu bằng cách **giả lập phím bấm**, nên mỗi chiêu mới cần viết kịch bản phím tay.
- Quy trình 22 bước và việc duyệt từng bước đang nằm trong chat và các file `log.md` rải rác (`work/xiao-kit/`, `work/rin-express/`), Studio không biết nhân vật đang ở bước nào.

**Ba nút thắt chính:**
1. Không có **định dạng chung** cho nhân vật, moveset và hiệu ứng. Mỗi công cụ Studio phải biết riêng Rin và Qingxiao.
2. `main.ts` giữ cả game lẫn móc Studio; Studio không thể mở một nhân vật mà không dựng cả trận.
3. Studio xem được nhưng **không ghi lại quyết định**: không có chỗ đánh dấu "bước 12 Blocking của chiêu E đã duyệt r3".

## 3. Kiến trúc đích

### 3.1 Gói nhân vật (character package)

Mỗi nhân vật là một thư mục có một tệp khai báo, đọc được bởi cả game lẫn Studio:

```
src/chars/<id>/
  character.ts     // khai báo: tên, model, rig, vật liệu, LOD, socket vũ khí
  moveset.ts       // chiêu: clip, đầu vào, frame (wind/active/recovery), hit, cancel, root, chi phí
  effects.ts       // hiệu ứng: id, lớp, trigger theo frame clip, socket, ngân sách
  controller.ts    // phần riêng không thể khai báo (ví dụ kiếm bay của Qingxiao)
  review.json      // bước hiện tại và lịch sử duyệt của từng trụ
```

Kiểu dữ liệu chung đặt ở `src/chars/types.ts`:

- `CharacterDef`: `id`, `name`, `model` (url, scale, kích thước H), `rig` (xương gốc, xương đầu, socket `hand_r`, `weapon`, ...), `materials` (tên, loại shader, kênh), `lods`, `weapons`.
- `MoveDef`: `id`, `clip`, `input` (ví dụ `"click#3"`, `"E"`, `"air+Space"`), `frames` (`wind`, `active: [a,b][]`, `recovery`, `next`, `cancel: {into, from, to}[]`), `hits` (`frame`, `power`, `guard`, `range`, `stop`), `root` (`inPlace | baked | scripted`), `cost` (STA, Energy, cooldown), `tags`.
  Rin `KIT` và Qingxiao `QClipMeta` đều quy về được kiểu này; trường không có thì để trống.
- `EffectDef`: `id`, `move`, `layers: {id, birth, peak, end, socket, space, size_H}[]`, `triggers` (frame clip), `outcomes` (hit, miss, cancel), `budget` (ms, draw call, program), `ref` (video gốc, offset frame, các con số 1:1 đã chốt).
- `ReviewRecord`: theo từng trụ, bước hiện tại (00–21), bản (r1, r2…), trạng thái (đang làm, chờ duyệt, đã duyệt, bị trả), câu trả lời của user và ngày.

### 3.2 Lõi trận tách khỏi `main.ts`

```
src/engine/   sân khấu, renderer, camera, đồng hồ khung, warm-up (từ main.ts, render.ts)
src/fight/    vòng lặp trận, bảng sát thương, hit-stop, mục tiêu (từ main.ts, combat.ts, fightstate.ts)
src/chars/    các gói nhân vật
src/fx/       hệ VFX dùng chung: impact, havoc, curl, fx, distortion (gom từ src/*.ts)
src/studio/   ba không gian làm việc + công cụ chung
src/game/     phần chỉ của game: HUD, cutscene, boss, map
```

`main.ts` còn lại khoảng 200 dòng: chọn chế độ (game hay Studio), nạp gói nhân vật, gắn vòng lặp. Studio dựng **sân khấu riêng** từ `engine` và một gói nhân vật, không cần cả trận; chỉ "Vào trận" mới bật `fight`.

### 3.3 Studio: ba không gian làm việc

Thanh trên cùng có ba thẻ **Nhân vật · Animation · VFX**, dùng chung sân khấu, camera, timeline, ghi chú, Tham khảo và Số đo. Mỗi thẻ có cột trái "Quy trình" hiện 22 bước của skill tương ứng, bước hiện tại và nút **Gửi duyệt / Đã duyệt / Trả lại** ghi vào `review.json`.

| Không gian | Công cụ |
|---|---|
| **Nhân vật** | Turntable và bộ góc chuẩn (trước, 3/4, nghiêng, sau) đặt cạnh concept sheet, chồng ảnh có độ mờ; xem kênh vật liệu (albedo, normal, AO, mask, chỉ đường viền); wireframe và mật độ tam giác theo màu; công tắc LOD với số tam giác và khoảng cách đổi; kiểm tra file xuất (tên mesh, vật liệu, xương thừa, scale, trục); đèn thử (studio, arena, ngược sáng) |
| **Animation** | Thư viện clip theo nhóm (đã có); **bảng moveset** đọc từ `moveset.ts`, sửa frame trên timeline rồi xuất diff; đồ thị combo (ai nối được vào ai, ở frame nào); **bộ thử combo** bấm đầu vào sớm nhất, biên ±1 tick, buffer, không bấm; xem xương và trọng số skin trên tư thế khó; onion skin; quỹ đạo tay, chân, mũi kiếm (đã có); trượt chân và tiếp đất (đã có); so sánh video gốc (đã có) |
| **VFX** | Danh sách hiệu ứng đọc từ `effects.ts` (thay cho kịch bản phím tay); **dải lớp** dưới timeline: mỗi lớp một vạch sinh, đỉnh, tắt, bật tắt từng lớp; phát chiêu không cần trận (clip + hiệu ứng theo frame); bảng spec 1:1 (đã có phần Số đo); kết quả trúng, trượt, hủy trước và sau va chạm; ngân sách frame time, draw call, program cho từng hiệu ứng; Shader Lab (đã có) |

Công cụ chung hiện có (Tham khảo, Số đo, ghi chú, replay, perf, so sánh) chuyển thành các ngăn dùng chung, không viết lại.

## 4. Lộ trình

Mỗi giai đoạn kết thúc bằng: `tsc` sạch, `tools/test/docs.mjs` 0 sai, `deadcode` 0, `tests/studio.mjs` và `tests/studio-lab.mjs` qua, test trận (`tests/team.mjs`, `tests/golden-eclipse.mjs`) giữ frame time, và một commit riêng cho từng việc. Bản build vào `work/<tên>`, không vào `dist/`.

### Giai đoạn 0 · Chốt định dạng (1 phiên)
- **0.1** Viết `src/chars/types.ts` (CharacterDef, MoveDef, EffectDef, ReviewRecord) và `docs/characters.md` mục "Gói nhân vật".
- **0.2** Bộ chuyển đổi chỉ-đọc: `rinMoveset()` từ `KIT` + clips.json, `qingMoveset()` từ `QClipMeta`. Test so khớp: mọi frame đánh, cancel, hit của hai nhân vật quy đổi không mất số nào.
- **Xong khi:** hai bảng moveset in ra từ cùng một kiểu, và test so khớp qua.
- **Cần user:** duyệt danh sách trường (đặc biệt cách gọi đầu vào và cửa sổ hủy).

### Giai đoạn 1 · Studio đọc dữ liệu thay vì giả lập phím (1–2 phiên)
- **1.1** Bảng moveset trong thẻ Animation, đọc từ bộ chuyển đổi; timeline hiện frame wind, active, hit, cancel của chiêu đang chọn (mở rộng các mốc đã có ở `ticks.ts`).
- **1.2** Danh sách VFX lấy từ moveset: mỗi chiêu có đầu vào khai báo được phát bằng một hàm chung; `fxlist.ts` chỉ còn các trường hợp đặc biệt (cần mục tiêu, cần đầy thanh).
- **1.3** `review.json` cho Rin và Qingxiao, nhập lại lịch sử duyệt từ `work/xiao-kit/`, `work/rin-express/`, `work/*/log.md`; cột Quy trình chỉ đọc.
- **Xong khi:** thêm một chiêu vào Studio không cần sửa `fxlist.ts`; Studio hiện đúng bước hiện tại của từng trụ cho cả hai nhân vật.

### Giai đoạn 2 · Ba không gian làm việc (2–3 phiên)
- **2.1** Khung ba thẻ, chuyển các ngăn hiện có vào thẻ đúng; URL `?ws=char|anim|vfx`.
- **2.2** Thẻ Nhân vật: turntable góc chuẩn, chồng concept, kênh vật liệu, wireframe và mật độ, LOD, kiểm tra file xuất (dùng lại `tools/rig-qa.mjs`, `tools/probe.mjs`).
- **2.3** Thẻ Animation: đồ thị combo, bộ thử combo (biên ±1 tick), onion skin, xem trọng số skin.
- **2.4** Thẻ VFX: dải lớp, bật tắt lớp, kết quả trúng/trượt/hủy, ngân sách theo hiệu ứng (dùng lại `perf.ts`).
- **2.5** Nút Gửi duyệt / Đã duyệt / Trả lại ghi `review.json` qua plugin Vite cục bộ (giống `tools/vite-studio-notes.ts`, chặn yêu cầu từ site khác).
- **Xong khi:** mỗi bước 22 bước của ba skill có ít nhất một công cụ trong Studio tạo được bằng chứng cho bước đó (bảng đối chiếu bước ↔ công cụ đặt trong `docs/studio.md`).

### Giai đoạn 3 · Tách lõi khỏi `main.ts` (3–4 phiên, rủi ro cao nhất)
- **3.1** `src/engine/`: renderer, camera, đồng hồ khung, warm-up. `main.ts` gọi vào, hành vi không đổi.
- **3.2** `src/fight/`: vòng lặp trận, sát thương, hit-stop, mục tiêu, nhận `MoveDef` thay vì đọc `KIT` và `QClipMeta` trực tiếp.
- **3.3** `src/fx/`: gom `impact.ts`, `havoc.ts`, `curl.ts`, `fx.ts` và phần distortion của `render.ts`, một điểm warm-up.
- **3.4** Studio dựng sân khấu từ `engine` + gói nhân vật, không dựng trận; `StudioHost` và `studioCtl` thu gọn thành giao diện của `fight` cho "Vào trận".
- **Xong khi:** `main.ts` ≤ 300 dòng; `/studio?item=qing` không tải boss và map; mọi test trận giữ frame time (so với bản build cơ sở, cùng máy, khung nghỉ).
- **Cách làm an toàn:** mỗi bước là một lần chuyển mã thuần (không đổi hành vi), test đủ rồi mới sang bước sau; làm khi phiên Xiao và Charakuru không sửa `main.ts`, `team.ts`.

### Giai đoạn 4 · Chuyển hai nhân vật sang gói (2–3 phiên)
- **4.1** Rin → `src/chars/rin/`: `kit.ts` thành `moveset.ts`, `vfx/stage.ts` thành `effects.ts`; `player.ts` thành `controller.ts`.
- **4.2** Qingxiao → `src/chars/qingxiao/`: tách `QClipMeta` khỏi `stringblade.ts`; `fireVfx` thành trigger trong `effects.ts`; `team.ts` chỉ giữ luật đội (đổi người, thanh năng lượng); kiếm bay và kiếm nhỏ ở `controller.ts`.
- **4.3** Bỏ bộ chuyển đổi của giai đoạn 0 khi hai gói là nguồn sự thật.
- **Xong khi:** game và Studio chỉ đọc gói; hai nhân vật chơi giống hệt trước (replay so từng frame bằng `replay.ts`, sai khác pixel dưới ngưỡng hiện tại).

### Giai đoạn 5 · Sửa trong Studio, ghi ra nguồn (2 phiên)
- **5.1** Sửa frame của chiêu (wind, hit, cancel) bằng kéo trên timeline → ghi thẳng `moveset.ts` qua plugin Vite cục bộ, kèm diff để duyệt trước khi lưu.
- **5.2** Sửa thời điểm, kích thước, màu của lớp VFX → ghi `effects.ts`.
- **5.3** Mỗi lần lưu tạo bản mới (r1, r2…) trong `review.json`, chụp strip so sánh trước/sau bằng `capture.mjs`.
- **Xong khi:** một sửa frame đánh đi từ kéo trên timeline đến commit mà không mở trình soạn mã.

### Giai đoạn 6 · Nhân vật mới qua Studio (thử nghiệm cuối)
- Lập gói rỗng cho một nhân vật thứ ba (do user chọn), đi qua bước 00–12 của nhân vật, 00–21 của animation và VFX cho **một chiêu**, chỉ dùng Studio, Blender và dữ liệu. Ghi lại mọi chỗ phải sửa mã ngoài gói: đó là việc còn nợ của studio.

## 5. Bảng đối chiếu bước quy trình ↔ công cụ Studio

| Skill · bước | Công cụ (giai đoạn) |
|---|---|
| Nhân vật 01–02 Concept, góc tham chiếu | Chồng concept sheet theo góc chuẩn (2.2) |
| Nhân vật 04–07 Mặt, tóc, thân, trang phục | Turntable, đèn thử, so concept (2.2) |
| Nhân vật 08–09 Texture, shading | Kênh vật liệu, Shader Lab (2.2, có sẵn) |
| Nhân vật 10–11 Topology, LOD, xuất tĩnh | Mật độ tam giác, LOD, kiểm tra file (2.2) |
| Animation 00–06 Phân tích model đến secondary | Xem xương, IK (có sẵn), trọng số skin (2.3) |
| Animation 08 Kế hoạch clip | Bảng moveset (1.1) |
| Animation 09–13 Locomotion đến animation | Timeline, quỹ đạo, trượt chân, onion skin (có sẵn, 2.3) |
| Animation 14 Vũ khí | Quỹ đạo mũi kiếm, giá vũ khí (có sẵn) |
| Animation 15–16 Combo, phản ứng | Đồ thị combo, bộ thử combo ±1 tick (2.3) |
| Animation 19–20 Xuất, phát Three.js | Kiểm tra file xuất (2.2), replay (có sẵn) |
| VFX 01–02 Clean take, bằng chứng | Tham khảo theo frame (có sẵn, C1) |
| VFX 09–10 Phân lớp, timeline | Dải lớp (2.4), spec trong `effects.ts` (0.1) |
| VFX 11–17 Blockout đến ánh sáng | Bật tắt lớp, Shader Lab, nền tối/sáng (2.4, có sẵn) |
| VFX 18 Kết quả | Trúng, trượt, hủy (2.4) |
| VFX 19 So sánh | Số đo 1:1 (có sẵn, C2) |
| VFX 20 Hiệu năng | Ngân sách theo hiệu ứng (2.4) |
| Mọi bước: trình duyệt và ghi duyệt | Cột Quy trình, `review.json` (1.3, 2.5) |

## 6. Nguyên tắc giữ nguyên

- Việc duyệt từng bước vẫn là của user trong chat; Studio chỉ **ghi lại** câu trả lời, không tự chuyển bước.
- Không đổi nội dung đã duyệt (model, clip, hiệu ứng) khi chuyển mã: mỗi bước tái cấu trúc phải cho kết quả giống từng frame.
- Game im lặng khi test; build vào `work/`; ghi vào `public/` cần user duyệt từng lần; không tạo bằng dịch vụ trả phí; model ≥ 5 MB không commit.
- Phiên khác cùng sửa cây mã: mỗi commit chỉ chứa file và đoạn của mình; giai đoạn 3 và 4 chỉ làm khi không có phiên nào đang sửa `main.ts`, `team.ts`, `stringblade.ts`.

## 7. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Tách `main.ts` làm lệch trận (frame time, thứ tự cập nhật) | Chuyển từng khối thuần, replay so từng frame, test frame time so bản cơ sở trên khung nghỉ |
| Qingxiao có logic không khai báo được (kiếm bay, đội hình kiếm nhỏ) | Giữ trong `controller.ts`; gói chỉ đòi phần khai báo được |
| Ghi nguồn từ Studio làm hỏng file (CRLF, định dạng) | Ghi qua plugin, giữ kiểu xuống dòng của file, luôn hiện diff và chạy `tsc` trước khi lưu |
| Xung đột với phiên Xiao, Charakuru | Giai đoạn 0–2 chỉ thêm file mới trong `src/chars/`, `src/studio/`; 3–4 hẹn giờ |
| Khối lượng lớn | Mỗi giai đoạn dùng được ngay; có thể dừng sau giai đoạn 2 mà vẫn có lợi |

## 8. Câu hỏi cho user

1. Duyệt hướng chung (gói nhân vật + ba không gian làm việc + tách lõi) không?
2. Thứ tự: làm giai đoạn 0–2 (Studio đọc dữ liệu, ba thẻ) trước rồi mới tách `main.ts` (3–4), hay muốn tách lõi trước?
3. Giai đoạn 5 (Studio ghi thẳng vào mã nguồn) có muốn không, hay chỉ xuất diff để mình áp?
4. Nhân vật thứ ba cho giai đoạn 6 là ai (hoặc để sau)?
5. Còn treo từ kế hoạch trước: giữ hay gỡ B1 (hai kiếm của Qingxiao trên giá, commit `dcacfab`), và D2 (trang 00GameDevs 35,6 MB trong `public/`).
