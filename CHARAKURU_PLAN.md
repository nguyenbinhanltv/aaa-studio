# Kế hoạch xưởng VRM Charakuru trong Studio

Bàn giao 2026-12-19 tối, để agent khác làm tiếp. Đọc file này cùng `SESSION-STATE.md` và `AGENTS.md` trước khi sửa mã.

User đã chọn: xưởng VRM native trong Studio (7 bước, xem 3D, xuất VRM, vòng agent). User nói đã được cấp phép và bảo **build local**. Chưa có văn bản phép trong repo. 

## 1. Đích

Một mục **Charakuru · Avatar VRM** trong Studio:

- Kệ nhân vật, 7 bước (nguồn → ảnh → mesh → tỷ lệ → rig → biểu cảm → chạy thử), xem VRM, xuất `.vrm` / `.charakit`.
- Nút nhờ việc copy lời nhờ. Agent vẫn chạy trong thư mục kit; trang không spawn Claude/Codex.
- Avatar hoàn thành đưa lên sân Studio (đường HIYUKI hiện tại).
- Bản `vite build` công khai không mang engine, skill, donor, mặt nạ.

Kit gốc vẫn ở `D:\METAGRIT\charakuru` (2.0.0). Dữ liệu nhân vật ở `%APPDATA%\Charakuru`.

## 2. Đã làm (đã vào `main`)

Lát cắt C0–C5 đã commit trên `main`. **Không** đụng `notes/studio/*`, `.agents/skills/aaa-combat-animation/scripts/scan-rig.mjs`, `tests/fixtures/ref-sync.webm` — đó là việc phiên khác.

| File | Việc |
|---|---|
| `tools/vite-vrm.ts` | Gắn API kit lên Vite: `GET /__vrm/status`, `/api/*`, `/__vrm/api/*`. Guard local. |
| `tools/studio/charakuru-config.mjs` | Nếu `data` cấu hình không có nhân vật thì dùng `%APPDATA%\Charakuru`. |
| `src/studio/vrm/api.ts` | Client JSON. |
| `src/studio/vrm/view.ts` | WebGL thứ hai, `@pixiv/three-vrm` 3.6.1 + `three-vrm-animation`, orbit, biểu cảm, VRMA. |
| `src/studio/vrm/workspace.ts` | UI tiếng Việt hoặc tiếng Anh (`lang.ts`): kệ, 7 bước (chỉ hiện), nguồn/ảnh, nút nhờ, xuất, poll job. |
| `src/studio/vrm/vrm.css` | Overlay bên phải cây. Không dùng thẻ `<aside>` (CSS game `aside { position:absolute }` từng phá layout). |
| `src/studio/charakuru.ts` | Re-export workspace native. |
| `src/studio/studio.ts` | Import CSS VRM. Hàng cây `t:charakuru` chỉ khi `import.meta.env.DEV`. |
| `vite.config.ts` | Thêm `studioVrm()`. Plugin iframe cũ `studioCharakuru()` đã gỡ ở C7. |
| `package.json` / lock | Thêm `@pixiv/three-vrm` và `@pixiv/three-vrm-animation` 3.6.1. |
| `tests/studio-charakuru.mjs` | Viết lại cho xưởng native. Chọn hàng bằng `getByRole('button', { name: 'Charakuru Avatar VRM', exact: true })` vì cây còn mục `HIYUKI Avatar VRM · Charakuru`. |
| `docs/studio.md`, `src/studio/guide.ts` | Mô tả xưởng native. |
| `SESSION-STATE.md` | Quyết định build local. |
| `studio.local.json` | Không vào git. `kit`: `D:/METAGRIT/charakuru`, `data`: `C:/Users/PC/AppData/Roaming/Charakuru`. |

Đã kiểm 2026-12-19: `npx tsc --noEmit` sạch; `node tools/test/docs.mjs` 586 facts, 0 sai; `node tools/test/deadcode.mjs` 174 file, 0 unused; `node tests/studio-charakuru.mjs` qua. Trình duyệt (mute): mở HIYUKI, thấy VRM, bấm `happy`, phát `HIYUKI-idle`, Esc về sân. Server kiểm trên cổng 5188 đã tắt.

Lát cắt C0–C5 đã chạy được trên máy này. **Chưa** đủ 7 bước như app kit.

## 3. Dữ liệu trên máy (chỉ đọc, không migrate)

