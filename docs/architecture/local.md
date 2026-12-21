# Kiến trúc local của AAA Studio

Studio lưu dữ liệu dự án vào SQLite và một kho file trên máy. Không cần Docker, máy chủ DB, tài khoản cloud hay Internet. Chạy, sao lưu và khôi phục: [AAA Studio local](../operations/local.md). Quyền sở hữu dữ liệu: [dữ liệu](../operations/data.md). Toàn cảnh Studio: [kiến trúc](overview.md). Cloud: [tạm hoãn](../planning/cloud.md).

## Tiến trình và người ghi

```mermaid
flowchart LR
  UI[Studio trong trình duyệt] -->|/__studio/projects/.../editor| Vite[Plugin Vite]
  Vite --> Editor[editor.ts]
  Console[Trang quản trị] -->|loopback, khóa owner| API[server.ts]
  MCP[MCP stdio] -->|loopback, khóa read| API
  W[Worker] -->|loopback, khóa worker| API
  Editor -->|khi backend giữ quyền ghi| API
  Editor --> Store
  API --> Store[(Store: SQLite và kho file)]
  Store --> R[Thư mục phát hành]
  R --> I[Importer của game]
```

| Thành phần | File | Vai trò |
|---|---|---|
| Store | `apps/api/db.ts` | Mở `studio.sqlite`, chạy migration, đọc ghi kho file. Mọi thao tác ghi đi qua đây |
| Backend HTTP | `apps/api/server.ts` | Nghe `127.0.0.1`, cổng `AAA_PORT` (mặc định 47831). Phục vụ API và trang quản trị |
| Editor | `apps/api/editor.ts` | Tài liệu làm việc của `studio-demo`. Plugin `tools/vite-project.ts` gọi nó ở dev và preview |
| Client Node | `apps/api/client.ts` | HTTP client có khóa phiên, dùng cho MCP, worker và editor |
| MCP | `apps/mcp/index.ts` | Tám tool chỉ đọc qua stdio |
| Worker | `apps/worker/index.ts` | Nhận job kiểm file, gửi báo cáo |
| Sao lưu | `apps/api/backup.ts` | Snapshot, kiểm tra, khôi phục. Chạy được khi server dừng |

**Một người ghi cho mỗi thư mục dữ liệu.** Store giữ một transaction độc quyền trên `writer.lock`. Tiến trình thứ hai mở cùng thư mục nhận `WRITER_BUSY`. Khi chưa chạy backend, plugin Vite tự mở Store cho từng yêu cầu của editor. Khi backend đang chạy, editor chuyển yêu cầu sang backend bằng khóa owner. MCP và worker không bao giờ mở SQLite: chúng chỉ gọi HTTP.

## Store

- **Gốc dữ liệu.** `AAA_HOME`, mặc định `%LOCALAPPDATA%\AAAStudio\local`. Store từ chối gốc nằm trong repo hoặc trên đường dẫn mạng UNC.
- **Kết nối.** `foreign_keys=ON`, `journal_mode=WAL`, `synchronous=FULL`, `busy_timeout=2500`. Store kiểm lại FK và WAL sau khi bật. Mỗi giao dịch ghi mở bằng `BEGIN IMMEDIATE`. Hết thời gian chờ khóa trả `BUSY` (409, có `retryable`).
- **Migration.** Bốn file `001-catalog.sql`, `002-release.sql`, `003-jobs.sql`, `004-requests.sql`, mỗi file một giao dịch. `schema_migrations` lưu checksum sau khi chuẩn hóa xuống dòng. Store từ chối migration đã sửa (`MIGRATION_CHANGED`), schema mới hơn mã (`NEWER_SCHEMA`) hoặc thiếu bậc (`MIGRATION_GAP`). Trước khi nâng một kho cũ, Store chép DB ra `before-v<N>-<uuid>.sqlite` bằng `VACUUM INTO`.
- **File.** Mọi đường dẫn đi qua `guardPath`: từ chối symlink, junction và đường dẫn sai hoa thường. File mới tạo bằng cờ `wx`, quyền 0600, `fsync`. Ghi đè dùng file tạm rồi đổi tên. Đọc object luôn kiểm SHA-256 (`CHECKSUM_FAILED`, `MISSING_ARTIFACT`).

