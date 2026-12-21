# Cấu trúc bên trong AAA Studio

**Khảo sát trước khi chuyển.** Cấu trúc thực tế đã chuyển sang apps, packages, projects, pipelines và integrations. Xem [dự án cài kèm](../../projects/studio-demo/README.md) để biết vị trí hiện hành. Khảo sát worktree `codex/studio-layout` dựa trên `ac1dea5`. Đối chiếu riêng nội dung lô 17 tại `1d0e408`. Xem [mục lục](../README.md), [quy tắc đang áp dụng](../decisions/organization.md), [kiến trúc local](local.md) và [lộ trình](../roadmap.md).

## Quyết định quan trọng nhất

**Cập nhật hướng đích theo [kế hoạch studio-demo](../planning/studio-demo.md).** Studio khởi động trống. Dự án mẫu duy nhất sở hữu nội dung trong projects/studio-demo/content và tham chiếu file dựng sẵn trong public qua catalog. Bản đồ offline và thống kê bên dưới là ảnh chụp lần khảo sát trước quyết định này. Với tài nguyên game, dùng bảng phân loại trong kế hoạch mới để chọn đích cuối cùng.

**Chia theo nơi chạy và người chịu trách nhiệm trước khi chia theo loại file.** Studio cần mở được ngay cả khi máy không có Blender, công cụ dựng clip hay thư mục skill. Một script đóng gói cũng phải dùng được công thức của nhân vật mà không khởi động giao diện. Hai nơi đang dùng chung mã nhưng chưa có chỗ lưu riêng cho phần dùng chung đó.

Giữ cấu trúc ứng dụng hiện tại, một backend ghi SQLite và worker độc lập. Chỉ đưa vào packages thứ có thể dùng cho nhiều dự án. Phần chơi được riêng của Studio demo thuộc *projects/studio-demo/content*. Tu Tiên dùng hợp đồng riêng, không nhận các nhân vật demo hoặc công cụ tác giả.

### Cách tra một file

Bản đồ offline **structure.html** trong thư mục AAAStudio-Data cạnh repo cho phép tìm đường dẫn cũ, vị trí dự kiến và những nơi đang tham chiếu. Chọn bộ lọc **Tách trước** để xem các điểm cần xử lý phụ thuộc. Chọn **Lô 17** để xem riêng thay đổi đang chờ gộp. Bảng này là kết quả khảo sát, không thay thế bảng layout.csv của đợt chuyển trước.

| Phân loại | Số đường dẫn | Cách dùng |
|---|---:|---|
| Giữ | 734 | Giữ tại chỗ, gồm cả file công khai, giấy phép, skill và cấu hình ổn định |
| Chuyển nhóm | 394 | Vị trí gợi ý nếu thay đổi module liên quan. Không chuyển hàng loạt chỉ để đạt sơ đồ |
| Tách trước | 35 | 33 file mã và 2 file cấu hình dùng chung. Giải quyết nơi gọi, kiểu dữ liệu hoặc quyền sở hữu trước |
| Theo lô | 1 | Xác minh việc bỏ sân neutral-grid khi tích hợp |

Tổng cộng 1.136 file của worktree khi lập báo cáo và 28 đường dẫn mới từ lô 17. Không đếm thư mục Git, node_modules, work, dist, out, cache Python, junction hoặc dữ liệu sản xuất bên ngoài. Kiểm tra tên đích không phân biệt hoa thường chưa thấy trùng. Đã đối chiếu riêng 405 tham chiếu cục bộ trong mã JS và TS mới hoặc sửa của lô 17, trong đó 67 tham chiếu xuất phát từ file mới. Cần chạy lại trên cây thực tế sau khi gộp.

### Các đường dẫn dễ sót khi gộp lô 17

Bộ lọc **Đường dẫn trong chuỗi** trên bản đồ chỉ ra 51 vị trí có đường dẫn src cụ thể nằm trong chuỗi JS hoặc TS. Đây là các vị trí cần xem lại khi đổi cấu trúc. Chúng vẫn đúng ở cây cũ. Vị trí dòng tính theo lô 17 và có thể thay đổi khi gộp.

