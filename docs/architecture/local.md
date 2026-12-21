# Kiến trúc local của AAA Studio

SQLite và kho file trên máy phục vụ nhiều dự án. Tu Tiên là game tích hợp đầu tiên. [Hướng dẫn chạy](../operations/local.md) · [Dữ liệu](../operations/data.md) · [Kế hoạch cloud tạm hoãn](../planning/cloud.md)

Các phần dưới mô tả thiết kế đích. Phạm vi thực tế được ghi trong bảng kết quả cuối tài liệu.

**Khởi tạo kho mới theo [kế hoạch studio-demo](../planning/studio-demo.md).** Chỉ có một dự án đi kèm và chưa có phiên do người dùng mở. Tu Tiên vẫn là bài tích hợp đầu tiên, chạy riêng khi được chọn. Kho đã có dữ liệu giữ nguyên ID, quyền và lịch sử. Các ví dụ Tu Tiên bên dưới mô tả tích hợp, không phải cấu hình khởi động đích.

## Kiến trúc local trên một máy

```mermaid
flowchart LR
  UI[Studio Web] -->|loopback| API[Studio API]
  Client[Codex] -->|stdio| MCP[Adapter MCP local]
  MCP -->|loopback| API
  API --> Core[Studio Core]
  Core --> DB[(SQLite)]
  Core --> FS[Kho file local]
  W[Worker Windows] -->|claim và complete| API
  W --> Temp[Thư mục theo attempt]
  Core --> Temp
  Core --> R[Gói đã duyệt]
  R --> I[Importer của game]
  I --> G[Game Three.js offline]
```

Một backend sở hữu mọi thao tác ghi vào SQLite. Trình duyệt, MCP và worker đi qua cùng API. Worker có thể chạy song song các phép tính nhưng chỉ ghi kết quả tạm vào thư mục riêng. Game nhận gói qua importer, không mở database của Studio. Dùng một tiến trình backend cho mỗi thư mục dữ liệu, tránh các phiên dev hoặc worktree khởi động nhiều bộ điều phối lên cùng kho.

Giữ module nghiệp vụ và hợp đồng độc lập với driver. Repository nhận ID và DTO, storage nhận khóa tương đối. Vite tiếp tục phục vụ UI hiện có. Profile local mới có thể thử riêng, không làm Studio phụ thuộc vào backend khi chưa chuyển dữ liệu. Không yêu cầu Docker, máy chủ DB riêng, tài khoản cloud hay kết nối Internet.

<a id="erd"></a>

## SQLite và ERD local

Đề xuất một file `studio.sqlite` cho mỗi hồ sơ người dùng Windows, chứa nhiều project. Mọi quan hệ thuộc project dùng khóa ghép `(project_id, id)` và FK ghép tương ứng. Tách DB thử nghiệm khỏi DB thật. Không đặt DB đang mở trong Git, thư mục đồng bộ, ổ mạng, `work/`, `public/` hay `dist/`.

```mermaid
erDiagram
  PROJECTS ||--o{ PROJECT_PROFILES : defines
  PROJECT_PROFILES ||--o{ MOVE_CONTRACTS : pins
  PROJECTS ||--o{ ASSETS : owns
  ASSETS ||--o{ ASSET_VERSIONS : revisions
  ASSET_VERSIONS ||--o{ VERSION_FILES : contains
  BLOBS ||--o{ VERSION_FILES : stores
  ASSET_VERSIONS ||--o{ DEPENDENCIES : consumer
  ASSET_VERSIONS ||--o{ DEPENDENCIES : input
  PROJECTS ||--o{ JOBS : requests
  JOBS ||--o{ JOB_ATTEMPTS : tries
  ASSET_VERSIONS ||--o{ REVIEWS : inspects
  BUNDLES ||--o{ REVIEWS : checks
  REVIEWS ||--o{ APPROVALS : records
  BUNDLES ||--|{ BUNDLE_ITEMS : freezes
  ASSET_VERSIONS ||--o{ BUNDLE_ITEMS : selects
  BUNDLES ||--o{ RELEASES : publishes
  RELEASES ||--o{ RELEASE_PINS : retains
```

Sơ đồ thể hiện các quan hệ chính. Một review chỉ nhắm một trong hai loại đích. UUID và mã băm lưu bằng TEXT chuẩn hóa, byte và thời gian UTC mili giây dùng INTEGER, metadata JSON dạng TEXT được kiểm theo schema. Dùng NOT NULL, UNIQUE và CHECK cho điều kiện bắt buộc. Không cần extension riêng.