### Bảng

24 bảng nghiệp vụ, tất cả `STRICT`, cộng `schema_migrations`. Mọi bảng thuộc dự án dùng khóa ghép bắt đầu bằng `project`, nên hai dự án có cùng mã asset không đọc chéo được.

```mermaid
erDiagram
  PROJECTS ||--o{ PROJECT_PROFILES : defines
  PROJECT_PROFILES ||--o{ MOVE_CONTRACTS : pins
  PROJECTS ||--o{ ASSETS : owns
  ASSETS ||--o{ ASSET_VERSIONS : revisions
  ASSET_VERSIONS ||--|| RIGHTS : scope
  ASSET_VERSIONS ||--o{ VERSION_FILES : contains
  BLOBS ||--o{ VERSION_FILES : stores
  ASSET_VERSIONS ||--o{ DEPENDENCIES : uses
  BUNDLES ||--|{ BUNDLE_ITEMS : freezes
  ASSET_VERSIONS ||--o{ BUNDLE_ITEMS : selects
  BUNDLES ||--o{ REVIEWS : steps
  REVIEWS ||--o{ APPROVALS : records
  BUNDLES ||--o{ QA_RUNS : checks
  BUNDLES ||--o{ RELEASES : publishes
  RELEASES ||--o{ RELEASE_PINS : retains
  PROJECTS ||--o{ JOBS : requests
  JOBS ||--o{ JOB_ATTEMPTS : tries
  JOB_ATTEMPTS ||--o| JOB_OUTPUTS : reports
  ASSET_VERSIONS ||--o{ NOTES : annotates
```

| Migration | Bảng | Ràng buộc chính |
|---|---|---|
| `001-catalog.sql` | `projects`, `project_profiles`, `move_contracts`, `assets`, `asset_versions`, `rights`, `blobs`, `version_files`, `dependencies`, `import_map`, `audit_events` | Revision duy nhất theo dự án, asset và hash. Quyền là `private`, `local-test` hoặc `redistributable`, kèm bằng chứng. Phụ thuộc trỏ tới revision cụ thể |
| `002-release.sql` | `bundles`, `bundle_items`, `reviews`, `approvals`, `qa_runs`, `releases`, `release_pins` | Quyết định duyệt là `approved` hoặc `changes_requested`, chỉ thêm, không sửa. Release ở trạng thái `publishing`, `published` hoặc `revoked` |
| `003-jobs.sql` | `jobs`, `job_attempts`, `job_inputs`, `job_outputs`, `notes` | Job duy nhất theo dự án và request key. Attempt lưu worker, hash token, hạn lease. Ghi chú gắn revision và frame |
| `004-requests.sql` | `requests` | Kết quả của lệnh ghi theo `Idempotency-Key` |

## Kho file

```text
<AAA_HOME>/
  studio.sqlite  writer.lock  last-backup.json  before-v<N>-<uuid>.sqlite
  sessions/<project>/owner.key  read.key  worker.key
  projects/<project>/objects/<sha256>
  projects/<project>/staging/<uuid>/                 bản phát hành đang dựng
  projects/<project>/staging/<job>/<attempt>/report.json
  projects/<project>/releases/<name>/<version>/      manifest.json và file của gói
  projects/<project>/published.json                  danh mục bản đã phát hành
  projects/<project>/backups/<uuid>.json             bản sao trước khi đặt lại tài liệu làm việc
  projects/<project>/annotations/                    ghi chú và ảnh của Studio
```

Object lưu theo SHA-256, một lần cho mỗi dự án. Bài tích hợp tạo kho riêng trong `pilot/run-*` cạnh AAA_HOME.

## Catalog và revision

`loadRevision()` trong `apps/api/catalog.ts` nhận danh sách file (base64), metadata, quyền, bằng chứng, phụ thuộc và revision gốc.

1. Tính SHA-256 từng file, kiểm JSON hợp lệ, từ chối file rỗng và tên trùng.
2. Duyệt cây phụ thuộc, từ chối vòng (`DEPENDENCY_CYCLE`).
3. Hash revision gồm hợp đồng, metadata, quyền, bằng chứng, phụ thuộc và danh sách file. Nếu hash đã có, trả revision cũ và ghi `import_map`. Nhập lại cùng dữ liệu không tạo bản trùng.
4. Nếu chưa có, revision gốc phải bằng head (`STALE_BASE`, 412). Ghi object trước, rồi trong một giao dịch nâng head có điều kiện. Hai phiên cùng sửa revision 7 thì chỉ một phiên lên được 8.

