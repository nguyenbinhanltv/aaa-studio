# Kiến trúc AAA Studio

Studio là ứng dụng Three.js chạy trong trình duyệt, kèm một backend Node ghi SQLite trên máy. Dữ liệu và API local: [kiến trúc local](local.md). Quy ước đặt tên: [tổ chức dự án](../decisions/organization.md). File của dự án cài kèm: [Studio Demo](../../projects/studio-demo/README.md).

## Thư mục và phần mỗi nơi sở hữu

| Thư mục | Sở hữu |
|---|---|
| `apps/studio` | Giao diện trình duyệt. `apps/studio/home.ts` là trang chủ, `apps/studio/boot.ts` khởi động một dự án, `apps/studio/studio.ts` lắp shell. `ui/` là bộ điều khiển dùng lại, `styles/` là token và CSS chung, `stagekit/` là nền, sàn, ánh sáng và góc máy. Mỗi workspace có thư mục riêng: `characters/`, `vfx/`, `sfx/`, `vrm/` (xưởng Charakuru). `arenas/` chứa sân và trận đấu, `project/` chứa phiên dự án và lưu trữ trình duyệt |
| `apps/api` | Backend local: Store SQLite trong `apps/api/db.ts` cùng bốn migration `001`–`004`, catalog, release, jobs, editor (tài liệu làm việc của dự án), backup, server HTTP loopback và trang quản trị (`index.html`, `app.js`, `style.css`). `apps/api/client.ts` là HTTP client Node chung. `apps/api/demo.ts` và `apps/api/verify.ts` chạy bài tích hợp với Tu Tiên |
| `apps/mcp` | Adapter MCP qua stdio, chỉ đọc |
| `apps/worker` | Worker nhận job kiểm file qua HTTP |
| `apps/package.json` | Gói Node riêng của ba tiến trình trên (Node 24, `zod`, MCP SDK). Cách chạy: [AAA Studio local](../operations/local.md) |
| `packages/runtime` | Trạng thái trận dùng chung `packages/runtime/fightstate.ts`: đối tượng `S`, hằng số thời gian, cooldown |
| `packages/renderer` | Dựng hình và môi trường: `render.ts` (bóng, bloom, méo, SMAA, ACES, độ phân giải thích ứng), `theme.ts`, `portrait.ts`, `freelook.ts`, `world.ts`, `sanctuary.ts`, `grove.ts`, `sky.ts`, `votives.ts`, `mapMaterials.ts`, `surfaces.ts` |
| `packages/animation` | `motion.ts`, `secondary.ts`, `sword-rig.ts` |
| `packages/audio` | `sound.ts`, bộ trộn chiến đấu `combatAudioEngine.ts`, Foley, bản thu, DSP và worker tổng hợp SFX. Quy trình: [âm thanh](../production/audio.md) |
| `packages/vfx` | `fx.ts`, `impact.ts`, `curl.ts`, `blade-style.ts`, thư viện hiệu ứng `library/` và các bộ `tsvk/`, `huyet-hoa/`, `thien-quang/`. Quy trình: [hiệu ứng](../production/vfx.md) |
| `packages/core` | Phần nối trận với trang: `dom.ts`, `audio-ui.ts` (nút `#mute`, Audio Mix, Giảm chớp), `camera-rig.ts`, `hero-lights.ts`, `lights.ts`, `sceneLens.ts`, `view-size.ts` (module duy nhất đọc kích thước cửa sổ), `warm.ts` |
| `projects/studio-demo` | Dự án cài kèm duy nhất. `project.json` khai báo id và trang vào. `index.html` là trang của dự án. `catalog/assets.json` liệt kê file dựng sẵn trong `public/` kèm SHA-256. `content/` là nội dung dùng khi phát: `practice/` (Qingxiao, trận, boss), `vfx/`, `animation/`, `audio/`, `characters/`, `effects/` và `items.ts` |
| `integrations/tutien3d` | Hợp đồng chuyển động `integrations/tutien3d/motion.json` cho game Tu Tiên. Chỉ dùng khi chủ động kết nối: [Tu Tiên](../../integrations/tutien3d/README.md) |
| `pipelines` | Quy trình sản xuất chạy ngoài Studio: `blender/`, `audio/`, `voice/`, các bộ `hiyuki-*`, `eclipse-three/`, `twin-casts/`. Mỗi bộ có README riêng |
| `tools` | Plugin Vite (`tools/vite-*.ts`), công cụ Studio trong `tools/studio` (manifest, ngân sách tải, ảnh chuẩn), trình kiểm trong `tools/test` (docs, layout, deadcode, suite, hàng đợi GPU), `tools/audit`, `tools/blender` và các script GLB |
| `tests` | Bài kiểm Node và Playwright. `tests/lib` chứa tiện ích chung, `tests/contracts` và `tests/fixtures` chứa dữ liệu chuẩn. Cách chạy: [kiểm thử Studio](../development/testing.md) |