| File ở lô 17 | Số chỗ | Cách xử lý |
|---|---:|---|
| sfx/uses.ts | 33 | Bảng vị trí phát âm thanh trỏ tới 7 file. Dùng một danh mục đường dẫn tương đối theo mã nguồn cho mỗi file, để nhiều cue dùng lại |
| characters/registry.ts | 5 | Kiểm mô tả nguồn Xiao, actor, kiếm, hiệu ứng và vũ khí. Văn bản trên giao diện có thể sai dù build qua |
| studio-sfx.mjs | 5 | Sửa chuỗi tạo module, đường đọc bảng Foley và phép kiểm vị trí phát. Không bỏ kiểm chứng vì đường dẫn thay đổi |
| studio-vfx.mjs | 7 | Kiểm bảy nguồn tham chiếu trong thư viện đã chuyển sang packages/vfx/library. Phân biệt đường trong Git lịch sử với đường trên đĩa |
| vfx-rooms-frozen.mjs | 1 | Kiểm chỗ đọc adapter material. Giữ dữ liệu chuẩn để so sánh |

### Bằng chứng từ cây mới

| Quan sát | Hệ quả thực tế | Quyết định |
|---|---|---|
| 38 file đặt thẳng trong `apps/studio`. [studio.ts](../../apps/studio/studio.ts) có 2.007 dòng và 66 tham chiếu cục bộ trực tiếp | Thêm một tab dễ chạm cả vòng lặp, phím và trạng thái | Giữ mount làm điểm lắp ráp. Chuyển hành vi về workspace theo từng bài kiểm |
| Studio trỏ trực tiếp vào pipelines 22 lần ở mã chạy và 3 lần ở kiểu. Lần theo import từ boot tới 38 file pipeline, gồm cả GLSL | Dọn theo tên thư mục có thể làm hỏng tải chiêu ngay trong Studio | Đưa các phần dùng khi phát vào content cùng khai báo kiểu. Giữ lệnh bake, pack và đối chiếu ở pipelines |
| Ba script sản xuất import ngược 5 lần tới 4 file của giao diện | Bộ xuất phụ thuộc cấu trúc editor | Chuyển fit, face, rig và release của HIYUKI về content sau khi tách kiểu Step |
| Không có import từ packages sang apps. Tuy nhiên combat, team và skills gọi DOM qua core | Đổi tên core thành SDK vẫn chưa tạo được runtime cho game khác | Tách sự kiện, luật chơi và cách hiển thị trước khi chia sẻ |
| 42 file âm thanh và dữ liệu nén cạnh các bộ HIYUKI, 20.668.657 byte | Đây là đầu vào phát, nhiều đường dẫn được tính tương đối | Chuyển cùng bộ nạp và xác minh hash. Không suy ra kích thước tải trang từ dung lượng gốc |
| Lô 17 khác mốc gốc ở 84 đường dẫn, gồm 55 sửa, 28 thêm và 1 bỏ | Cây đang khảo sát chưa chứa các thay đổi này | Chốt đường dẫn sau khi đối chiếu main mới. Không khôi phục neutral-grid đã bị lô 17 bỏ |

Đếm bằng AST TypeScript trong apps, packages, pipelines, tools, tests, projects và cấu hình Vite. Phân biệt import kiểu, import tĩnh, import động có chuỗi cố định và new URL tương đối. Lần theo từ boot bỏ qua cạnh chỉ dùng cho kiểu. Kết quả mô tả quan hệ trong mã, gồm cả nhánh DEV. Chuỗi ghép, glob, CSS, mã do Python sinh và đường dẫn do người dùng cung cấp cần kiểm riêng. Không dùng kết quả này làm danh sách xóa.

## Cây đích và chiều phụ thuộc

