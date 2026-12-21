# Xưởng nhân vật: đưa Charakuru thành tính năng của Studio

**Kế hoạch · đã duyệt 2026-12-21.** Mục tiêu: xưởng làm nhân vật VRM trở thành workspace thật của Studio. Workflow giữ đúng như Charakuru kit 2.0.0: bảy bước, chín loại việc nhờ agent, cùng điều kiện hoàn thành và cùng cách làm lại. Giao diện làm mới theo hệ thống Studio. Dữ liệu nằm trong dự án Studio. Nhân vật làm xong trở thành mục của dự án, mở được ở Nhân vật và Hoạt ảnh.

**Quyền dùng kit.** Ngày 2026-12-10, tác giả Charakuru đã trao đổi qua tin nhắn với user và cho toàn quyền tùy biến kit, đưa kit vào Studio và phát hành cùng Studio, vì xưởng sẽ đi theo hướng riêng. Vì vậy mã, script Blender, skill và asset đi kèm kit (rig mẫu, bộ tư thế biểu cảm, chuyển động đi bộ mẫu) được đưa vào repo và sửa như mã của Studio. Mỗi file chép vào ghi nguồn gốc trong *LICENSES/charakuru.md*. Bằng chứng tin nhắn do user giữ, ngoài Git.

## 1. Hiện trạng

- **Kit** (`D:\METAGRIT\charakuru`, bản 2.0.0, không có dependency npm, thư viện để sẵn trong `charakuru/public/vendor`) gồm ba phần:
  - giao diện SPA thuần trong `charakuru/public/app` (khoảng 4.000 dòng);
  - server Node trong `charakuru/server*.mjs` (khoảng 800 dòng), lưu mỗi nhân vật thành một thư mục `c_xxxxxxxx` có `project.json`;
  - agent bên ngoài (Claude Code hoặc Codex) làm mọi bước sinh và xử lý: Tripo Studio MCP, tạo ảnh, Blender 5.2 kèm VRM Add-on (khoảng 5.800 dòng Python).

  Agent báo lại cho server qua `charakuru/scripts/agent-session.mjs`. Ứng dụng không tự gọi dịch vụ trả phí nào.
- **Xưởng trong Studio** (`apps/studio/vrm/`, khoảng 9.000 dòng kể cả `vrm.css` 2.667 dòng):
  - là bản chép 1:1 giao diện kit, chỉ chạy ở `npm run dev`;
  - `tools/vite-vrm.ts` nạp module server của kit từ ổ D lúc chạy và chiếm cả đường `/api` của Vite;
  - dữ liệu ở `%APPDATA%\Charakuru`, không dính gì tới SQLite, catalog hay dự án Studio;
  - dùng một `WebGLRenderer` thứ hai, có `setInterval` và nghe phím riêng, không theo skill `studio-ui` (`check-ui.mjs` đang bỏ qua thư mục `vrm/`);
  - đi qua nhân vật chưa có đường nào vào Studio: HIYUKI được xuất bằng pipeline Blender bên ngoài rồi chép tay vào `public/assets`.
- **Bảng đối chiếu giao diện** ngày 2026-12-21 (`work/vrm-c9/parity.md`, ngoài Git): 63 dòng giống, 110 khác, 7 thiếu. Theo quyết định của user, chỉ sửa ba lỗi chặn việc dùng. Phần giống giao diện kit không đuổi tiếp, vì giao diện sẽ làm mới theo kế hoạch này.

## 2. Workflow phải giữ đúng

Thứ tự bước cố định. Chỉ hai việc đổi bước hiện tại: agent báo `complete` khi điều kiện hoàn thành đạt, hoặc người dùng làm lại từ một bước trước.