Qua HTTP, lệnh tạo revision cần thêm header `If-Match` bằng revision gốc. Asset `studio-editor` và `local-*` của `studio-demo` chỉ editor được ghi.

## Tài liệu làm việc của Studio

`editor()` trong `apps/api/editor.ts` lưu trạng thái của `studio-demo` thành revision `private` của asset `studio-editor`, file workspace.json: ghi chú, nhãn, mức cue, preset, góc nhìn và danh sách model.

- **Lưu** nêu revision gốc và một request id. Lặp lại cùng request id trả đúng revision đã ghi. Model GLB tải lên thành asset `local-<uuid>`, tối đa 22 MB, không được có URI ngoài.
- **Đặt lại** ghi bản sao tài liệu hiện tại vào `backups/`, kiểm hash, ghi sự kiện `editor-reset` vào `audit_events`, rồi lưu tài liệu trống.
- **Khôi phục** chỉ nhận revision đã có bản sao từ một lần đặt lại.
- Mọi lệnh ghi từ chối khi đĩa còn dưới 128 MB (`DISK_FULL`, 507).

## Kiểm duyệt và phát hành

Trong `apps/api/release.ts`:

1. `candidate()` lấy đúng tập revision và phụ thuộc của một asset, tính hash gói và hash preview. Với `tutien3d`, gói phải có đúng body.glb, clips.json, effects.json, cues.json, khớp hợp đồng chuyển động, đủ socket và cây node hợp lệ.
2. `prepare()` ghi gói, hai bước duyệt `content` và `publish` gắn hash preview, cùng một lần chạy QA.
3. `decide()` thêm quyết định. Preview lệch trả `STALE_PREVIEW`. Bước `publish` cần bước `content` đã duyệt.
4. `publish()` ghi release `publishing`, dựng thư mục trong `staging/`, ghi manifest.json, đổi tên sang thư mục phát hành, kiểm lại toàn bộ file rồi chốt `published` và cập nhật published.json.
5. `revoke()` chuyển release sang `revoked`. Khi khởi động, `reconcile()` xử lý release còn dở ở `publishing`.

Game chỉ đọc thư mục phát hành đã chốt, không mở DB của Studio.

## Job và worker

Trong `apps/api/jobs.ts`. Hiện chỉ có runner `verify`: kiểm hash và số byte của các file trong một revision.

1. `plan()` trả kế hoạch: revision, danh sách file, chi phí 0. Không ghi gì.
2. `submit()` tạo job `queued` theo request key. Cùng key khác nội dung trả `KEY_CONFLICT`.
3. `claim()` chọn job `queued` cũ nhất trong giao dịch `BEGIN IMMEDIATE`, chuyển sang `running` có điều kiện, tạo attempt với token (chỉ lưu hash) và lease 30 s.
4. Worker lấy file qua `input`, gửi `heartbeat` để gia hạn lease, rồi `complete`, `fail` hoặc `cancel`. Backend chỉ nhận kết quả của attempt hiện hành, còn hạn, đúng token, và báo cáo phải khớp đúng danh sách file đã lập kế hoạch.
5. Lease hết hạn: job về `queued`, sau lần thứ ba thì `failed`. Job đang `cancelling` thành `cancelled`.

`apps/worker/index.ts` lặp claim mỗi 1,5 s, ghi báo cáo vào thư mục tạm riêng, dừng khi job bị hủy. Cờ `--once` chạy một lượt.

## API HTTP

Gốc: `/studio-api/v1/projects/<project>/`. Mỗi lần khởi động, server tạo ba khóa ngẫu nhiên cho mỗi dự án và ghi vào `sessions/<project>/`. Dự án lấy từ `AAA_PROJECTS` hoặc `AAA_PROJECT`, mặc định `studio-demo`. `tutien3d` được đăng ký với hợp đồng `integrations/tutien3d/motion.json`.