| Mốc | Nhóm bảng | Ràng buộc chính |
|---|---|---|
| P1 | `schema_migrations, projects, project_profiles, move_contracts, import_map` | Version migration và checksum. Slug project duy nhất. Profile và chiêu ghim hash từ game. Mỗi nguồn, ID cũ và hash trong project chỉ nhập một lần |
| P1 | `assets, asset_versions, blobs, version_files, dependencies, rights` | Duy nhất theo project, asset và revision. Lưu base revision, rig hash, phiên bản schema, đường dẫn tương đối, SHA-256, bytes, role, quyền và nguồn. Chặn phụ thuộc vòng |
| P2 | `reviews, approvals, audit_events, qa_runs` | Gắn người duyệt, bước, mục đích, hash preview và tập ứng viên. Lưu quyết định nối tiếp, không sửa lịch sử |
| P2 | `bundles, bundle_items, releases, release_pins` | Một version phát hành trong project chỉ trỏ một manifest đã kiểm. Ghi trạng thái publishing, published, revoked và giữ pin cho bản game cùng rollback |
| P3 | `jobs, job_attempts, job_inputs, job_outputs, notes` | Duy nhất theo project và requestKey, mỗi attempt có số thứ tự, worker, token, hạn và trạng thái. Ghi chú gắn revision, frame và attachment |