| Id | Tên | Trạng thái lúc bàn giao |
|---|---|---|
| `c_6omuh0o7` | HIYUKI | `step: review`, `finished: true`. Đây là avatar Studio đang dùng (`docs/assets.md`). |
| `c_i34pcif2` | HIYUKI (copy) | `step: rig`, `finished: false`, còn `project.request.json`. Lúc xem UI từng thấy job `materials · 71%`; sau đó project đã sang `rig`. **Không** hủy job, không ghi đè, không remake khi chưa hỏi user. |

`node tools/studio/charakuru-check.mjs`: lúc 22:50 ngày 2026-12-19 kit lệch manifest ở 7 file (`package.json`, các `README*`, `AGENTS.md`, `docs/expression-authoring.ja.md`, sửa lúc 19:27–19:29 cùng ngày, trước phiên C3) và thiếu `CONTRIBUTING.md`, `THIRD_PARTY_NOTICES.md`. Phiên C3 không ghi vào kit. `tests/studio-charakuru.mjs` giờ chỉ kiểm test không làm kit đổi thêm.

## 4. Việc còn lại, theo thứ tự

Mỗi vòng: sửa file của mình, `npx tsc --noEmit`, `node tools/test/docs.mjs`, `node tools/test/deadcode.mjs`, `node tests/studio-charakuru.mjs`. Mute khi mở Studio. Tắt server và tab khi xong. Không commit khi user chưa bảo. Không chạy Tripo / Dreamina / fal khi user chưa duyệt từng lần. Không ghi `public/` khi chưa duyệt. Không tách `src/main.ts` (G7/G8/G10 đang chờ khoảng yên lặng mới). Không làm vỏ L4 trong plan này; xưởng vẫn overlay như phòng Charakuru/VFX hiện nay.

Studio v2 vẫn dừng trước L4. Việc tiếp theo của Studio v2 **không** phải plan này; đừng xen vào trừ khi user bảo.

### C3 · Bước sớm · XONG (2026-12-19 đêm)

Đã làm:

- Dải 7 bước bấm được (bước đã qua). Bước cũ, nhân vật hoàn thành, và khi agent làm (`lock`/`run`): chỉ đọc, ẩn nút nhờ. 409 `locked`/`busy` → toast tiếng Việt.
- Nguồn: thả/chọn ảnh, đặc điểm tự lưu.
- Ảnh: tấm ảnh nguồn + 8 ảnh; phóng to một ảnh; dấu bút/khoanh/mũi tên/ghi chú/xóa, 3 màu, làm lại cả ảnh, đặt cạnh ảnh nguồn; ghi chú đánh số; tự lưu `marks`; PNG có dấu `PUT .../early/overlay/<key>`. Esc về tấm ảnh (`studio.ts` gọi `tool.escape()`).
- Mesh: ứng viên đầu/thân (khối xám, khung dây, xoay), số liệu; nhờ `materials`, `regenerate {part}`.
- Tỷ lệ: bản lắp ráp đặt theo `placements`, bấm chọn đầu/thân, ô số chiều cao/cỡ/lệch, tự lưu `proportion`; ảnh ba mặt sau mô hình khi nhìn thẳng, tự lưu `threeView` (ghi `base` lần đầu).
- File mới: `src/studio/vrm/early.ts` (công thức tỷ lệ), `marks.ts`, `parts.ts`, `models.ts` (đọc FBX bằng `FBXLoader` của three), `fbx-settings.ts` (đọc trục/đơn vị FBX nhị phân, vì FBXLoader của three không trả trục). `view.ts` thêm `showObject`, `frameShown`, `pick`, `onFrame`.
- Kiểm: `tests/studio-charakuru.mjs` thêm dải bước, tải ảnh nguồn qua trang, tự lưu đặc điểm. `work/vrm-c3/early-e2e.mjs` (gitignored) chép `c_i34pcif2` sang thư mục tạm, `remake` về `proportion` rồi `images`, kiểm chỉnh cỡ đầu lưu vào `placements`, chiều cao đổi theo, ảnh ba mặt vẽ ra, 2 dấu + ghi chú lưu, PNG overlay có, Esc. Lần chạy đủ đã qua; ảnh chụp ở `work/vrm-c3/shots/`.

Chưa làm so với app kit: thước chiều cao, hai khung trực giao trước/bên riêng, gizmo kéo phần trên mô hình (đang dùng ô số), ảnh nguồn nhỏ ở góc bước Tỷ lệ, vai/đáy quần trong số đo.

### C4 · Bước muộn · XONG (2026-12-20)