| Khóa | Được gọi |
|---|---|
| `read` | GET `capabilities`, `assets` (tìm, phân trang), `assets/<asset>/versions/<rev>`, `reviews/<bundle>`, `releases/<name>/<version>` và `.../manifest`, `jobs/<id>`. POST `bundles/validate`, `plans` |
| `owner` | Mọi quyền của `read`, thêm GET `notes`. POST `assets/<asset>/versions`, `bundles/prepare`, `reviews/<bundle>/decisions`, `releases`, `releases/<name>/<version>/revoke`, `jobs` (trả 202 và `Location`), `jobs/<id>/cancel`, `notes`, `qa-runs`. GET và POST `editor`, chỉ cho `studio-demo` |
| `worker` | Chỉ POST `worker/claim` và `attempts/<job>/<input\|heartbeat\|complete\|fail\|cancel>` |

- Server kiểm `Host` và `Origin` đúng `127.0.0.1:<cổng>`, chỉ nhận GET và POST, body JSON tối đa 32 MB, timeout 30 s, gửi CSP chặt. `/health` không cần khóa.
- Lệnh ghi của owner phải có `Idempotency-Key`. Kết quả lưu trong `requests`. Gửi lại cùng key trả kết quả cũ. Cùng key khác nội dung trả `KEY_CONFLICT`.
- Lỗi trả `{code, requestId, retryable, fieldErrors}`: 401 thiếu khóa, 403 sai quyền hoặc sai origin, 404 không có hoặc nằm ngoài dự án, 409 xung đột hoặc bận, 412 sai revision gốc, 413 body quá lớn, 415 sai kiểu, 422 dữ liệu sai, 507 hết đĩa.
- Trang quản trị (`apps/api/index.html`, `apps/api/app.js`, `apps/api/style.css`) nằm ở `/` của backend. Chủ máy dán khóa owner để xem catalog, chuẩn bị gói, duyệt, phát hành, gửi job và ghi chú.

## MCP

`apps/mcp/index.ts` dùng khóa `read` của dự án trong `AAA_PROJECT` (bắt buộc). Tám tool, đều đánh dấu chỉ đọc: `studio_capabilities`, `asset_search`, `asset_inspect`, `bundle_validate`, `review_get`, `bundle_resolve`, `request_plan`, `job_status`. Lỗi trả mã của backend hoặc `BACKEND_UNAVAILABLE`. Không có tool ghi, duyệt, phát hành, gửi job hay chạy lệnh.

## Sao lưu và kiểm tra

`apps/api/backup.ts`:

- **Snapshot** dùng SQLite Backup API, từ chối khi còn release `publishing`. Chép object, thư mục phát hành, ghi chú và bản sao của editor kèm hash, rồi ghi last-backup.json.
- **Khôi phục** chỉ vào thư mục local mới, chưa tồn tại. Kiểm hash từng file, `integrity_check`, `foreign_key_check` và so trạng thái với bản đã sao lưu.
- **Kiểm tra** báo dung lượng trống, cỡ WAL, lần sao lưu cuối, lease quá hạn, object thiếu và object mồ côi, kèm kiểm toàn vẹn.

Lệnh chạy: [AAA Studio local](../operations/local.md).

## Tích hợp Tu Tiên

`apps/api/demo.ts` chạy bài tích hợp trên kho thử trong `pilot/run-*`, dùng repo game ở `AAA_GAME` (mặc định thư mục `tutien3d` cạnh repo). Bài lấy fixture từ game, nạp hai revision của gói `guardian`, chạy job kiểm, duyệt, phát hành, sao lưu và khôi phục. `apps/api/verify.ts` sau đó cho importer của game nạp gói từ kho đã khôi phục. Game sở hữu importer, cache, lock và quay lui: [Tu Tiên](../../integrations/tutien3d/README.md).

## Giới hạn hiện tại

- Studio chỉ ghi tài liệu làm việc của `studio-demo` vào SQLite. Ghi chú có ảnh vẫn ghi file qua Vite, preset và dữ liệu khác nằm trong trình duyệt. Tài sản nhân vật hiện hành chưa nhập vào catalog.
- Worker chỉ có runner `verify`. MCP không có tool ghi.
- Một người dùng Windows, nhiều dự án. Cách ly theo dự án là cách ly logic: ai đọc được file DB vẫn đọc được mọi dự án.