**Quy tắc ghi.** Bật và kiểm [foreign_keys](https://www.sqlite.org/foreignkeys.html) trên từng kết nối trước giao dịch. Đề xuất [WAL](https://www.sqlite.org/wal.html) trên đĩa local, `synchronous=FULL`, chờ khóa có giới hạn và theo dõi checkpoint. WAL cho phép đọc khi ghi nhưng mỗi thời điểm chỉ có một writer. Tuần tự hóa lệnh ghi qua backend, ngắt transaction trước khi đọc file lớn, render hoặc chờ người duyệt. Xử lý SQLITE_BUSY có giới hạn, trả lỗi rõ khi hết thời gian.

Nếu hai phiên sửa revision 7, chỉ một giao dịch được phép nâng head từ 7 lên 8. Phiên còn lại nhận conflict và diff. Thêm index theo project cho key asset, revision, dependency ngược, job sẵn sàng và hạn attempt. Mỗi lần nâng schema có backup, migration theo thứ tự và bài mở lại dữ liệu cũ.

## Kho file và phát hành local

Thư mục mặc định nằm dưới `%LOCALAPPDATA%/AAAStudio/local`. Đổi gốc bằng AAA_HOME trước khi nhập dữ liệu. Giữ quyền hệ điều hành cho đúng tài khoản. Bản thử tạo kho riêng trong `pilot/run-*` cạnh kho mặc định.

```text
data/studio.sqlite
projects/<projectId>/objects/<sha256>
projects/<projectId>/staging/<jobId>/<attempt>/
projects/<projectId>/releases/<bundleId>/<version>/
projects/<projectId>/qa/
```

1. Nhập có chọn lọc từ nguồn được phép. Giữ nguồn gốc, kiểm loại, kích thước, đường dẫn thật, junction và SHA-256. Thu gom blob trùng trong cùng project và cùng quyền lưu. Không đưa toàn bộ work vào DB.
2. Ghi file tạm, kiểm hash, chuyển sang đích bất biến cùng volume rồi liên kết với revision trong giao dịch ngắn. Dữ liệu thiếu hay file trôi sau sự cố vào báo cáo đối soát. Không xóa tự động.
3. Đóng băng tập revision và dependency. Đổi grip kiểm lại socket, clip và trail. Đổi âm chỉ mở lại nhánh audio và bundle. Duyệt phát hành đúng candidate hash sau QA.
4. Ghi release ở trạng thái publishing, dựng thư mục tạm, ghi manifest cuối, kiểm lại tập file và quyền, đổi tên cùng ổ tới đích chưa tồn tại rồi chốt published. SQLite và filesystem không có commit chung. Sau crash, đối soát bản dở trước khi tiếp tục. Importer chỉ nhận bản đã chốt qua danh mục phát hành local cập nhật nguyên tử.
5. Importer kiểm manifest hash đã ghim, từng file và profile trước khi đổi lock. Khi Studio tắt, game vẫn dùng cache hoặc thư mục release đã xác minh. Khóa cũ và bản đã duyệt vẫn được giữ cho rollback.

## Backend API độc lập với Vite

P1 chạy Node/TypeScript độc lập trên loopback. Dùng gốc `/studio-api/v1` để tránh `tools/vite-vrm.ts` nhận cả `/api` và `/__vrm/api`. Có thể đổi gốc bằng cấu hình client. Giữ Vite dev/preview cho Studio. Không reverse proxy hàng loạt các route local vào mạng. API và MCP phải đọc được catalog khi Vite tắt.

| Căn cứ trong repo | P0 kiểm kê | P1–P2 bổ sung hoặc giữ nguyên | Sau P1–P2 |
|---|---|---|---|
| `vite.config.ts`, `index.html`, `apps/studio/boot.ts` | Theo import, preload, worker, source map. `copyPublicDir:false` vẫn có `combat-assets` gọi `cpSync` cả public | Tách profile giao fixture bằng allowlist, kiểm sạch cả thư mục đầu ra. Không dùng lại `dist` | P2 kiểm gói từ thư mục sạch, chặn file riêng |
| `tools/vite-studio-assets.ts`, `tools/studio/manifest.mjs`, `budgets.json` | GET dev `/__studio/assets?fresh=1` có ghi file. `studio-manifest/1` quét GLB trong apps/studio, packages và public, một số file `required:false` | Tách bộ đọc khỏi IO, quét staging, thêm VRM, audio, dependency, kiểm file bắt buộc theo gói. GET chỉ đọc, refresh là thao tác riêng | P3 giao kiểm nặng qua worker |
| `tools/vite-studio-notes.ts`, `tools/studio-notes-core.mjs`, `apps/studio/notes.ts` | JSON, MD sinh ra, shots và localStorage có thể khác nhau | Thử ánh xạ ID trên fixture, giữ lối local | Nhập ghi chú theo revision, ảnh vào kho private, xuất MD theo yêu cầu |
| `tools/vite-studio-qa.ts`, thư mục QA riêng của studio-demo, replay | Xác định phiên, tick, phiên bản, ảnh và thông tin nhạy cảm | QA tối thiểu trên bundle thử | P3 liên kết blob, retention và chính sách chia sẻ |
| `tools/vite-studio-vfx.ts`, `apps/studio/vfx/dossier-jobs.ts`, `preset.ts` | Tách dossier, file, trạng thái tiến trình và preset trình duyệt | Chỉ đọc metadata mẫu. Giữ runner cũ | P3 thay polling toàn cục bằng job ID, preset chia sẻ thành revision |
| `tools/vite-vrm.ts`, `tools/vite-vfx-vendor.ts`, `tools/vite-vfx-thumbs.ts` | VRM gắn dev và preview, vendor có đường phục vụ local. Kiểm bản quyền | Giữ W3 local và tách khỏi API mới | Worker chỉ công bố capability hợp lệ |
| `apps/studio/api.ts`, `state.ts`, `tests/contracts/studio-api.json` | Đo hàm thật, phiên bản và trường restore bỏ qua | Giữ hợp đồng browser. Tạo schema API độc lập, contract test giữa CLI, API và MCP | P3 phiên preview biệt lập |
| `apps/studio/timeline.ts`, `ticks.ts`, `vfx/source.ts`, `pipelines/audio/render-sfx.mjs` | Ánh xạ giây, frame, seed, cue và profile game | Xuất fixture, kiểm WAV offline và mapper thời gian | P4 kiểm chiêu đầy đủ |

### Hợp đồng HTTP dự kiến

Sau tiền tố `/studio-api/v1/projects/{projectId}`, dùng các nhóm sau. Endpoint hệ thống chỉ cung cấp liveness, readiness và thông tin phiên bản tối thiểu. Scope project luôn được kiểm ở backend.

| Mốc | Route chính | Kết quả |
|---|---|---|
| P1 | `GET /capabilities`, `GET /assets`, `GET /assets/{id}/versions/{rev}` | Trang kết quả có cursor, quyền, dependency, hash, trạng thái thiếu và lý do |
| P2 | `POST /assets/{id}/versions`, `POST /bundles/validate`, `POST /reviews/{id}/decisions` | Phiên bản mới có base revision, báo cáo lỗi theo file, duyệt bởi người thật |
| P2 | `POST /releases`, `GET /releases/{key}/{version}`, `GET /releases/{key}/{version}/manifest` | Nhận candidate hash và approval, trả release ID. Resolve kiểm hash mong đợi |
| P3 | `GET/POST /notes`, `POST /qa-runs`, `POST /plans`, `POST /jobs`, `GET /jobs/{id}`, `POST /jobs/{id}/cancel` | Lập kế hoạch tách khỏi submit. Ghi bất đồng bộ trả 202 và vị trí xem trạng thái |
| P3 | `POST /worker/claim`, `POST /attempts/{id}/heartbeat`, `POST /attempts/{id}/complete`, `POST /attempts/{id}/fail` | Xác thực worker, grant, generation và lease. Không được sửa review |

Dùng `Idempotency-Key` với hash payload chuẩn hóa và project cho lệnh sinh tác dụng, lưu kết quả và kiểm lại quyền khi đọc lại. `If-Match` bảo vệ bản đang sửa. Trả lỗi có `code, requestId, retryable, fieldErrors`. 401 thiếu xác thực, 403 thiếu quyền, 404 khi cần giấu sự tồn tại ngoài project, 409 conflict/busy/lease cũ, 412 sai base, 422 sai schema hoặc rig, 429 vượt hạn mức. Không tự retry lệnh có phí.

## MCP local qua stdio

Adapter stdio chỉ gọi backend trên máy, không tự chuyển sang endpoint từ xa. Mỗi phiên chọn project rõ ràng. Không cần mở UI để truy vấn metadata. Chỉ cho phép tool có schema và trả tham chiếu nội bộ, không thực thi shell, JavaScript hoặc đường dẫn tùy ý do prompt cung cấp.

| Mốc | Tool | Phạm vi |
|---|---|---|
| P1 | `studio_capabilities, asset_search, asset_inspect` | Đọc phiên bản, runner, file thiếu và quyền |
| P2 | `bundle_validate, review_get, bundle_resolve` | Kiểm dữ liệu, xem bằng chứng và tìm đúng bản đã duyệt. Duyệt và phát hành do người dùng thực hiện ở UI local |
| P3 | `request_plan, job_status` | Lập kế hoạch và xem tiến độ. Mở `job_submit, job_cancel` sau khi được duyệt quyền ghi riêng |

Không cấp tool tự duyệt, tự xuất bản hoặc sửa mã game. Lệnh cần GPU thuê, upload, tạo nội dung bên ngoài hay tiêu credit vẫn phải xin phép từng lần.

## Job trên máy Windows

1. Backend tạo job cho đúng một bước, gắn project, input hash, contract hash và requestKey. Yêu cầu lặp trả cùng ID. Khác payload trả conflict.
2. Claim bằng [BEGIN IMMEDIATE](https://www.sqlite.org/lang_transaction.html), chọn job đủ điều kiện, cập nhật có điều kiện theo trạng thái queued, ghi attempt mới và commit trước khi chạy. Nếu không lấy được khóa thì chờ có giới hạn. Không dùng cú pháp khóa hàng của PostgreSQL.
3. Worker nhận file đúng phiên bản, giữ khóa tài nguyên thật trên máy, gửi heartbeat và ghi thư mục tạm theo attempt. Backend chỉ chấp nhận kết quả của attempt hiện hành, còn hạn và đúng hash. Mỗi job thành công tạo ứng viên chờ duyệt.
4. Khi khởi động lại, đối soát process và output trước khi cấp lại việc. Chỉ chạy lại thao tác thuần tính toán an toàn. Việc có tác dụng bên ngoài chưa rõ kết quả chuyển sang đối soát thủ công. Hủy khi đang chạy cần xác nhận từ runner. Không tự chạy bước tiếp.

**Chuyển tiếp runner VFX.** `/__studio/vfx/job` chỉ giữ một job trong tiến trình và trả 409 khi bận. Dùng phiên riêng hoặc bổ sung ID trước khi nối với queue. Không lấy GET toàn cục làm bằng chứng hoàn thành. Từ `a1144b7`, `tools/test/queued.sh` mặc định sáu slot, tối đa tám, chỉ mở trên ba slot khi đủ RAM trống (mặc định 4.000 MB). Cổng có `LOCK_EXCLUSIVE`, trong khi capture/measure cũ chỉ lấy `work/.perf-lock`. Một slot chưa đảm bảo GPU rảnh. Đề xuất cùng một cơ chế giữ độc quyền mọi slot cho phép đo, tránh giữ khóa ngoài rồi chờ chính khóa đó bên trong. Trong giai đoạn chưa thống nhất, lên lịch đo trên máy dành riêng hoặc trả BUSY. Giữ nguyên cổng test Studio.

## Phân công sản xuất local

| Loại | Chạy ở đâu và giới hạn | Đầu ra và bước duyệt |
|---|---|---|
| Character | Windows có quyền dùng kit và Blender. CPU local kiểm GLB đã cho phép | Giữ 00–12 của `aaa-character-3d`, từng cổng và tiểu bước. Master chỉnh được, rest pose, vật liệu, LOD và preview. Rig nhận đúng bản bàn giao |
| Mocap | Take có consent, camera, landmark và nguồn riêng ở máy được phép. Kiểm MediaPipe, Python, Blender trước | Take → estimate → clean → retarget → review từng bước. Chỉ clip đã qua animation được sang game. Thiếu take dùng fixture thủ công, đánh dấu mocap còn mở |
| Animation | Rig, skin, diễn và clip tại Windows. CPU local được phép kiểm skeleton, tên track, chân trụ, đường kiếm | Giữ workflow 22 bước `aaa-combat-animation` theo từng clip. Kiểm bind pose, hierarchy, root, socket, hit và cancel |
| VFX | Preview local, CPU kiểm schema. Đo trên GPU có cấu hình cố định, không tranh máy | Giữ 00–21 của `aaa-combat-vfx` theo từng hiệu ứng. So take sạch và có hiệu ứng, seed, tua, ngắt, cold/warm. Tách duyệt tích hợp |
| SFX và giọng | CPU render offline nếu quyền cho phép. Giọng, sample hạn chế và nghe duyệt tại máy | Giữ WAV master, quyền, ghi công, peak/RMS, clipping, cue và quyết định nghe riêng |
| Đóng gói | Worker local cô lập kiểm file. Publisher thuộc backend thực hiện promote | Báo cáo QA, tập ứng viên bất biến, kiểm duyệt phát hành độc lập |

## Quyền local, sao lưu và phục hồi

- **Quyền.** Khởi đầu một người dùng Windows, nhiều project. Backend chỉ nghe loopback, xác thực phiên, kiểm Host và Origin của trình duyệt, chống CSRF cho lệnh ghi. Kiểm project ở API, khóa ghép DB, cache và gốc thư mục. Không đưa khóa truy cập vào link hoặc log. Tách profile nếu cần tách tài khoản hệ điều hành. Cách ly logic không ngăn người có quyền đọc trực tiếp file DB.
- **Kiểm chéo.** Tạo project thử có cùng tên asset với `tutien3d`. Thử đọc chéo ID, thumbnail, job, blob và lock bằng API và MCP, kể cả sau khi đổi project trong cùng phiên. Phải bị chặn trước khi đọc file.
- **Backup.** Đề xuất sao lưu trước migration, trước dọn và sau mốc duyệt quan trọng. Dùng [SQLite Backup API](https://www.sqlite.org/backup.html) tạo snapshot nhất quán. Không chỉ chép file chính khi WAL đang hoạt động. Tạm chặn thu gom file, lấy danh sách blob và release theo snapshot, sao lưu đủ file và hash sang ổ khác được phép. Nếu chưa có ổ độc lập, ghi rõ rủi ro mất máy.
- **Restore.** Dừng writer, khôi phục vào thư mục thử, chạy [integrity_check và foreign_key_check](https://www.sqlite.org/pragma.html#pragma_integrity_check), so phiên bản schema, số revision, quyền, hash release và trạng thái job. Thử nạp game khi Studio tắt. Chỉ đổi gốc dữ liệu sau khi đạt, giữ bản trước để quay lại.
- **Theo dõi.** Log cục bộ giới hạn dung lượng, lọc thông tin riêng. Theo dõi dung lượng trống, tuổi backup, WAL, thời gian chờ khóa, job treo và file thiếu. Hết đĩa thì chặn ghi mới, giữ bản đã chốt.

<a id="sdk"></a>

## Runtime SDK dùng chung và game đầu tiên

### Những gì đã có ở Tu Tiên

Cây game thay đổi trong lúc khảo sát. Lần đọc bổ sung thấy `package.json` 0.2.0, Node 24, Three.js **0.187.0**. Studio dùng **0.180.0**, three-vrm và three-vrm-animation ^3.6.1. `contracts/tt-motion-v1.json` đã có, SHA-256 tại lúc đọc là `7e2d567017103c0e47dba09b05058f10a65e8d52bc7a02ae344e84c9f314bfc1`. Kiểm lại fingerprint lúc P0. Các thành phần sau có trong mã, chưa xác nhận chạy thành công trong lượt này.

| Thành phần game | Tái sử dụng | Khoảng trống |
|---|---|---|
| `tutien3d/tools/assets/studio.ts`, `studio:contract` và `studio:check` | Xuất và so `tt-motion/1` từ `tutien3d/src/render/animation/contract.ts` theo role | Thêm validator phía Studio, fixture lỗi, bundle, provenance, hash và lock. Importer thử nằm trong tutien3d/tools/assets/local.ts |
| `tutien3d/src/game/animation.ts`, `tutien3d/src/game/rules.ts`, `tutien3d/src/game/match.ts`, `combat/state.ts`, `combat/system.ts` | 60 Hz, motion slot, marker, blend, event ID, cast, hit-stop, cột theo tuổi dấu | Đóng băng profile và replay từ đúng revision. Tiêu thụ event ngay sau mỗi step trước khi mảng bị xóa |
| `tutien3d/src/render/actors/studio.ts`, `tutien3d/src/app/catalog.ts` | `loadStudioActor` kiểm metadata, socket, tên node, clip, TRS và root, lấy mẫu theo tick. `withStudioActor` thay đúng role | Nối resolver đã kiểm gói trước khi tạo trận, kiểm dispose, decoder, vật liệu và tài nguyên phụ |
| `tutien3d/tests/unit/architecture.test.ts`, `tutien3d/scripts/offline.mjs` | Test giới hạn import, Three.js chỉ ở render. Build offline đóng thành HTML | Thỏa thuận phạm vi dependency SDK và cách nhúng file được phép trước khi thêm package. Kiểm cả khi ngắt mạng |

### Cấu trúc SDK đề xuất

| Ranh giới logic | Nhiệm vụ | Cách tích hợp |
|---|---|---|
| `studio-contracts` | Schema bundle, file, quyền, DTO rig/clip/cue/effect và dải tương thích | Game sở hữu profile và luật. `tt-motion/1` là profile đầu. Game khác thêm adapter riêng, không fork backend |
| `studio-runtime-core` | Hàm thuần kiểm version, lấy mẫu thời gian, marker, seed, vòng đời và loại sự kiện trùng | Không DOM, network, DB, renderer hay luật sát thương. Trả lỗi rõ khi major không hỗ trợ |
| `studio-runtime-three` | Binding clip và socket, effect registry đã review, warm-up, pool, dispose | Three.js do host cung cấp qua peer dependency. Kiểm riêng r180 và r187, không đóng kèm bản Three thứ hai |
| `game-importer` | Công cụ Node ngoài runtime, resolve, validate, cache, pin và rollback | Chỉ phía game có quyền thay `assets.lock.json`. Không đưa token hoặc code Node vào bundle trình duyệt |

P2 chia sẻ schema, fixture và kết quả test trước. Giữ adapter hiện có trong game. Khi rút mã dùng chung, đề xuất package versioned với allowlist import chính xác chỉ trong `render` cho adapter Three, trình kiểm Node trong `tools`. Cần game owner duyệt cập nhật test kiến trúc tương ứng. Nếu chưa duyệt, giữ adapter nội bộ và kiểm cùng vector đầu vào/đầu ra. Không thêm import chéo repo hay ngoại lệ rộng vào `tutien3d/src/game`. Bài thử local kiểm dependency graph, kích thước, tương thích N và N−1 theo ma trận đã công bố. Nâng SDK độc lập với nâng Three.js.

**Luồng runtime.** Game điều khiển camera, tick, HP, chuyển động, hitbox, hủy, RNG mô phỏng và pause. SDK nhận byte đã kiểm, khởi tạo trước trận, bind role, đọc sample và event để trình diễn, giải phóng khi đổi phòng. Giữ `render/actors` cho model, `render/fx` cho hiệu ứng, `platform/audio.ts` cho âm, `app` nối vòng đời. Dùng khóa gồm phiên trận, tick và ID sự kiện để chống phát trùng cả khi reset. Không sinh hit từ clip hoặc render, không gọi Studio trong frame.

### Bốn chênh lệch cần giải quyết tại P0

1. **Trục.** File giao dùng mét, +Y và −Z, game góc 0 nhìn +Z. Adapter game đã xoay Y một góc π. Giữ đúng một lần chuyển, kiểm pose, hướng tiến và hướng mũi kiếm. Chốt tỷ lệ scene unit với mét qua fixture. `tt-motion/1` dùng in-place, game giải quyết dịch chuyển và tường. Root trace dùng cho QA, không cộng dịch chuyển lần nữa.
2. **Một clip và một role hoàn chỉnh.** Tài liệu P2 mô tả một clip. `validateMotion` đòi đủ và đúng các slot, 9 cho player, 6 cho enemy. P2 thử một clip ở mức parser, rồi tận dụng fixture player 9 slot trong `tutien3d/tests/unit/studio.test.ts` cho bài loader. Fixture này kiểm node và track, cần thêm hình học nhìn thấy được để thử sân. Giữ đối thủ procedural. P4 bổ sung đủ 6 slot nếu thay đối thủ để thử sweep. Không hạ validator hoặc dùng fixture thay nghiệm thu nghệ thuật.
3. **Mốc chiêu.** Tài liệu đề xuất chiêu quét có dấu, game hiện có guardian sweep. Khóa hai hợp đồng riêng trong bảng dưới. Dùng luật hiện tại làm chuẩn tích hợp. Profile thử nghiệm chỉ đi vào gameplay nếu game owner duyệt revision mới.
4. **Bản offline.** Bộ đóng gói HTML hiện nhúng JS và CSS. P2 dùng fixture đủ nhỏ, đóng byte đã xác minh vào build offline bằng bước có allowlist và ngân sách riêng, không phụ thuộc fetch khi mở file. Gói thật quá lớn cần duyệt lại định dạng phát hành. Không để staging, secret, preview hoặc URL hết hạn vào đầu ra.

| Quy tắc | Game hiện tại theo `tutien3d/src/game/rules.ts` và `combat/system.ts` | Fixture `sweep_mark@1` của tài liệu |
|---|---|---|
| Lấy đà và đặt dấu | `windTicks=40`, dấu sinh khi vào sweep, marker commit ở tuổi sweep 0 | Hủy tick 17 không có dấu, commit tick 18, chụp vị trí và hướng thế giới |
| Quét | Cửa sổ tuổi sweep [0,12), recoveryStart 38 | [18,30), thu kiếm [30,60), kiểm hit/miss/cancel/block |
| Cột | Cả hai dùng 9 cột. Từ lúc đặt dấu cộng 90 + 4i, mỗi cột hoạt động 6 tick. `columnAt` quyết định vị trí | Khi không hit-stop, cột đầu 108, giữa 124, cuối 140, cửa sổ cuối hết ở 146. Thử biên 121/122 |
| Kết thúc | Lifetime dấu 130 tick từ lúc sinh, xóa marks khi kết thúc trận. `mark.hit` dùng cho một mục tiêu | Phân biệt hết sát thương và hết hiển thị. Thử dấu cố định khi địch rời đi, chính sách giữ sau chết cần duyệt. Nhiều mục tiêu cần khóa theo cast và target |

**Tệp giao.** Đề xuất `tt-bundle/1` cho gói đầu, bọc `tt-motion/1`, không đổi schema game hiện hữu. Manifest có projectId, bundleId, version, studioCommit, sourceFingerprint, exporterVersion, gameProfileHash, moveContractHash, rigHash, SDK range, approvals dạng ID mờ, dependency và danh sách file. Mỗi file có ID, role, path tương đối chuẩn hóa, số byte, SHA-256, cờ bắt buộc, quyền và phụ thuộc. Manifest hash nằm ngoài manifest ở release và lock tin cậy. Không tin hash do riêng file tải về tự khai.

- `<bundle>/body.glb`, `<bundle>/rig.json`, `<bundle>/sockets.json`, LOD. Rig hash gồm cây cha con, bind pose, trục, đơn vị. Đảm bảo loader thấy duy nhất `Socket_Hand_R`, `Socket_Weapon_Base`, `Socket_Weapon_Tip`, `Socket_Ground_Center` trong cây nạp, lưu rõ chủ socket thân hay kiếm. Kiểm lại sau nén.
- `<bundle>/motions.glb` hoặc clip nhúng, `<bundle>/clips.json` đúng metadata role, trace tùy chọn. Quy đổi frame qua FPS nguồn rồi `floor(seconds × 60 + 0.5)` cho thời gian không âm. Giữ giá trị gốc và sai số. Từ chối cửa sổ [đầu, cuối) rỗng, marker sai tick, track không bind hoặc dịch root trái profile.
- `<bundle>/effects.json` chỉ tham chiếu effect ID đã đăng ký, seed, tham số, texture, socket, vòng đời và hệ tọa độ. `vesper-skill-preset` là dữ liệu biên tập. Không thực thi mã hay shader từ gói. Thiếu implementation trả `UNSUPPORTED_EFFECT`. Trail theo kiếm, dấu theo thế giới, impact theo hit thật.
- `<bundle>/cues.json` và âm tối ưu có quyền, event, offset, gain, biến thể, nhóm, giới hạn chồng âm và ngắt. Tua chỉ xem marker, không phát bù. Báo cáo QA và nguồn riêng nằm ngoài gói runtime.

**Giao và quay lui.** Importer lấy đúng project, version và manifest hash từ nguồn tin cậy vào cache theo project và checksum, từ chối file thiếu, sai byte, URI ngoại lai, executable, sai quyền hoặc profile. Chạy sân thử trước khi đổi lock nguyên tử cùng ổ đĩa. Giữ lock và cache trước đó. Hết đĩa hay mất nguồn trả lỗi, gồm `MISSING_ARTIFACT` nếu thiếu gói. Không tự tạo lại qua dịch vụ. Bài thử local lấy đúng gói từ bản sao riêng với cache trống khi Studio tắt. Thử cả web và offline. Quay lại lock cũ còn quyền rồi so replay và hash.

**Nghiệm thu P4.** Cùng replay ở 30/60/120 FPS phải cho cùng HP, hit và tick. Hit-stop giữ action, tuổi dấu theo thế giới, pause dừng cả hai. So hủy trước/sau đặt dấu, block, miss, reset, tua, đổi phòng và phát lại cùng tick. Đo camera 10–12% và 18–19% chiều cao khung, đề xuất chân trượt ≤ 3 cm, sai mũi kiếm ≤ 5 cm, không lặp cue. Thử p95 khung ≤ 16,7 ms ở 1080p và tải đầu game ≤ 20 MB trên PC mục tiêu. So tắt, bật lõi và bật đủ VFX. Đo Studio riêng theo Studio. Gửi ngược `bundleHash, replayId, tick, actorId, cameraProfile, outcome, expected, actual` kèm ảnh khi có quyền.

<a id="migration"></a>

### Cắt chuyển dữ liệu theo project

1. **Lập đường cơ sở.** Ghim source fingerprint, file ngoài Git, toolchain và quyền cho từng nhóm. Tách nội dung Studio cũ vào project nguồn riêng, không mặc định đưa Xiao, HIYUKI hoặc Tuyết Ly vào `tutien3d`. Xuất báo cáo file thiếu, trùng, liên kết đứt và phân loại quyền. Dừng nhập nhóm chưa có chủ.
2. **Chạy thử không ghi nguồn.** Dùng hai project thử và dữ liệu giả. Nhập catalog, file đã kiểm, dependency, QA, quyết định có bằng chứng và ghi chú theo thứ tự. Lưu import_map và checkpoint. Đọc JSON notes và đối chiếu shots, MD chỉ là bản trình bày. Ghi chú mồ côi sau R0 giữ ở nhóm riêng. Preset local chỉ chuyển khi chủ chọn. Bố cục, theme, mute và đường dẫn máy ở lại máy.
3. **Đối chiếu.** Chạy lại không tạo bản trùng, so số lượng, byte, SHA-256, đường dẫn, quyền, đồ thị và replay. Bất đồng giữa localStorage và file đưa ra diff, không chọn bản mới nhất theo mtime. Thiếu bằng chứng thì chờ duyệt lại. Xác minh dashboard có thể đọc qua backend khi Vite tắt.
4. **Chạy song song đọc.** Nguồn cũ vẫn là nơi ghi chính, so reader mới trên nhóm đã duyệt. Dùng cờ chuyển nguồn theo project và chức năng. Không ghi đôi mù, không tự fallback sang ghi file khi API lỗi.
5. **Chuyển có kiểm soát.** Chọn cửa sổ riêng sau vòng Studio liên quan, sao lưu, tạm dừng ghi đúng nhóm, nhập delta cuối, kiểm lại rồi đổi writer. Nguồn cũ chuyển chỉ đọc. Thử hai phiên sửa cùng revision và một lần thu hồi quyền trong lúc xuất.
6. **Quay lui.** Khi lệch checksum, quyền, mất ghi hoặc regression, khóa writer mới. Nếu chưa có ghi mới thì đổi lại reader/writer cũ. Nếu đã có, xuất delta theo audit, ánh xạ ngược và đối soát trước khi mở lại. Nếu không thể biểu diễn ở định dạng cũ, giữ chỉ đọc và sửa forward. Dọn nguồn cũ sau hết cửa sổ rollback và duyệt riêng.

### Kiểm thử không gián đoạn

Giữ bộ kiểm Studio tại revision của lô. Kiểm `tools/test/docs.mjs`, `tools/test/deadcode.mjs`, test contract browser, asset, vendor, load budget và sweep theo chế độ hiện hành. Chạy cổng trong thư mục `work` riêng, giữ cơ chế xếp hàng của chủ lô, không build đè `dist`. Khi được phép thử UI, headless có `--mute-audio`, đóng mọi tab và server do lượt thử tạo. Bổ sung cổng độc lập cho backend không Vite, migration, storage adapter, auth, worker và game. So sánh với baseline cùng revision, phân biệt lỗi có sẵn và lỗi do thay đổi mới.

### Kết quả chạy local ngày 20/12/2026

| Mốc | Kết quả và giới hạn |
|---|---|
| P0 | Kiểm kê tại `work/cleanup/studio-local-p0-0edc6b9`. Đưa 111 file A và 195 file đóng gói B ra ngoài repo, giữ 23 file bằng chứng B. Kiểm SHA-256 của hai ZIP và file cách ly. Lệnh xóa vĩnh viễn bị cơ chế phê duyệt tự động chặn. Chưa thu hồi dung lượng đĩa. |
| P1 | [Store](../../apps/api/db.ts), [catalog](../../apps/api/catalog.ts), [API](../../apps/api/server.ts) và [MCP](../../apps/mcp/index.ts) độc lập với Vite. SQLite có bốn migration, WAL, FK ghép, một writer và backup DB khi nâng schema. Đã thử hai project trùng mã, nhập lặp, tranh chấp base, khóa writer và 64 yêu cầu đọc song song. |
| P2 | [Kiểm duyệt và xuất](../../apps/api/release.ts) theo hash tập revision, quyết định nối tiếp, manifest và pin ngoài gói. Review gắn bundle, kể cả bundle một asset. Hai gói thử guardian có bốn quyết định kỹ thuật. Importer game kiểm hash, quyền, profile, socket, nạp thử, cache và lock nguyên tử. Gói lỗi không thay lock. |
| P3 | [Queue](../../apps/api/jobs.ts) và [worker](../../apps/worker/index.ts) chỉ chạy kiểm file local. Một worker thật qua HTTP và hai claim đồng thời. Kiểm thu hồi lease, hủy, gửi lại kết quả, job dở sau phục hồi, notes theo frame và QA dạng dữ liệu. Giao diện riêng cho chủ máy. MCP có tám tool chỉ đọc. |
| P4 | Dùng chính Ảnh Vệ procedural, sáu clip, bốn socket, tham số màu hiệu ứng và tần số cue quét. Kiểm Three r180/r187. Game dùng adapter nội bộ và event cursor, giữ nguyên mô phỏng. Cả 30/60/120 FPS cho hit ở tick 49 và 147, HP còn 60. Ca trượt còn 100. Chín cột ở 131–163 cách nhau bốn tick. Đã chạy Chrome 1080p tắt âm trên HTTP, file offline và bản rollback, HTML khoảng 1,16 MB. |
| P5 | [Backup](../../apps/api/backup.ts) và [bài tích hợp](../../apps/api/verify.ts) khôi phục vào thư mục mới, kiểm toàn vẹn DB, FK, số bản, hash file, game cache trống, Studio tắt, rollback trùng hash HTML. Có kiểm lỗi giữa lúc ghi, mô phỏng ENOSPC, checksum sai, thiếu socket, quyền private, thay đổi dependency và schema cũ. |

**Giới hạn bàn giao.** Đây là bản local thử kỹ thuật. Bài round-trip đo chênh lệch vị trí so với mẫu procedural, chưa nghiệm thu trượt chân của clip sản xuất. Không nghe duyệt âm, không tự duyệt dữ liệu thật, không mở dịch vụ trả phí. Chưa chuyển writer Studio, chưa nhập tài sản nhân vật hiện hành, chưa phát hành SDK thành package chung. Các bước sản xuất và chuyển dữ liệu cho dữ liệu thật vẫn cần thực hiện theo từng lô. Giữ cloud tạm hoãn.