File mới `src/studio/vrm/late.ts` (port từ `public/app/steps/late.mjs` và `three/late-stage.mjs` của kit). `view.ts` thêm `vrm`, `controls`, `renderer`, `focus`, `picture`, `motionSpeed`, `checkVrma`, `loadGltf`; proxy hướng nhìn cho VRMA. `tools/vite-vrm.ts` phục vụ `/__vrm/walk.vrma` từ thư mục kit.

- Rig: xương octa chuẩn / đung đưa (bật tắt, số đếm), 5 thanh trượt khớp, về tư thế đầu, lắc thử.
- Biểu cảm: ảnh nhỏ từng biểu cảm (render target, không đọc canvas), độ mạnh, khẩu hình + đọc a-i-u-e-o, tự chớp mắt, hướng nhìn 5 chiều + theo camera, **Độ xoay mắt** tự lưu `PATCH .../gaze`. Trước khi gắn biểu cảm vào VRM: đọc đầu biểu cảm (`files.expressions`) và chuyển shape key `EA_*` sang thân như kit.
- Chạy thử / hoàn thành: Đi bộ, Đứng chờ, VRMA đã đăng ký, **Thêm VRMA…** (`POST /api/motions`), **Tư thế nghỉ (T)**, tạm dừng, camera cả người / mặt / xoay. **Thông tin VRM** tự lưu `PATCH .../info`. Xuất VRM chỉ khi hoàn thành và cần Tác giả (như kit).

Kiểm: `work/vrm-c4/late-e2e.mjs` (gitignored) chép HIYUKI hoàn thành sang `D:\claude-tmp` (C: gần đầy), cổng 14233, tắt HMR (phiên khác sửa `src/` làm trang tự nạp lại). Qua: đi bộ chạy, 26 ảnh biểu cảm, tác giả lưu, lời nhờ `free` có ảnh `screen.png` và ghi `begin http://127.0.0.1:14233`, làm lại từ Biểu cảm trên bản sao, độ xoay mắt lưu 1.2, thanh khuỷu tay làm mô hình đổi. Ảnh ở `work/vrm-c4/shots/`.

Khác kit còn lại: không còn. Ảnh nhỏ biểu cảm khi model không có xương mắt lấy xương đầu + (0, .07, .02) như `faceCenter` của kit (đã khớp từ C4); camera lướt từ R6.

### C5 · Vòng agent · XONG (2026-12-20)

- **Làm lại từ đây…** (`POST /api/characters/:id/remake`): khi xem lại bước cũ hoặc nhân vật đã hoàn thành; hộp thoại chọn bước và bản sao / chính nó.
- Lời nhờ `free`: loại việc, lời nhờ, bật/tắt ảnh kèm; sau khi lưu lời nhờ gửi ảnh khung xem `PUT /api/requests/:id/attachment`.
- Origin: kit lấy từ header `Host` của request, nên lời nhờ giữ cổng Studio. Đã kiểm trong e2e.
- Từ C3: dòng tiến độ agent, khóa ghi khi agent làm, 409 tiếng Việt, nút Dừng việc.

### C6 · Đưa lên sân · XONG (2026-12-20, phương án 1)

HIYUKI trên sân là GLB riêng (`src/studio/avatar.ts`, `public/assets/hiyuki/HIYUKI.glb`, pipeline `D:\METAGRIT\charakuru-avatar`): clip Tripo đã retarget, lò xo nướng sẵn, xương gắn kiếm `katana_hip.L` / `katana_grip.R`, clip Iai. Nạp VRM thẳng (phương án 2) sẽ mất những thứ đó, nên chọn **phương án 1** khi user chưa chọn khác:

- Nhân vật hoàn thành có mục **Trên sân Studio**: giải thích đường GLB, nút **Xem HIYUKI trên sân** (`host.leave("hiyuki")`, `studio.ts` cho `leave` nhận id), **Copy đường dẫn pipeline**.
- Không ghi `public/assets/hiyuki/`. Không đổi `avatar.ts`.
- Kiểm trong `work/vrm-c4/late-e2e.mjs`: bấm nút, xưởng đóng, tiêu đề sân là HIYUKI.

Phương án 2 vẫn mở nếu user muốn: nạp VRM hoàn thành lên sân (cần clip VRMA và chỗ gắn kiếm).

### C7 · Cắt launcher iframe · XONG (2026-12-20)