```text
apps/
  studio/    boot.ts  studio.ts  shell/  ui/  styles/  stage/  subjects/  workspaces/  review/
  api/       server.ts  console/  http/  modules/  projects/  sqlite/  storage/  backup.ts
  client/    node.ts
  mcp/       index.ts
  worker/    index.ts
  integration/   demo.ts  verify.ts
packages/
  runtime/  renderer/  animation/  audio/  vfx/
projects/
  studio-demo/   project.json  catalog/  content/
integrations/
  tutien3d/      motion.json
pipelines/   blender/  audio/  voice/  các quy trình theo nội dung
tools/       vite/  studio/  assets/  audit/  test/
tests/       contracts/  fixtures/  lib/  studio/  runtime/  characters/  audio/  vfx/
docs/        overview/  architecture/  decisions/  studio/  development/  operations/
             production/  planning/  research/
```

Đây là sơ đồ trách nhiệm. Tạo thư mục khi chuyển phần sử dụng đầu tiên. Giữ các thư mục nền tảng và dữ liệu ở mục cuối. *packages/core* chỉ biến mất sau khi không còn nơi gọi.

| Nơi gọi | Được dùng | Ngăn phát sinh mới |
|---|---|---|
| Studio | UI, mã trình duyệt trong packages, content của dự án đã chọn, client HTTP trình duyệt | Node, SQLite, script sản xuất, thư mục skill, file thuộc tools |
| Content dự án | Hợp đồng, mô hình dữ liệu và module dùng chung | Import UI, dự án khác hoặc tự truy cập đường dẫn máy |
| Packages | API công khai của năng lực thấp hơn | apps, projects, công cụ tác giả, quy tắc đặc thù của Tu Tiên |
| Pipeline | Content, packages, công cụ đóng gói | Gọi ngược panel, DOM của Studio hoặc ghi đè file đã phát hành |
| MCP và worker | Client Node và HTTP theo quyền được cấp | Mở SQLite, tự đọc kho dự án khác hoặc tự cấp quyền phát hành |
| API | Module nghiệp vụ, adapter dự án đã đăng ký, SQLite và kho file | Phụ thuộc Vite hay chạy game trong tiến trình ghi |

Chỉ chặn phụ thuộc mới khi còn nợ cũ. Lưu từng ngoại lệ bằng cặp file và loại import. Xóa ngoại lệ cùng lần sửa cuối. Một module nhỏ có thể là một file, không buộc mỗi thư mục có index, service, repository hoặc package.json.

## Giao diện Studio

### Điểm vào, khung và vùng xem

| Nhóm đích dưới apps/studio | Thành phần và giới hạn |
|---|---|
| boot.ts và studio.ts | Giữ URL trong HTML. boot chỉ hiện danh sách dự án. Sau khi mở dự án mới tạo renderer, tài nguyên và nhịp khung hình. mount liên kết các vùng qua host. Không thêm thao tác riêng từng nhân vật vào mount |
| shell | workspaces, boot-screen và picker của lô 17, tree, state, guide, toast, words. Đưa shell, commands, command, keymap, history, tasks và palette từ ui vào đây. api.ts hiện mô tả window.__studio, đặt tên automation để phân biệt với HTTP |
| ui | Giữ dom, bits, icons, button, field, table, menu, tabs, slider, dialog, splitter, tooltip, thumbgrid và các điều khiển dùng lại. `apps/studio/ui/dom.ts` có 64 nơi dùng theo đồ thị, nên giữ ổn định. Nhận dữ liệu qua tham số, không tự chọn nhân vật |
| styles | tokens → base → shell và dock. Giữ CSS của panel cạnh panel. Kiểm thứ tự import của style, studio và roster trước khi gom |
| stage | stage, camera, arenas, ink-wash-stage. Nhận stagekit của lô 17 vào kit gồm backdrop, floor, look, palette, shots, turntable và CSS. Dùng một nơi quản lý nền, góc máy và ánh sáng |
| stage/effects | source, player, viewport, place và adapters cho clip, frame, game, material, stage, vendor. Mỗi nguồn biết tua và dispose. Workspace quyết định giao diện hiển thị |
| subjects | Quản lý đối tượng trên sân qua hợp đồng chung. Cấu hình Xiao, Tuyết Ly, vũ khí và các nhóm chiêu HIYUKI thuộc content của demo. Giữ R1 vì là mã nhóm chiêu |
| review | notes, compare, refvideo, replay, measure, ticks, perf, perfhud và qa. Ghi theo tick hoặc frame cùng tốc độ, phát lại bằng snapshot. Không sở hữu vòng lặp riêng |