Ngoài các thư mục trên: `public/assets` là model và dữ liệu dựng sẵn, phục vụ ở URL `/assets/...`. `vendor/` và `LICENSES/` giữ đầu vào bên thứ ba cùng ghi công. `.agents/skills` là quy trình cho agent.

## Chiều phụ thuộc

| Nơi gọi | Được import | Không import |
|---|---|---|
| `apps/studio` | `packages/*`, content của dự án đã mở, `project.json` | `apps/api`, module Node, `pipelines` |
| `projects/studio-demo/content` | `packages/*` | UI của Studio, dự án khác |
| `packages/*` | Gói khác trong `packages` | `apps`, `projects`, `pipelines`, `tools` |
| `apps/mcp`, `apps/worker` | `apps/api/client.ts`, tức HTTP tới backend | SQLite, file trong AAA_HOME |
| `apps/api` | Module của chính nó, `integrations/tutien3d/motion.json` | Vite, mã trình duyệt |
| `pipelines` | Content của dự án, `packages/*` | `apps/studio` |
| `tests`, `tools` | Mọi thư mục khác | — |

Studio không import backend. Trình duyệt chỉ đọc và ghi dữ liệu dự án qua route HTTP `/__studio/...` của Vite.

Không có import nào từ `packages` sang `apps`. Các chỗ còn sai chiều, đếm theo import tương đối:

- `packages` sang content của demo: `packages/animation/sword-rig.ts` (3), `packages/audio/combatAudioEngine.ts` và các file âm thanh (6), `packages/vfx/tsvk` (3), `packages/core/camera-rig.ts` (2, chỉ import kiểu).
- Content sang UI Studio: 10 import, ví dụ `projects/studio-demo/content/characters/hiyuki-combat/panel.ts` dùng `apps/studio/ui/dom.ts`.
- `apps/studio` sang `.agents` (4, từ `apps/studio/vfx/adapters/frame.ts`), sang `tools/studio/budgets.json` (2) và `vendor/thumbs/thumbs.json` (1).
- Trong `packages`: `core` import `renderer`, `animation`, `audio`, `runtime`, còn `renderer` và `vfx` import ngược `core`.

Khi sửa một file trong danh sách này, không thêm chỗ sai chiều mới. `tools/test/layout.mjs` chưa kiểm chiều import. Bài này kiểm mọi import tương đối trỏ tới file có thật, không còn import vào thư mục cũ `src/`, tên file không mang hậu tố phiên bản và mỗi file `.md` có mặt trong [mục lục](../README.md).

## Khởi động

### Trang chủ và định tuyến

1. `/` mở `index.html`, chạy `apps/studio/home.ts`. Trang chủ đọc `projects/studio-demo/project.json` và hiện một dòng dự án. Nút mở trỏ tới `entry` của dự án với `?project=studio-demo` và giữ các tham số còn lại của liên kết. `?project=` có id khác thì trang báo không tìm thấy dự án. Nút quản lý nạp `apps/studio/project/panel.ts` thành chunk riêng.
2. Plugin `studio-route` trong `vite.config.ts` định tuyến ở cả dev và preview. `/` hoặc `/studio` kèm `?project=studio-demo` mở `projects/studio-demo/index.html`. `?qa` và `?teamQA` không kèm dự án cũng mở trang này. Mọi địa chỉ khác về trang chủ. Bài kiểm thêm `?project=studio-demo` qua `tests/lib/demo-url.mjs`.
3. Build với `VITE_EDITOR_ONLY=1` bỏ hẳn demo: không có `public/`, không có trang dự án, trang chủ báo "Máy này chưa có dự án". Build thường có hai trang vào (`home` và `index`) và chép file của catalog từ `public/` sau khi kiểm SHA-256.

### Mở dự án

`projects/studio-demo/index.html` vẽ khung màn hình chờ trước mọi script, rồi chạy `apps/studio/boot.ts`. Mỗi bước dưới đây báo tiến độ cho `apps/studio/boot-screen.ts`. Lỗi khởi động trở thành màn hình lỗi.

