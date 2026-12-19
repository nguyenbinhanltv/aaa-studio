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
| `src/studio/vrm/workspace.ts` | UI tiếng Việt: kệ, 7 bước (chỉ hiện), nguồn/ảnh, nút nhờ, xuất, poll job. |
| `src/studio/vrm/vrm.css` | Overlay bên phải cây. Không dùng thẻ `<aside>` (CSS game `aside { position:absolute }` từng phá layout). |
| `src/studio/charakuru.ts` | Re-export workspace native. |
| `src/studio/studio.ts` | Import CSS VRM. Hàng cây `t:charakuru` chỉ khi `import.meta.env.DEV`. |
| `vite.config.ts` | Thêm `studioVrm()`. Plugin iframe cũ `studioCharakuru()` **vẫn còn**. |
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

### C3 · Bước sớm · XONG (2026-12-19 đêm, chưa commit)

Đã làm:

- Dải 7 bước bấm được (bước đã qua). Bước cũ, nhân vật hoàn thành, và khi agent làm (`lock`/`run`): chỉ đọc, ẩn nút nhờ. 409 `locked`/`busy` → toast tiếng Việt.
- Nguồn: thả/chọn ảnh, đặc điểm tự lưu.
- Ảnh: tấm ảnh nguồn + 8 ảnh; phóng to một ảnh; dấu bút/khoanh/mũi tên/ghi chú/xóa, 3 màu, làm lại cả ảnh, đặt cạnh ảnh nguồn; ghi chú đánh số; tự lưu `marks`; PNG có dấu `PUT .../early/overlay/<key>`. Esc về tấm ảnh (`studio.ts` gọi `tool.escape()`).
- Mesh: ứng viên đầu/thân (khối xám, khung dây, xoay), số liệu; nhờ `materials`, `regenerate {part}`.
- Tỷ lệ: bản lắp ráp đặt theo `placements`, bấm chọn đầu/thân, ô số chiều cao/cỡ/lệch, tự lưu `proportion`; ảnh ba mặt sau mô hình khi nhìn thẳng, tự lưu `threeView` (ghi `base` lần đầu).
- File mới: `src/studio/vrm/early.ts` (công thức tỷ lệ), `marks.ts`, `parts.ts`, `models.ts` (đọc FBX bằng `FBXLoader` của three), `fbx-settings.ts` (đọc trục/đơn vị FBX nhị phân, vì FBXLoader của three không trả trục). `view.ts` thêm `showObject`, `frameShown`, `pick`, `onFrame`.
- Kiểm: `tests/studio-charakuru.mjs` thêm dải bước, tải ảnh nguồn qua trang, tự lưu đặc điểm. `work/vrm-c3/early-e2e.mjs` (gitignored) chép `c_i34pcif2` sang thư mục tạm, `remake` về `proportion` rồi `images`, kiểm chỉnh cỡ đầu lưu vào `placements`, chiều cao đổi theo, ảnh ba mặt vẽ ra, 2 dấu + ghi chú lưu, PNG overlay có, Esc. Lần chạy đủ đã qua; ảnh chụp ở `work/vrm-c3/shots/`.

Chưa làm so với app kit: thước chiều cao, hai khung trực giao trước/bên riêng, gizmo kéo phần trên mô hình (đang dùng ô số), ảnh nguồn nhỏ ở góc bước Tỷ lệ, vai/đáy quần trong số đo.

### C4 · Bước muộn còn thiếu

API: `server-late.mjs` (`info`, `gaze`, `finish`, `review`, `motions`). UI mới có: nút biểu cảm bật 1/0, VRMA đã đăng ký, xuất, `review`, `finish`, nhờ `expressions` / `expressions-redo` / `free`.

Còn thiếu:

- Rig: xương, slider khớp, lò xo (xem dữ liệu `rigGuide` / `springs` trong `project.json`; pipeline vẫn ở kit).
- Gaze `PATCH .../gaze`.
- Metadata VRM `PATCH .../info`.
- Đăng ký VRMA mới (`POST /api/motions`).
- T-pose (nút **Dừng** chuyển động đã có từ C3).
- ~~Panel nhân vật hoàn thành hiện form nguồn~~: xong ở C3, nhân vật hoàn thành mở bước Chạy thử.