**Trình tự tách mount.** Bắt đầu với khai báo StudioHost và kiểu của các thao tác. Tách phần chọn vật thể, sau đó đăng ký panel và lệnh, cuối cùng mới tách phần cập nhật frame. Giữ một nơi gọi cập nhật, một nơi hủy đăng ký. Sau mỗi lần tách, thử chọn nhân vật → tua clip → vào Phòng tập → thoát → kiểm clip, thời gian, camera, tốc độ và phím. Không đổi tên window.__studio, ID lệnh, URL, khóa localStorage hay cấu trúc note.

### Bảy workspace theo ID của lô 17

| ID | Thư mục con hoặc nhóm file | Giữ riêng |
|---|---|---|
| character | panel, registry, local, rig, materials, model | Sổ nhân vật và LOD. Việc tạo model trên sân thuộc subjects |
| charakuru | entry, home, workspace. kit gom api, models và lang. viewport gom view, gizmo và marks. steps gom early, late, parts và fbx-settings. dialogs gom notice, request và hộp thoại | Chỉ mở qua DEV và import động. Tách phiên khỏi workspace 1.346 dòng. Kiểm với dữ liệu giả, giữ dự án và giấy phép kit ngoài repo |
| animation | clips, timeline, inspect, motion | Timeline xuất thao tác play, pause, seek và tốc độ cho khung. Picker dùng chung đặt ở shell |
| vfx | fxlist, skill, layers, preset, shaderlab, skill-viewer | Chỉnh chiêu đang chọn. Dùng bộ phát của stage, không tải cả thư viện khi mở một chiêu |
| sfx | catalogue, uses, measure và panel của lô 17 | Hiển thị và đo. Trộn âm, DSP và cue ở audio. Bài thử tự động luôn tắt tiếng |
| library | browser, labhost, rooms, room-list, từng phòng, paintpad, shots và dossier | Giữ mẫu vendor tách khỏi bản phát hành. Mỗi phòng chỉ tải khi được chọn |
| arena | fight gồm runtime, fight, flags, input, practice, studio-ctl, studio-host. hud sở hữu hiển thị trận | legacy-game-arena vẫn đang chạy. Giữ ID tương thích khi thay chỗ, không xóa theo chữ legacy |

**Một vòng phụ thuộc cần xử lý.** [labhost](../../apps/studio/vfx/labhost.ts) nạp [rooms](../../apps/studio/vfx/rooms.ts) theo nhu cầu. Năm phòng koi, moon, prism, trinity và wyrm import ngược download và settle. Đây là vòng có import động, chưa phải bằng chứng gây lỗi. Đưa download về tiện ích lưu tệp của UI, settle về hàm chuẩn bị khung đầu bên stage. Giữ LabHost là import kiểu. Đối chiếu ảnh ở cùng frame vì settle ảnh hưởng thứ tự vẽ vật trong suốt.

## Runtime và các gói dùng chung

### Xử lý từng file trong packages/core

| File hiện có | Đích đề xuất | Điều kiện trước khi chuyển |
|---|---|---|
| audio-ui.ts | shell | Chỉ UI điều khiển mixer. Giữ mặc định âm thanh và khóa lưu tùy chọn |
| dom.ts | shell | combat, team, skills phát sự kiện. Host xử lý notice và colors. Kiểm thông báo Perfect dodge và parry trong Phòng tập |
| items.ts | subjects | Tách bảng chọn theo URL của demo khỏi bộ nạp. Kiểm Suhsin nạp đúng lúc và giải phóng sau khi đổi |
| warm.ts | stage | Giữ thứ tự warm, chờ GPU và hàng đợi nạp vật thể. Không buộc renderer biết actors của demo |
| camera-rig.ts và hero-lights.ts | workspaces/arena/fight | Đưa phần đọc FightState và team về host trận. Chỉ trích toán camera dùng lại khi có nơi dùng thứ hai |
| lights.ts, sceneLens.ts và view-size.ts | packages/renderer | Giữ một LightRig và một WeakMap cho mỗi scene tương ứng. Đọc kích thước qua hàm cung cấp, giữ chế độ capture cố định |