- Gỡ `tools/vite-charakuru.ts` (`/__charakuru/status|start|stop|folder`) và `studioCharakuru()` trong `vite.config.ts`. Studio không còn bật app riêng của kit.
- Gỡ năm lệnh no-op `charakuru.start|stop|folder|tab|close` trong workspace (đã có `vrm.folder`, `vrm.close`).
- `tests/studio-guard.mjs` kiểm `/__vrm/status` và POST vào API kit: form `text/plain` không `X-Studio`, Origin lạ, Host lạ đều 403 (POST trỏ nhân vật không có, nên guard có hở cũng không ghi gì).
- Giữ `src/studio/charakuru.ts` làm re-export. Vẫn đọc AppData qua `tools/studio/charakuru-config.mjs`.
- `STUDIO_PLAN_V2.md` (plan khác) còn ghi "giữ `studioCharakuru`": chữ cũ, không sửa plan của phiên khác.

### C8 · Bản build và nợ kỹ thuật · XONG (2026-12-20)

- `src/studio/charakuru.ts` giữ hàng cây và một vỏ nhỏ; `import()` động `./vrm/workspace` lần đầu mở hàng. First-load Studio và `?qa` không tải three-vrm. `tests/studio-charakuru.mjs` kiểm: trước khi mở không có request tới `vrm/workspace.ts` hay `three-vrm`, sau khi mở thì có.
- Bản build: import nằm sau `import.meta.env.DEV`, nên `vite build` bỏ hẳn. Đã build thử ra thư mục tạm: không có `three-vrm`, `VRMLoaderPlugin` hay chữ của xưởng trong `assets/*.js`.
- Engine kit chỉ ở plugin Vite dev/preview (`tools/vite-vrm.ts`). `view.dispose()` có `forceContextLoss()` (C3).
- Docs: mục Charakuru trong `docs/studio.md` đã đủ; chưa cần `docs/vrm.md`.
- Không vendor kit vào repo.

### C9 · So y hệt app kit bằng REA

User (2026-12-20): "Nhớ REA rebuild lại y chang charakuru". Chạy app kit (`server.mjs`) trên data tạm, dùng công cụ REA kê mọi màn hình, nút, phím, trạng thái của `public/app/`, so với xưởng, bù chỗ thiếu.

Bảng so đầy đủ (153 dòng, ảnh kit từng màn) nằm ở `work/vrm-c9/parity.md` và `work/vrm-c9/rea/` (gitignore). Lúc kê (HEAD `dd64ba5`): giống 47, khác 56, thiếu 38. Làm theo vòng, mỗi vòng một commit:

| Vòng | Nội dung | Chỗ kit | Trạng thái |
|---|---|---|---|
| R4 | Tỷ lệ: khung Tự do + Trước + Bên (trực giao), thước chiều cao, gizmo phần (mũi tên, bi, vòng), rộng vai và dài chân trong, ảnh gốc ở góc, mục gập, khớp ảnh ba mặt | `steps/early-3d.mjs`, `three/part-gizmo.mjs`, `three/views.mjs` | XONG |
| R1 | Vòng nhờ agent: hộp xem và sửa lời nhờ trước khi chép, trạng thái "đã chép" (chép lại, hủy), một nhân vật một lúc, màn chờ agent, dừng có hỏi, toast xong/lỗi, ghi chú lỗi; hỏi trước khi xóa và hoàn thành | `main.mjs`, `screens.mjs`, `state.mjs`, `ui.mjs`, `late-data.mjs` | XONG (`src/studio/vrm/request.ts`; kiểm `node work/vrm-c9/request-e2e.mjs`, test đóng vai agent qua API begin/progress/fail) |
| R2 | Thanh trên (đường dẫn, dải bước có chấm), màn nhà có bục 3D, thẻ có chip trạng thái và menu ⋯, bấm chọn / bấm đúp mở | `screens.mjs`, `three/home-stage.mjs` | XONG (`src/studio/vrm/home.ts`; kiểm `node work/vrm-c9/home-e2e.mjs`) |
| R3 | Hộp đổi tên, xác nhận xóa, xác nhận hoàn thành, làm lại theo mặc định kit, Cài đặt, hướng dẫn lần đầu, nhập kit | `screens.mjs`, `main.mjs` | XONG (`src/studio/vrm/dialogs.ts`; kiểm `node work/vrm-c9/settings-e2e.mjs`; link Tripo trong Cài đặt đã thêm theo lời user) |
| R5 | Bước sau và nhân vật đã xong: chế độ Xem / Nhờ, thanh phát, tiêu đề khung, thẻ kỹ năng | `steps/late.mjs` | XONG (cột trái, đầu bảng, đảo nút cho mọi bước; kiểm `node work/vrm-c4/late-e2e.mjs`) |
| R6 | Khung 3D chung: gizmo trục kiểu Blender (nhìn trực giao), ống 100 mm, sàn lưới có trục, camera lướt | `three/stage.mjs` | XONG (`src/studio/vrm/view.ts`; kiểm `node work/vrm-c9/view-e2e.mjs`) |
| R7 | Bước đầu: phóng ảnh nguồn, bảng màu, ô chờ, kiểm mesh hai bàn xoay và phóng to | `early.mjs`, `early-3d.mjs` | XONG (kiểm `node work/vrm-c9/early7-e2e.mjs`) |
| R8 | Chi tiết: tooltip hai dòng, toast có tiêu đề, trạng thái nạp | `ui.mjs` | XONG (kiểm `node work/vrm-c9/notice-e2e.mjs`) |
| R9 | Ngôn ngữ (user 2026-12-20: chỉ tiếng Việt và tiếng Anh), logo kit, dòng **Sponsored by Tripo** (logo sáng/tối), chữ ký **Made by Nano（ナノ）** ở góc màn nhà | `i18n.mjs`, `screens.mjs` `top()`, `overHome()`, `app.css` | XONG (`src/studio/vrm/lang.ts`: `L(vi, en)`, lưu `localStorage` `vesper_vrm_lang_v1`, không ghi `language` của kit; ô chọn ở thanh trên, dòng Ngôn ngữ trong Cài đặt, góc hộp lần đầu; đổi ngôn ngữ vẽ lại màn đang mở, không nạp lại. Ảnh thương hiệu đọc từ `public/brand` của kit qua `/__vrm/brand/<file>`, không chép vào repo. Kiểm `node work/vrm-c9/lang-e2e.mjs`) | Nút ✕ của hộp thoại theo ngôn ngữ (**Đóng** / **Close**, tùy chọn `closeLabel` của `src/studio/ui/dialog.ts`).