| # | Bước | Người dùng làm trên màn | Việc nhờ agent để đi tiếp | Điều kiện hoàn thành |
|---|---|---|---|---|
| 1 | Nguồn | Tải ảnh gốc (PNG, JPEG, WebP ≤ 20 MB), ghi đặc điểm cần giữ (≤ 2.000 ký tự) | `images`: vẽ 8 ảnh (đầu và thân, mỗi phần bốn hướng) và 3 ảnh ba mặt | đủ 8 ảnh |
| 2 | Ảnh | Đánh dấu chỗ cần sửa (bút, vòng, mũi tên, ghim, cả ảnh) kèm ghi chú | `image-fix`: vẽ lại ảnh đã đánh dấu · `models`: dựng mesh xám đầu và thân qua Tripo | có một mesh đầu và một mesh thân |
| 3 | Kiểm mesh | Xoay xem mesh, chọn làm lại đầu hoặc thân | `regenerate {part}` · `materials`: tách phần, UV, texture 4K, ghép lại kèm MToon | có bản ghép |
| 4 | Tỉ lệ | Chỉnh tỉ lệ và vị trí đầu, thân bằng gizmo, đặt ảnh ba mặt | `rig`: rig VRM qua Tripo, chuyển trọng số từ rig mẫu, xương tóc và lò xo | đã chuyển trọng số, có lò xo và VRM xem thử |
| 5 | Rig | Thử khớp, lắc để xem lò xo | `expressions`: dựng 26 biểu cảm trong Blender, gắn vào VRM | đã gắn biểu cảm và có VRM xem thử |
| 6 | Biểu cảm | Xem biểu cảm, chỉnh tầm nhìn (0,5–2,5), ghi chú nếu cần làm lại | `expressions-redo {note}`. Người dùng tự chuyển sang bước 7 | — |
| 7 | Chạy thử | Phát chuyển động đi bộ, đứng và VRMA riêng; điền thông tin VRM; bấm Hoàn tất | — | có VRM xem thử |
| — | Đã xong | Xem trước; xuất VRM hoặc `.charakit` | `free {skill, text, ảnh chụp}`: sửa màu, hình, độ lắc, mặt hay việc khác | có VRM xem thử |

**Việc nhờ agent.** Mỗi lúc chỉ một việc. Các trạng thái lần lượt:
- nháp → đã chép → khóa → đang chạy;
- kết thúc ở một trong ba trạng thái: xong, hủy hoặc bỏ qua; nếu lỗi, việc giữ trạng thái lỗi tới khi người dùng đóng.

Trong lúc khóa, mọi thao tác ghi lên nhân vật đó bị từ chối. Bấm dừng thì nhân vật trở về bản lưu trước khi agent bắt đầu.

**Làm lại từ bước N.** Hoàn tác các việc nằm sau bước N, mới nhất trước; có thể tạo bản sao trước. Bản trước giữ ở `project.prev.json`.

**Cách lưu.** Ghi các file trước, kiểm sha256, rồi thay `project.json` một lần (atomic). Mỗi lần ghi kiểm rằng `project.json` chưa bị ai đổi từ lúc đọc. File không được `project.json` liệt kê sẽ bị dọn.

## 3. Thiết kế đích

Đường dẫn in nghiêng là nơi sẽ tạo; đường dẫn bắt đầu bằng `charakuru/` là file trong kit.

### 3.1 Vị trí mã