### Phần nên giữ nguyên trong lần đầu

- **runtime** giữ fightstate và luật áp dụng đúng tick. [team.ts](../../projects/studio-demo/content/practice/team.ts) dài 1.388 dòng, có cả logic riêng Xiao, hiệu ứng và âm thanh. Tách từng lệnh thành cập nhật trạng thái và sự kiện phát lại được. Đưa xử lý HUD, VFX và âm thanh vào host của demo. Kiểm thêm parry đang dùng world của renderer. Tránh đổi kết quả mô phỏng để tiện chia thư mục.
- **renderer** giữ render, theme, portrait, camera tự do và quản lý viewport. Đưa cấu hình riêng của world, grove, sky, sanctuary, surfaces, mapMaterials và votives về môi trường của demo. Giữ thuật toán dựng hình dùng chung ở renderer.
- **animation** giữ motion và secondary. Tách giao diện rig khỏi hiệu ứng kiếm trước khi chia sword-rig, xiao-gaze, xiao-acting và xiao-performance. Hai GLB được frostblade đọc qua URL tương đối. Không chuyển sang public vì lý do thẩm mỹ.
- **audio** tách vai trò mixer và đồng hồ, slot chiến đấu, nguồn Foley cùng index, bộ tổng hợp và worker DSP. Giữ cặp sfxSynth với worker và bộ sample cùng metadata. Worker DSP trình duyệt khác tiến trình nhận job local.
- **vfx** giữ API phát, nhóm hiệu ứng kiếm, tsvk, huyet-hoa, thien-quang và library. 25 module thư viện có khai báo kiểu ghép đôi được kiểm theo Git. Không chia nhỏ stringblade 1.543 dòng trước khi giữ được thứ tự cue, frame va chạm và ảnh chuẩn. Kiểm cả hướng animation → vfx và vfx → animation, vì quan hệ hai chiều giữa thư mục không đồng nghĩa vòng khởi tạo giữa hai file.

## Dự án và quy trình sản xuất

### Dữ liệu dùng khi phát

Đặt phần dùng chung lúc phát ở *projects/studio-demo/content*. Tính cả khai báo kiểu, 54 file từ pipeline và 4 file từ Studio là ứng viên. Khi chuyển, công cụ dựng lẫn Studio cùng trỏ tới một bản. Package chia sẻ không import nội dung game cụ thể.

| Nhóm | Mang sang content | Ở lại pipeline |
|---|---|---|
| hiyuki/combat và katana | kit, contact, effects, petals, rig, release, fit và face | bake, pack, render, viewer, portable và verify. Tách kiểu Step vì score của Studio đang kéo theo panel và timeline |
| hiyuki/twin | rose, rift, jade, void, brush, curve, crescent, constellation, elements | choreo, take, mix, đóng gói, xuất file và kiểm. Giữ README dùng trong bundle |
| hiyuki/water và lightning | hiệu ứng, score, stage và camera dùng khi phát | track, pack, bake, review, render, verify |
| hiyuki/iai, student10, loi-giang, anh-liet và hoa-luan | seat, stages và phần set, storm, rift, score, sentinel, flame được gọi thực tế | Biên soạn, đo, trộn, xuất và xem lại. Không chuyển mọi file tên score theo mẫu |
| eclipse-three và twin-casts | effect, volume.glsl, audio, casts, materials và sound | Trang độc lập, shell, build, so sánh và xuất |