Kiểm R4: `node work/vrm-c9/proportion-e2e.mjs` (bản sao trong `D:/claude-tmp`, cổng 14234, không HMR).

## 5. Ràng buộc

- UI tiếng Việt (mặc định) và tiếng Anh. Không React. `h()`, bảng lệnh, token Studio.
- three 0.180.0. Endpoint chỉ máy local (`tools/vite-local-guard.ts`, header `X-Studio` cho POST).
- Không đổi mix âm thanh mặc định. Test Playwright: headless, `--mute-audio`.
- Cổng 5173 thường là server của user: dùng cổng riêng.
- Không sửa `project.json` bằng tay. Không đụng nhân vật khác khi đang có request.
- Path Windows > 260 ký tự làm Blender lỗi: giữ data root ngắn.
- Tripo hết hạn từ 2026-12-15: bước mesh/rig đứng đến khi user duyệt tài khoản.

## 6. Cách mở và kiểm

```
npm run dev
```

Mở `/`, mute (`M` hoặc `#mute`), chọn **Charakuru · Avatar VRM**. Esc hoặc ✕ về sân.

```
npx tsc --noEmit
node tools/test/docs.mjs
node tools/test/deadcode.mjs
node tests/studio-charakuru.mjs
node tests/studio-guard.mjs
node tools/studio/charakuru-check.mjs
```

`tests/studio-charakuru.mjs` tự bật Vite cổng 14231, data tạm, không đụng AppData. `studio-charakuru` và `studio-guard` **không** nằm trong `tools/test/suite.sh`; chạy riêng.

Các bước trước đây kiểm tay nay có e2e lo: tạo nhân vật và lưu ảnh nguồn trên data tạm (`tests/studio-charakuru.mjs`, `work/vrm-c3/early-e2e.mjs`), chép lời nhờ mà không chạy Tripo (`work/vrm-c9/request-e2e.mjs`), POST không `X-Studio` → 403 (`tests/studio-guard.mjs`). Vẫn không tạo nhân vật trên AppData của user.

## 7. File chính

Mới đã có: `tools/vite-vrm.ts`, `src/studio/vrm/*`, `CHARAKURU_PLAN.md`.

Sẽ đụng tiếp: `src/studio/vrm/workspace.ts`, `api.ts`, `view.ts`, `vrm.css`, `tests/studio-charakuru.mjs`, `docs/studio.md`, `SESSION-STATE.md`. C7: `vite.config.ts`, `tools/vite-charakuru.ts`, `tests/studio-guard.mjs`. C6: `src/studio/avatar.ts` chỉ khi user chọn nạp VRM lên sân.

Kit (ngoài repo, chỉ đọc API/hành vi): `server-*.mjs`, `scripts/agent-session.mjs`, `public/app/`, `AGENTS.md`.