Xem HIYUKI: MToon qua three-vrm. Chưa có helper xương / lò xo trên viewport.

### C5 · Vòng agent còn thiếu

Đã có: preview + tạo request, copy clipboard, poll 1,5 s khi `job.stage` hoặc `step` đổi, nút Dừng (`POST .../cancel`).

Còn thiếu:

- ~~Dòng tiến độ agent (`job.line`)~~, ~~khóa nút ghi khi đang làm, 409 toast tiếng Việt~~: xong ở C3.
- Làm lại từ bước (`POST /api/characters/:id/remake`): chưa có nút (bước cũ đang chỉ đọc).
- Request `free` chưa gửi ảnh màn hình (`PUT .../attachment`).
- Lời nhờ phải giữ origin Studio (`http://127.0.0.1:<cổng>`). Agent `begin` tìm app qua `/api/app`. Không bảo user bật cổng 8766.

Không spawn agent từ trang.

### C6 · Đưa lên sân

HIYUKI trên sân vẫn là GLB đã xuất (`src/studio/avatar.ts`, `public/assets/hiyuki/HIYUKI.glb`, pipeline `D:\METAGRIT\charakuru-avatar`). Xưởng native chưa có nút “đưa lên sân”.

Làm một trong hai, hỏi user nếu chưa rõ:

1. Giữ pipeline GLB hiện tại; nút chỉ mở thư mục / nhắc xuất.
2. Nạp VRM hoàn thành thẳng lên sân nếu đủ clip.

Không ghi `public/assets/hiyuki/` khi user chưa duyệt.

### C7 · Cắt launcher iframe

Còn sống:

- `tools/vite-charakuru.ts` (`/__charakuru/status|start|stop|folder`)
- `vite.config.ts` vẫn gọi `studioCharakuru()`
- `tests/studio-guard.mjs` vẫn kiểm `/__charakuru/*`
- Lệnh cũ `charakuru.start|stop|tab` trong workspace chỉ là no-op

Khi xưởng native đủ dùng: gỡ plugin start/stop kit, sửa `studio-guard.mjs` sang `/__vrm` và `/api`, giữ đọc AppData. `src/studio/charakuru.ts` có thể giữ làm re-export hoặc đổi import trong `studio.ts`.

### C8 · Bản build và nợ kỹ thuật

- Engine không vào `dist/`. Hàng cây VRM đã bọc `import.meta.env.DEV`. Plugin Vite chỉ chạy dev/preview.
- `studio.ts` import tĩnh `charakuru.ts` → `vrm/workspace.ts` → `view.ts` → `@pixiv/three-vrm`. First-load Studio vẫn kéo three-vrm. Nên `import()` động khi mở hàng Charakuru; `?qa` không được tải chunk này.
- ~~`view.dispose()` chưa `forceContextLoss()`~~: xong ở C3.
- Docs: `docs/studio.md` mục Charakuru. Có thể thêm `docs/vrm.md` nếu UI 7 bước đã đủ dài.
- Phụ thuộc `D:\METAGRIT\charakuru` giữ nguyên trên máy local. Không vendor kit vào repo khi chưa có phép phân phối công khai.

## 5. Ràng buộc

- UI tiếng Việt. Không React. `h()`, bảng lệnh, token Studio.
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

Kiểm tay còn lại khi làm C3–C5: tạo nhân vật trên data tạm (đừng tạo trên AppData của user), lưu ảnh nguồn, copy request `images` (không chạy Tripo), POST không `X-Studio` → 403.

## 7. File chính

Mới đã có: `tools/vite-vrm.ts`, `src/studio/vrm/*`, `CHARAKURU_PLAN.md`.

Sẽ đụng tiếp: `src/studio/vrm/workspace.ts`, `api.ts`, `view.ts`, `vrm.css`, `tests/studio-charakuru.mjs`, `docs/studio.md`, `SESSION-STATE.md`. C7: `vite.config.ts`, `tools/vite-charakuru.ts`, `tests/studio-guard.mjs`. C6: `src/studio/avatar.ts` chỉ khi user chọn nạp VRM lên sân.

Kit (ngoài repo, chỉ đọc API/hành vi): `server-*.mjs`, `scripts/agent-session.mjs`, `public/app/`, `AGENTS.md`.