**Các phụ thuộc ít thấy.** [frame.ts](../../apps/studio/vfx/adapters/frame.ts) dùng effect.sample và seek-core của skill. Dossier cùng dossier-jobs dùng spec-core. Kiểm quyền tái sử dụng và chuyển phần hợp đồng có thể chia sẻ sang packages/vfx, để skill dùng lại hoặc tiêu thụ đầu ra đã kiểm. Giữ nguyên hướng dẫn và các công cụ tác giả. Hai dữ liệu budgets và vfx-scene-ok trong tools đang được giao diện đọc. Khi tách, đưa chính sách chung sang hồ sơ demo và cho công cụ tạo manifest đọc cùng nguồn. Giữ thumbs của vendor theo giấy phép.

### Bên trong pipelines

- **blender** giữ rig_kit, vfx_kit, stitch, combat_timing và các công cụ chung. Nhóm script theo qingxiao, fox và hiyuki khi đủ độc lập. Kiểm import Python, thư mục chạy và đối số Blender. Giữ đường xuất tools/blender/out trong thời gian chuyển vì test team đọc trực tiếp.
- **audio** giữ công cụ đo, so sánh và đóng gói Foley. pilot quản lý phòng nghe và fixture. **voice** giữ aivis và voicevox độc lập vì môi trường và quyền khác nhau. Không đưa khóa hoặc kết quả dịch vụ trả phí vào repo.
- **hiyuki-iai** có 44 file trực tiếp. Gom theo hành vi allure, cheer, goodbye, idle, performance, walk. Mỗi nhóm giữ script dựng, góc máy, export và audit cạnh nhau. **hiyuki-twin** có 45 file. Sau khi tách phần chạy, gom phần còn lại theo audio, review và delivery nếu các đường gọi đã được cập nhật. Các nhóm nhỏ còn lại giữ phẳng.
- **integrations/tutien3d** là vị trí đích cho hợp đồng chuyển động hiện ở [projects/tutien3d](../../integrations/tutien3d/README.md). Chỉ đăng ký dự án khi chủ động kết nối. Game sở hữu importer, build, cache và rollback. Giữ generic cho dự án thử chưa có adapter.

## API local, MCP và worker

| Khu vực dưới apps | Hiện trạng | Ranh giới đích |
|---|---|---|
| api/server.ts và http | [server](../../apps/api/server.ts) chọn dự án, xử lý phiên, HTTP và tệp giao diện | Giữ entry. Tách phân giải phiên, quyền theo project, giới hạn body, route và lỗi. Không truyền đường dẫn hệ thống từ client |
| api/console | app.js, index.html, style.css đặt cạnh lớp nghiệp vụ | Trang quản trị loopback tách khỏi Studio. Sửa nơi đọc file tĩnh cùng lúc, giữ URL và danh sách file được phép |
| api/modules | catalog, jobs, release | Mỗi module nhận Store và project. Giữ ranh giới giao dịch. Catalog sở hữu revision và dependency. Jobs sở hữu lease, retry, hủy. Release sở hữu review, QA, phê duyệt, pin và thu hồi |
| api/projects | server và release cùng rẽ nhánh theo tutien3d | Adapter Tu Tiên kiểm bốn file, socket, hợp đồng chuyển động và guardian.sweep.v1. Adapter generic không được bỏ qua phê duyệt chung. Đăng ký bằng danh sách tin cậy |
| api/sqlite và storage | [db.ts](../../apps/api/db.ts) chứa schema, khóa, thao tác file và lỗi | Một Store ghi SQLite. Tách đường dẫn an toàn, hash và ghi nguyên tử thành storage. Định vị gốc repo từ entry, không đoán theo số cấp thư mục mới |
| api/backup.ts và tests | Kiểm toàn vẹn, backup, restore và bài kiểm lỗi | Giữ CLI có thể chạy khi server dừng. Không nhập bản thử vào kho thật |
| client, mcp, worker | MCP và worker cùng import api/client.ts. Server cũng đọc cấu hình từ đó | Đưa HTTP client Node và cấu hình phiên vào apps/client. Giữ key ở Node. MCP stdio chỉ đọc. Worker chỉ nhận việc đã cấp quyền. Trình duyệt không import fs |
| integration | demo và verify nối trực tiếp repo game cạnh Studio | Tách fixture khỏi server. Cập nhật npm scripts, đường dẫn AAA_GAME, tsconfig, test discovery và cách xác định thư mục pilot |