| Phần | Nơi mới | Lấy từ kit |
|---|---|---|
| Miền dùng chung trình duyệt và Node: schema `project.json`, tiến trình, bước, VRM xem thử, khung xương, MToon, lò xo, đóng gói `.charakit` | *packages/avatar/* (TypeScript dần dần, three r180 và `@pixiv/three-vrm` của repo) | `charakuru/public/*.mjs` |
| Kho, việc nhờ agent, chín loại việc, làm lại, route | *apps/api/avatar/* | `charakuru/scripts/store`, `charakuru/scripts/requests`, `charakuru/server*.mjs` |
| CLI cho agent và script Blender | *pipelines/avatar/* | `charakuru/scripts/*.mjs`, `charakuru/scripts/*.py`, script của skill |
| Asset của bộ máy: rig mẫu `weighted-body.blend` 1,1 MB, tư thế biểu cảm, `elyth_base_walk_v1.vrma` | *packages/avatar/assets/* | `charakuru/assets/`, `charakuru/public/` |
| Tám skill (`tripo-agent-workflow`, `character-images`, `avatar-rigging`, `avatar-spring-setup`, `avatar-weight-transfer`, `avatar-expression-authoring`, `avatar-free-edit`, `charakit-project`) | `.agents/skills/` (đang nằm chưa theo dõi trong checkout chính, giống hệt bản của kit) | `charakuru/skills/` |
| Giao diện | *apps/studio/avatar/* (thay `apps/studio/vrm/`) | chỉ lấy hành vi, không lấy giao diện |

Sau khi chuyển xong, Studio không còn đọc gì ở `D:\METAGRIT\charakuru`. Kit trên ổ D chỉ còn là bản đối chiếu.

### 3.2 Dữ liệu trong dự án

- Mỗi dự án có kho nhân vật riêng: `AAA_HOME/projects/<dự án>/avatars/c_xxxxxxxx/`. Định dạng `project.json` vẫn là `charakit` bản 6, để `.charakit` xuất ra còn mở được bằng kit.
- SQLite giữ chỉ mục: mỗi nhân vật là một asset của dự án, có trạng thái, bước, việc đang chạy và các phiên bản VRM đã hoàn tất. Thêm migration mới, không sửa migration cũ.
- Route nằm dưới `/studio-api/v1/projects/<dự án>/avatars/...`, trên server của `apps/api` và middleware Vite (cả dev lẫn preview), qua `fromStudio`. Không còn chiếm `/api`. Agent gọi về đúng địa chỉ ghi trong việc nhờ.
- **Nhập nhân vật cũ:** chép (không chuyển) từ `%APPDATA%\Charakuru` bằng `.charakit`, chỉ những nhân vật user chọn. Không đụng bản gốc, nhất là `c_i34pcif2`.
- **Dữ liệu trình duyệt** dùng khóa theo dự án (`apps/studio/project/storage.ts`).

### 3.3 Giao diện mới theo Studio

Xưởng dùng bố cục chung của Studio, không phủ kín cửa sổ. Viết tiếng Việt, dùng token, mọi thao tác là lệnh, axe 0 lỗi. Công cụ `check-ui.mjs` kiểm cả thư mục xưởng.

| Vùng | Nội dung |
|---|---|
| Ô duyệt | Danh sách nhân vật của dự án: ảnh nhỏ, bước, trạng thái việc; tạo, nhân bản, đổi tên, xóa, nhập `.charakit` |
| Thanh bước (đầu viewport) | Bảy bước và Đã xong; bước đã qua bấm để xem lại; khóa khi agent đang chạy |
| Viewport | Renderer chính trên sân chung (bỏ renderer thứ hai). Tùy bước: ảnh nguồn, lưới 8 ảnh, mesh xoay, gizmo tỉ lệ với ba khung, VRM có xương, biểu cảm và chuyển động |
| Thuộc tính | Bảng của bước hiện tại: thông số, ô ghi chú, nút **Nhờ agent**, làm lại; tab Thông tin VRM, Ghi chú |
| Dock | **Tiến trình**: việc đang chạy, các bước agent báo, nhật ký; **Hiệu năng** |
| Hộp thoại | Việc nhờ agent (xem và sửa chữ, chép, đang chờ agent), dừng, làm lại, cài đặt agent và chế độ ảnh |

- **Hoàn tác:** áp cho chỉnh sửa trên màn (đặc điểm, đánh dấu, tỉ lệ, tầm nhìn, thông tin VRM) qua `ui/history.ts`.
- **Hỏi trạng thái:** chỉ chạy khi xưởng đang hiện. Tiến trình hiện trong `ui/tasks.ts`.
- **Lệnh:** mỗi thao tác là một lệnh `avatar.*`, có dòng trong bảng lệnh, phím trong `ui/keymap.ts`, móc `data-*` và thành viên `__studio.avatar`. `__studio.charakuru` giữ làm bí danh một vòng.

### 3.4 Đưa nhân vật vào dự án

Hoàn tất ở bước 7, hoặc sửa xong ở chế độ Đã xong, tạo một phiên bản VRM mới của asset trong SQLite. Một module dựng VRM chung (gom từ `xueli.ts` và phần VRM của `vrm/view.ts`) mở mọi nhân vật VRM của dự án ở Nhân vật và Hoạt ảnh. Danh sách mục lấy cả nhân vật từ catalog, không chỉ danh sách viết cứng `ALL`. Muốn quay lại phiên bản trước thì chọn phiên bản đó.

### 3.5 Agent và dịch vụ trả phí

- **Chép lời nhờ:** giữ cách chép lời nhờ sang Claude Code hoặc Codex. CLI *pipelines/avatar/agent-session.mjs* báo tiến độ và kết quả về Studio.
- **Bắt đầu từ Studio:** Studio không gọi Tripo hay dịch vụ tạo ảnh. Mọi bước tốn phí do agent chạy, và user duyệt từng lần. Giao việc trực tiếp qua MCP thuộc P9 trong lộ trình.
- **Hết giờ:** thêm thời hạn cho việc bị bỏ dở (kit không có), có nút nhận lại hoặc đóng.

## 4. Các vòng

Mỗi vòng có nhánh và worktree riêng, qua cổng, mở PR vào `main` để user gộp.

| Vòng | Việc | Đạt khi |
|---|---|---|
| A0 · Nền | Ghi *LICENSES/charakuru.md* (quyền ngày 2026-12-10, danh sách file và sha256 lấy từ `charakuru/RELEASE-MANIFEST.json` của bản 2.0.0). Viết bảng workflow ở mục 2 thành dữ liệu kiểm thử: mỗi loại việc có đầu vào, đầu ra, điều kiện hoàn thành, cách hoàn tác | Bảng phủ đủ 7 bước, 9 loại việc, làm lại và lưu |
| A1 · Đưa bộ máy vào repo | Chép kho, việc nhờ agent, CLI, script Blender, skill và asset vào vị trí ở mục 3.1. Chạy trên Node 24 và three r180, hành vi giữ nguyên. Xưởng cũ trỏ vào bộ máy trong repo thay cho ổ D | Bài kiểm Node của bộ máy qua: tạo, sửa bước đầu, vòng đời việc nhờ, `complete` của từng loại với dự án mẫu, làm lại, `.charakit` đi và về. Bài cũ của xưởng vẫn qua |
| A2 · Dữ liệu theo dự án | Kho trong `AAA_HOME`, migration SQLite, route `/studio-api/...`, chặn truy cập sai nguồn; chạy ở dev, preview và API trên máy; nhập nhân vật cũ bằng bản chép | Hai dự án tách biệt; mở lại thấy đúng; bản build có xưởng; `tests/studio-guard.mjs` mở rộng qua |
| A3 · Khung workspace mới | Đổi tên thành Xưởng nhân vật, chỉ tiếng Việt, bỏ nhận diện kit. Bố cục ở mục 3.3, ô duyệt, thanh bước, renderer chính, lệnh, phím, ghi chú, hoàn tác, `__studio.avatar` | Shell, a11y và bài kiểm phím qua; `check-ui` 0 lỗi trên thư mục mới; mỗi cửa sổ chỉ còn một ngữ cảnh WebGL |
| A4 · Bước 1–3 | Nguồn, Ảnh (công cụ đánh dấu), Kiểm mesh | Bài kiểm luồng chạy bằng dữ liệu mẫu, không gọi dịch vụ ngoài |
| A5 · Bước 4 | Tỉ lệ: gizmo, thước, ba khung, ảnh ba mặt, hoàn tác | Số đo và vị trí lưu ra trùng với kit trên cùng dữ liệu |
| A6 · Bước 5–7 và Đã xong | Rig, Biểu cảm, Chạy thử, thông tin VRM, VRMA, xuất VRM và `.charakit` | VRM xuất ra mở được bằng kit và bằng Studio |
| A7 · Việc nhờ agent | Hộp thoại, chép, khóa, tiến trình, dừng, lỗi, làm lại, việc tự do kèm ảnh chụp, thời hạn | Vòng đời đủ trạng thái kiểm bằng agent giả lập |
| A8 · Vào dự án | Phiên bản VRM trong SQLite, module dựng VRM chung, mục động ở Nhân vật và Hoạt ảnh | Một nhân vật mẫu hoàn tất trong xưởng mở được ở Nhân vật và Hoạt ảnh; quay lại phiên bản trước được |
| A9 · Gỡ bản cũ | Xóa `apps/studio/vrm/`, `vrm.css`, `tools/vite-vrm.ts`, `tools/studio/charakuru-config.mjs` và khóa kit trong `studio.local.json`, CSS thừa trong `studio.css`; sửa bài kiểm và tài liệu (hướng dẫn, móc, kiểm thử, kiến trúc) | Cổng đầy đủ xanh; ảnh chuẩn không đổi ở các workspace khác; bảng workflow đạt 100% |

**Thứ tự.** A0 → A1 → A2. A3 bắt đầu sau A0, chạy trên API giả lập. A4, A5, A6 chạy song song sau A3 vì không chung file. A7 cần A2 và A3. A8 cần A2 và A6. A9 làm cuối.

## 5. Rủi ro

- **Môi trường agent:** cần Blender 5.2 kèm VRM Add-on, Tripo Studio MCP và tài khoản. Bài kiểm trong cổng dùng dữ liệu mẫu và agent giả lập; chạy thật chỉ khi user duyệt.
- **Bộ nhớ GPU:** gom về một renderer phải giải phóng mesh và texture khi đổi bước; đo trong vòng A3.
- **Bản kit mới:** kit có bản mới thì đối chiếu bảng workflow trước khi lấy thay đổi. Mã trong repo là của Studio, không đồng bộ tự động.
- **`c_i34pcif2`:** chỉ chép, không sửa bản gốc.

## 6. Quyết định đã chốt (user, 2026-12-21)

1. **Tên workspace:** "Xưởng nhân vật". Id `charakuru` và bí danh `vrm` giữ cho liên kết cũ.
2. **Ngôn ngữ:** chỉ tiếng Việt như phần còn lại của Studio. Bỏ nút đổi tiếng Anh và khóa `vesper_vrm_lang_v1`.
3. **Nhận diện kit:** bỏ hẳn. Xưởng sẽ phát triển theo hướng riêng của Studio, nên không còn logo Charakuru, dòng Sponsored by Tripo hay chữ ký Made by Nano, và route `/__vrm/brand/` bị gỡ. Nguồn gốc mã vẫn ghi trong *LICENSES/charakuru.md*.
4. **Nhân vật cũ:** chép `c_6omuh0o7` (nguồn của HIYUKI), `c_qels1j72` và một bản sao của `c_i34pcif2` vào studio-demo. Bản gốc trong `%APPDATA%\Charakuru` giữ nguyên.
5. **Phát hành:** tác giả đã cho phép, vì xưởng được tùy biến theo hướng riêng. Studio được phát hành kèm phần đã chuyển từ kit.

## Kiểm thử hiện có

Chạy Vite trên loopback với dữ liệu tạm và tắt âm trước khi tương tác. Có ba bài: [luồng xưởng](../../tests/studio-charakuru.mjs), [chặn truy cập sai nguồn](../../tests/studio-guard.mjs) và [góc khung 3D](../../tests/studio-stagekit-vrm.mjs). Hiện chỉ bài cuối nằm trong `tools/test/suite.sh`; hai bài kia chạy khi máy có kit. Dừng server và đóng trình duyệt sau mỗi lượt thử. Không gửi yêu cầu tạo tài nguyên ra dịch vụ ngoài.