1. `startSet()` trong `projects/studio-demo/content/items.ts` chọn bộ cần nạp theo địa chỉ. `?item=` là vật thể mở đầu. Suhsin chỉ nạp cho `suhsin` và `colossus`. Trận nạp cho Tacet Construct, `?boss=fox`, `?qa`, `?teamQA` và `?practice`. Không có `?item` thì nạp đủ.
2. Preload model, dựng HUD trong mã (chỉ vào trang ở `?qa`), dựng nút âm thanh, nướng âm và tạo renderer.
3. Tạo hai slot vật thể, `fox` và `fight`, trước dàn nhân vật, để thứ tự `scene.children` không đổi dù vật thể nạp lúc nào.
4. Nạp dàn nhân vật và Qingxiao, sân Torii, pool hiệu ứng, Suhsin nếu bộ có, bộ va chạm.
5. `stageFrame()` trong `apps/studio/arenas/legacy-game-arena/fight/frame.ts` dựng khung hình: trạng thái chung, Qingxiao, camera, vòng lặp và `StudioHost`. Nếu bộ có trận, trận vào slot ngay.
6. Warm-up biên dịch mọi vật liệu dưới màn hình chờ.
7. `?qa` dừng ở trận trần cho bài kiểm (`window.__qa`). Mọi trang khác chạy vòng lặp, rồi `apps/studio/arenas/legacy-game-arena/fight/studio-host.ts` nạp `apps/studio/studio.ts` thành chunk riêng. Màn hình chờ giữ tới khi Studio vào trang.
8. Studio nạp `apps/studio/project/session.ts` và khôi phục phiên: đọc tài liệu làm việc đã lưu, áp mức âm và preset. `?model=` mở model đã lưu. Nếu địa chỉ chỉ có `?project`, Studio khôi phục góc nhìn lần trước.

### Chunk trận và vật thể nạp sau

Trận (`apps/studio/arenas/legacy-game-arena/fight/runtime.ts`: combat, chiêu, HUD, phím, vòng parry, móc test) và Suhsin (`projects/studio-demo/content/practice/foxboss.ts`) là hai chunk riêng, mỗi chunk trong một slot. Khi trang mở không có trận, Studio nạp trận lần đầu cần tới, qua `fightFirst()` trong `apps/studio/studio.ts`: vào Phòng tập, phát một chiêu của đấu sĩ hoặc chọn boss.

Mọi lần nạp trong trang đi qua cổng warm `warmObject` của `packages/core/warm.ts`: `compileAsync` vào target của game, `initTexture` cho mọi texture, một frame thật dưới màn che, rồi `gpuFence`. Chỉ sau đó vật thể mới tính là đã nạp, nên chiêu đầu tiên không link shader nào. Trận không bao giờ bị trả lại. Suhsin được trả lại khi chuyển sang vật thể không cần cô: slot giải phóng đúng geometry, material, texture và skeleton mà lần nạp tạo ra, rồi báo phần còn lại (phải bằng 0).

Phím và chuột của trận chỉ nghe khi Phòng tập giữ quyền điều khiển (`apps/studio/arenas/mode.ts`). `apps/studio/arenas/legacy-game-arena/fight/input.ts` gắn listener khi Phòng tập nhận quyền và gỡ khi trả lại.

## Khung hình

`loop()` trong `apps/studio/arenas/legacy-game-arena/fight/frame.ts` chạy theo `requestAnimationFrame` và gọi `tick()`. Bài kiểm ở `?qa` tự gọi `tick()` với bước thời gian riêng.

- **Hai đồng hồ.** Thời gian thực, kẹp ở 1/24 s, điều khiển hitstop, slow motion, rung và phục hồi camera. Thời gian co giãn điều khiển chuyển động, chiêu và hiệu ứng. Hitstop đưa thời gian co giãn về 0, nên cả hình đứng cùng lúc. Đồng hồ thế giới (đối thủ, sân) chậm còn 4% khi chiêu cuối của Qingxiao đóng băng thời gian.
- **Thứ tự.** Input → trạng thái trận → di chuyển → mixer → lớp thủ tục (nghiêng, nhìn, IK chân, chuỗi lò xo) → hiệu ứng đọc lưỡi kiếm → camera → render. Hiệu ứng sinh từ sự kiện của clip chờ tới khi pose của frame đó có.
- **Bộ đệm input.** Phím nhấn trong một đòn đã cam kết được giữ `BUFFER` (0,18 s, trong `packages/runtime/fightstate.ts`) và kích hoạt ở frame hợp lệ đầu tiên. Parry cần một lần nhấn trực tiếp.

**Camera.** Khi khóa mục tiêu, tiêu điểm trượt về phía mục tiêu và tay cần dài theo khoảng cách, giữ nhân vật ở một phần ba bên trái. Đòn diện rộng kéo camera lùi, lướt mở ống kính một lúc. Rung là lò xo theo hướng đòn, cộng nhiễu vẫn chạy trong hitstop. `packages/renderer/freelook.ts` xử lý phím Alt.