**SQLite.** Bốn migration tạo 24 bảng nghiệp vụ. Catalog chứa 11 bảng, release 7, jobs và notes 5, requests 1. Bảng schema_migrations được tạo riêng. Đặt SQL ở *api/sqlite/migrations*, giữ tên số thứ tự và nội dung. Loader so checksum sau khi chuẩn hóa xuống dòng. Thử kho mới, kho cũ đã backup, kho sai checksum và restore vào đích trống. Kiểm hai project có cùng mã asset không đọc chéo. Đường dẫn AAA_HOME và các object hiện hành giữ nguyên.

**P6.** Làm theo [kế hoạch mở Studio trống](../planning/studio-demo.md). Demo gốc cho phép chỉnh sửa và lưu trực tiếp trên máy. Khi API local gián đoạn, giữ thay đổi chưa lưu để thử lại. Khi đóng dự án, hủy truy vấn cũ và chặn kết quả về muộn. Notes cũ trên Vite và notes SQLite có cách định danh khác nhau. Chưa chuyển writer hoặc đồng bộ hai chiều.

## Công cụ, kiểm thử và dữ liệu

| Khu vực | Tổ chức đề xuất | Cần bảo toàn |
|---|---|---|
| tools/vite | local-guard, plugin Studio cho assets, notes, QA, VFX, thumbs, vendor và VRM | Các route dev, kiểm nguồn truy cập, ranh giới DEV và thứ tự plugin trong `vite.config.ts` |
| tools/studio | manifest, giới hạn tải, kiểm Charakuru, ghi chú, so ảnh, tạo worktree và gộp lô | CLI và cách chạy khi thư mục hiện hành khác gốc. Đặt tiện ích GLB chung ở tools/assets, công cụ riêng Xiao ở pipelines |
| tools/audit và tools/test | audit chứa công cụ thu và so bằng chứng. test chứa trình kiểm docs, layout, deadcode, suite và xếp hàng | Dùng chung hàng đợi GPU. Không khởi tạo hàng đợi riêng cho từng worktree |
| tests | Giữ contracts, fixtures, lib. Khi ổn định CLI mới gom bài vào studio, runtime, characters, audio, vfx | Chuyển sau cùng vì suite, tài liệu, skill và các bài gọi nhau theo đường dẫn. Giữ fixture ref-sync của chủ repo ngoài phạm vi xóa |
| docs | overview ghi quyết định còn hiệu lực. architecture giải thích thiết kế. decisions ghi quy ước đã duyệt. studio hướng dẫn sử dụng. development và operations hướng dẫn kiểm và chạy | Quy trình đã dùng nằm ở production hoặc README cạnh script. planning chỉ giữ phần chưa hoàn tất, research giữ kết quả tham chiếu. Chuyển hướng dẫn Charakuru đã tích hợp về studio khi đã tách nốt kế hoạch còn mở |
| public/assets | Toàn bộ model, môi trường, dữ liệu chiêu và hiệu ứng hiện tại thuộc demo. Giữ URL cũ trong giai đoạn đối chiếu | Tách preload khỏi trang đầu. Giữ model lớn ngoài Git, kiểm manifest và chỉ chuyển đường dẫn vật lý sau khi duyệt |
| vendor, LICENSES, .agents | Đầu vào bên thứ ba, ghi công và quy trình cho agent | Đối chiếu byte theo mốc Git, không gộp thư viện tham khảo vào bản công khai |
| notes/studio | Ghi chú cũ và ảnh được giữ tại checkout chính | Ghi chú mới và ảnh của demo lưu vào `AAA_HOME/projects/studio-demo/annotations`. Không ghi đè lịch sử cũ bằng dữ liệu thử |
| assets và kho ngoài | raw, studio-skills là nguồn sản xuất. AAA_HOME quản lý DB, blob, phiên và bản phát hành | [Quy tắc dữ liệu](../operations/data.md). Junction không phải bản sao lưu. Không quét dọn xuyên liên kết |

### Riêng thư mục work

Checkout chính có 199 thư mục con trực tiếp lúc khảo sát, trong đó 36 tên bắt đầu bằng studio trước dấu gạch ngang. Worktree thử giữ build riêng. Không thể suy ra quyền xóa từ tuổi hoặc tiền tố. Phân vùng cho **lượt chạy mới** trước, rồi mới xét các thư mục cũ.

| Vùng đề xuất | Ai ghi | Khi nào được bỏ |
|---|---|---|
| builds theo lô | Vite, bộ kiểm | Khi không còn server hoặc gate dùng, dựng lại được và đã tách bằng chứng |
| runs theo tác vụ | Worker, Blender, script | Khi job kết thúc, đã giữ nguồn duy nhất và kiểm đầu ra bàn giao |
| evidence theo lô | Kiểm hình, báo cáo QA, đo hiệu năng | Giữ mốc đã duyệt tới khi có mốc thay thế và đối chiếu được |
| cache theo công cụ | Công cụ tạo bản dẫn xuất | Khi xác minh tái tạo từ đầu vào còn đủ và không có khóa |
| logs và khóa GPU hiện có | Suite, queued, locked | Không di chuyển khóa đang dùng. Giữ log khi còn lô điều tra lỗi |

Các vùng này chưa phải đường dẫn đã tạo. Bản dựng dùng work theo lệnh đang có. Không biến work thành nơi lưu nguồn duy nhất hoặc kho hồ sơ dự án.

## Thứ tự triển khai sau khi duyệt

1. **Tách đợt chuyển cấu trúc đã duyệt khỏi đề xuất sâu này.** Chờ kiểm tra lại Git của lô 15–17. Đối chiếu layout.csv, import mới, neutral-grid và 25 file có xung đột khi thử gộp ba chiều tại mốc khảo sát. Không đổi đường dẫn hai lần trong khi các lô còn chạy.
2. **Khóa hành vi.** Lấy mốc build, manifest, danh sách API, đường dẫn công khai, ảnh sân và replay. Ghi nhận các lỗi còn mở, gồm timeout Perfect dodge ở lô 15. Kiểm lại ở cùng mốc trước khi quy lỗi cho cấu trúc.
3. **Gỡ phụ thuộc ngược, mỗi lần một nhóm.** Thử trước với hai hàm ở thư viện VFX vì phạm vi hẹp. Sau đó chuyển kit và contact của combat cùng nơi tiêu thụ. Kiểm cả viewer, script portable và bản dựng Studio. Đưa các file còn lại sang content khi qua được cùng phép thử.
4. **Tách API và giao diện theo chức năng.** Chuyển client Node trước, rồi adapter dự án. Chạy `npm.cmd run local:check` và `npm.cmd run local:verify`. Với giao diện, tách lần lượt shell, stage, từng workspace. Chạy bài tương ứng trên bản build riêng, trình duyệt headless tắt tiếng. Kiểm DEV và bản phát hành riêng biệt.
5. **Chỉ sau khi đã qua kiểm tra mới dọn core, tools và tests.** Chạy `npm.cmd test`, manifest và bộ kiểm toàn lô. Quét cả đường dẫn ngoài import như CSS, Worker, glob, URL, Python, shell, fixture và hướng dẫn. Kiểm hai chiều giữa import và vị trí file, xác minh dữ liệu và chạy lại khi mở từ gốc khác.

**Điều kiện dừng và quay lui.** Dừng nhóm đang chuyển nếu lệch thời điểm hit, mất lệnh, rò dữ liệu giữa project, thay hash nguồn, sai quyền hoặc mất khả năng khôi phục. Hoàn tác đúng nhóm đường dẫn cùng nơi gọi. Không chép đè toàn bộ worktree, không hoàn tác DB bằng cách thay một file SQLite đang mở. Chỉ cập nhật quy tắc [tổ chức](../decisions/organization.md) khi phương án đã được duyệt và áp dụng.