**Đối thủ và sân.** Tacet Construct là đối thủ mặc định: một mesh không skin, bay và giật lùi bằng thủ tục trong `projects/studio-demo/content/practice/actors.ts`, đứng dậy 2 s sau khi bị hạ. Suhsin (`?boss=fox`) đánh một pha trong sân Torii. `projects/studio-demo/content/practice/foxboss.ts` diễn trạng thái mà trận sở hữu: máu, báo hiệu và sát thương ở lại trong trận. Mỗi đòn của cô chạm sau `STRIKE` giây kể từ lúc báo hiệu. Dạng khổng lồ chỉ đứng ngoài sân cho vật thể `colossus`. Sanctuary là cảnh quanh vòng sân chơi: `sanctuary.ts` dựng bộ Blender, `grove.ts` lá và cỏ, `sky.ts` bầu trời và thời tiết. Phản chiếu dùng một probe chụp lúc nạp, nên vũng nước không soi đấu sĩ.

## Dữ liệu dự án

| Dữ liệu | Nơi lưu | Ai ghi |
|---|---|---|
| Nội dung cài kèm | `projects/studio-demo` và `public/assets` | Chỉ đổi qua Git và pipeline. Studio không ghi |
| Tài liệu làm việc: ghi chú, nhãn, mức cue, preset, góc nhìn, model GLB tải lên | SQLite trong AAA_HOME, mỗi lần lưu là một revision riêng tư | `apps/api/editor.ts`, xem bên dưới |
| Ghi chú có ảnh | `AAA_HOME/projects/studio-demo/annotations` | `tools/vite-studio-notes.ts` |
| Dữ liệu trình duyệt theo dự án | localStorage và IndexedDB, khóa có tiền tố dự án | `apps/studio/project/storage.ts` |

**Lưu tài liệu làm việc.** `apps/studio/project/session.ts` gọi `/__studio/projects/studio-demo/editor`. Plugin `tools/vite-project.ts` nhận route này ở dev và preview, chỉ từ trang Studio, kèm header `X-Studio`. Plugin gọi `localEditor()` trong `apps/api/editor.ts`: hàm mở Store trực tiếp, hoặc gọi backend qua HTTP với khóa owner nếu `npm run local` đang giữ quyền ghi. Mỗi lần lưu nêu revision gốc. Lệch gốc trả 412. Một request id lặp lại trả đúng revision đã ghi. Đặt lại sẽ sao lưu tài liệu hiện tại vào `backups/` trước. Khôi phục chỉ nhận revision đã có bản sao lưu. Model tải lên tối đa 22 MB, không được trỏ URI ngoài.

**Trình duyệt.** `projectKey(name)` trả khóa `<dự án>:<tên>` cho mọi nội dung của dự án: ghi chú, cây, video tham chiếu, preset, sân, hồ sơ, bảng lệnh, Phòng tập. `projectDatabase(name)` đặt tên IndexedDB cho ảnh chuẩn theo cách tương tự. Tùy chọn của cả ứng dụng giữ khóa chung: bố cục, phím, perf HUD, mix và tắt tiếng (`vesper_audio_mix_v1`), hiển thị, ngôn ngữ VRM, tông sân phòng VFX. Dữ liệu cũ không có tiền tố được chép sang `studio-demo` một lần, khóa cũ giữ nguyên. Mỗi trang mở đúng một dự án. Hiện `activeProject()` luôn là `studio-demo`.

## Quy tắc hiệu năng

Mục tiêu 60–120 FPS, không frame nào quá 17 ms trong bài kiểm.

- **Không biên dịch hay upload giữa trận.** Mọi vật liệu được biên dịch dưới màn hình chờ: `warmup()` trong `packages/renderer/render.ts` biên dịch cả vật ẩn, mỗi module nhân vật và hiệu ứng có `warm(on)`. Hiệu ứng mới cũng cần một hàm như vậy. Kiểm bằng `tools/test/probe-frame.mjs`: phải báo 0 program được link.
- **Dùng pool, không cấp phát.** Hiệu ứng dựng một lần và dùng lại.
- **HUD DOM thường gây khựng, không phải WebGL.** Chrome raster HUD trên tiến trình GPU. Chỉ animate opacity hoặc transform, giữ các layer đang có (`will-change`), chỉ ghi DOM khi giá trị đổi, làm mờ `#hud` như một layer.
- **Đèn tồn tại suốt phiên**, chỉ làm mờ, không thêm mới: một đèn mới biên dịch lại mọi vật liệu có chiếu sáng.
- **Vật ẩn** ngay dưới scene bỏ qua bước tính ma trận, nên ẩn cả nhóm.
