# Cloud · Tạm hoãn

**Đã có:** bản local, gồm API, MCP chỉ đọc, worker, SQLite và kho file ngoài repo. Xem [kiến trúc local](../architecture/local.md) và [hướng dẫn chạy](../operations/local.md).

**Phần dưới chỉ là phương án tương lai, không phải backlog đang làm.** Cột “Mốc” C0–C3 là ký hiệu thứ tự của phương án này. Mọi lựa chọn database, quyền truy cập từ xa, giả định hạ tầng và mục tiêu dịch vụ phải được đánh giá lại khi có yêu cầu mở lại cloud.

Nếu sau này chuyển sang PostgreSQL, thực hiện bằng một đợt migration riêng. Ghim phiên bản schema, snapshot SQLite và kho file, ánh xạ ID, thời gian và JSON, nhập thử vào môi trường tách biệt, rồi so FK, hash, quyền và khả năng phát lại game. Thử ngắt giữa chừng và quay lui trước khi đổi nơi ghi chính. Không chia sẻ file SQLite đang mở qua mạng. Không triển khai adapter cloud trước.

## Kiến trúc đích và ranh giới module

```mermaid
flowchart LR
  UI[Studio Web trên trình duyệt] -->|HTTPS| API
  L[Codex local] -->|stdio| A[Adapter local]
  A -->|profile local hoặc cloud| API
  R[Client từ xa] -->|Streamable HTTP| M[MCP]
  subgraph APP[Studio backend]
    API[HTTP API] --> CORE[Core và chính sách project]
    M --> CORE
    CORE --> PG[(PostgreSQL)]
    CORE --> STORE[Storage port]
  end
  STORE --> FS[Kho local]
  STORE --> S3[(S3 private)]
  W[Windows worker] -->|HTTPS chủ động| API
  C[CPU worker] -->|claim và complete| API
  W -. file được phép .-> S3
  C -. file theo attempt .-> S3
  UI -. URL ngắn hạn .-> S3
  CI[Game importer] -->|resolve| API
  CI -->|kiểm hash và khóa| G[Game build và offline]
  COPY[Kho bản phát hành độc lập] --> CI
```

**Một đơn vị triển khai nghiệp vụ.** Cây `apps/`, `packages/` hiện tại đã tách Studio, API, MCP và worker; trong backend, đề xuất thêm các ranh giới logic sau. `contracts` chứa schema và mã lỗi. `studio-core` có các module project/quyền, catalog/đồ thị, workflow/review, job, release, QA/audit. Mỗi module sở hữu truy vấn ghi của mình, dùng hàm ứng dụng cho giao dịch liên module. Adapter PostgreSQL, local FS/S3, OIDC, HTTP và MCP phụ thuộc vào giao diện của core. Core không import DOM, Vite, đường dẫn người dùng hay Blender. Web và worker chỉ cần DTO và client. Worker chạy tiến trình riêng, có thể nâng cấp độc lập theo phiên bản giao thức đã thương lượng.

| Chế độ | Nguồn ghi | Khả năng khi mất kết nối |
|---|---|---|
| Local hiện hành | SQLite và kho file ngoài repo, API trên loopback | Studio vẫn mở màn hình Dự án khi API tắt, giữ thay đổi chưa lưu và cho thử lại |
| Staging và production | Từng môi trường có DB, bucket, danh tính và khóa riêng. Một nơi ghi chính cho mỗi project và loại dữ liệu | Chỉ xem cache và chỉnh draft có base revision. Nối lại phải so diff trước khi ghi |
| Game | Importer quản khóa. Build dùng gói đã xác minh, runtime chỉ đọc tài nguyên đã đóng gói | Máy sạch cần bản sao release độc lập đã cấp quyền. Máy chơi không cần API, MCP hoặc dịch vụ tạo nội dung |

Render tương tác vẫn trên GPU của người mở trình duyệt. Tách service khi đo được nhu cầu cô lập lỗi, quyền hoặc tải độc lập. Chưa đưa Redis, Kafka, DB vector hay SQLite dùng chung vào lộ trình đầu.

## PostgreSQL và ERD

Dùng UUID cho ID kỹ thuật, slug duy nhất để hiển thị như `tutien3d`. Bảng dùng chung chỉ gồm danh tính, danh mục project và định danh worker. Trong bảng thuộc project, ký hiệu `P` là `project_id uuid NOT NULL`. Khóa mặc định `(P,id)`, mọi FK tới thực thể cùng project đều mang P kể cả bảng liên kết và quan hệ tự tham chiếu. FK từ membership tới principal và từ phân công tới worker trỏ vào danh mục toàn cục. Giờ `timestamptz` theo DB, kích thước `bigint` không âm, revision `int` dương, SHA-256 `bytea` 32 byte, trạng thái có ràng buộc. JSONB có schemaVersion cho dữ liệu thay đổi theo loại. Giữ quyền và trạng thái ở cột kiểu rõ ràng.

```mermaid
erDiagram
  PRINCIPALS ||--o{ MEMBERSHIPS : joins
  PROJECTS ||--o{ MEMBERSHIPS : grants
  PROJECTS ||--o{ PROJECT_PROFILES : versions
  PROJECT_PROFILES ||--o{ MOVE_CONTRACTS : defines
  PROJECTS ||--o{ ASSETS : owns
  ASSETS ||--o{ ASSET_VERSIONS : revisions
  ASSET_VERSIONS ||--o{ VERSION_FILES : contains
  BLOBS ||--o{ VERSION_FILES : stores
  ASSET_VERSIONS ||--o{ DEPENDENCIES : consumer
  ASSET_VERSIONS ||--o{ DEPENDENCIES : input
  PROJECTS ||--o{ JOBS : requests
  JOBS ||--o{ JOB_INPUTS : consumes
  ASSET_VERSIONS ||--o{ JOB_INPUTS : pins
  WORKERS ||--o{ WORKER_GRANTS : assigned
  PROJECTS ||--o{ WORKER_GRANTS : permits
  WORKER_GRANTS ||--o{ JOB_ATTEMPTS : runs
  JOBS ||--o{ JOB_ATTEMPTS : retries
  JOB_ATTEMPTS ||--o| WORKER_LEASES : holds
  JOB_ATTEMPTS ||--o{ JOB_OUTPUTS : produces
  ASSET_VERSIONS ||--o{ JOB_OUTPUTS : candidate
  ASSET_VERSIONS ||--o{ REVIEWS : inspected
  REVIEWS ||--o{ APPROVALS : decisions
  PRINCIPALS ||--o{ APPROVALS : signs
  USAGE_AUTHORIZATIONS ||--o| PROVIDER_OPERATIONS : permits
  BUNDLES ||--|{ BUNDLE_ITEMS : freezes
  ASSET_VERSIONS ||--o{ BUNDLE_ITEMS : selected
  BUNDLES ||--o{ RELEASES : publishes
  BUNDLES ||--o{ QA_RUNS : tests
  RELEASES ||--o{ RELEASE_PINS : retained
  PROJECTS ||--o{ AUDIT_EVENTS : records
  PROJECTS ||--o{ OUTBOX : dispatches
```

ERD rút gọn các cạnh project, lịch sử, ghi chú và phê duyệt bundle. Danh mục sau ghi các khóa và bất biến bổ sung. `U` là ràng buộc duy nhất.

| Mốc | Bảng và trường chính | Bất biến |
|---|---|---|
| C1 | `projects(id,slug,status,policy_rev)`, `principals(id,kind,issuer,subject,disabled_at)`, `memberships(P,principal_id,role,expires_at)` | U(issuer,subject), U(P,principal_id,role). Người dùng local cũng có ID riêng, không tự ghép tài khoản qua email |
| C1 | `project_profiles(P,id,rev,hash,tick_rate,axes,scale,runtime_range,budgets)`, `move_contracts(P,id,profile_id,move_key,rev,hash,spec)` | U(P,rev) cho profile, U(P,move_key,rev) cho chiêu. Ghim revision bất biến từ game |
| C1 | `assets(P,id,key,kind,head_rev,archived_at)`, `asset_versions(P,id,asset_id,rev,base_id,source_hash,rig_hash,schema,metadata,created_by)` | U(P,key), U(P,asset_id,rev). Ghi mới bằng so khớp head_rev. Không sửa payload cũ |
| C1 | `blobs(P,id,backend,object_key,version_id,sha256,bytes,mime,visibility,rights_id,verified_at)`, `version_files(P,version_id,blob_id,role,path,required)` | U(P,backend,object_key,version_id), U(P,version_id,path chuẩn hóa). Version vật lý khác revision nội dung. Với FS dùng ID riêng bất biến |
| C1 | `dependencies(P,consumer_id,input_id,reason)`, `rights(P,id,scope,territory,expires_at,proof_ref,revoked_at)` | U(P,consumer_id,input_id,reason). Chặn chu kỳ khi khóa ghi đồ thị từng project. Thiếu quyền thì giữ local |
| C1 | `reviews(P,id,version_id?,bundle_id?,step,preview_hash,subject_hash,qa_ref)`, `approvals(P,id,review_id,principal_id,purpose,decision,decided_at,supersedes_id)` | Chính xác một đích version hoặc bundle. Lịch sử chỉ thêm. Quyết định mới nhất hợp lệ trên cùng hash và mục đích mới dùng được |
| C1 | `bundles(P,id,key,candidate_hash,profile_id,contract_id,exporter_rev)`, `bundle_items(P,bundle_id,version_id,role)`, `releases(P,id,bundle_id,release_key,version,manifest_blob_id,manifest_hash,status,approval_id)`, `release_pins(P,release_id,consumer,lock_hash)` | U(P,release_key,version). Một bản published trỏ đúng một manifest đã kiểm, lưu pin cho bản đang dùng và rollback. Sau phát hành chỉ thay trạng thái thu hồi |
| C1 | `qa_runs(P,id,bundle_id,replay_id,profile_hash,result,evidence_blob_id)`, `audit_events(P,id,actor,action,target,hash,at,request_id)`, `outbox(P,id,aggregate_id,seq,type,payload,available_at,sent_at)` | Cùng giao dịch với nghiệp vụ. U(P,aggregate_id,seq), bên nhận ghi U(P,consumer,event_id) vào inbox. Chỉ thêm audit, lọc trường nhạy cảm |
| C1–2 | `import_map(P,source,legacy_id,source_hash,new_id)`, `notes(P,id,version_id,author,rev,frame,body,attachment_id)`, `uploads(P,id,key,bytes,hash,expires_at,state,authorization_id)` | U(P,source,legacy_id,source_hash). Ghi chú có lịch sử, ghi chú chưa ánh xạ nằm trong danh sách chờ. Preset và dossier chia sẻ là kind của asset |
| C2–3 | `usage_authorizations(P,id,actor,operation,input_hash,destination,quantity,rate,cap,currency,expires_at,used_at)`, `provider_operations(P,id,authorization_id,request_id,state,actual_cost)` | Một quyết định cho đúng một thao tác. U(P,authorization_id) trên thao tác. Truy vết quyền upload tách khỏi chi phí, không lưu credential |
| C3 | `plans(P,id,step,input_hash,contract_hash,policy_rev)`, `jobs(P,id,plan_id,request_key,payload_hash,kind,priority,state,available_at,deadline,attempt_no,max_attempts,resource_key)`, `job_inputs/outputs` | U(P,request_key). Liên kết input theo job, output theo attempt, FK đến asset_versions. Job chỉ thực thi một bước |
| C3 | `workers(id,principal_id,platform,toolchain,last_seen)`, `worker_grants(P,id,worker_id,capability,limits,revoked_at)`, `job_attempts(P,id,job_id,n,grant_id,state,error)`, `worker_leases(P,attempt_id,generation,token_hash,expires_at)` | U(P,job_id,n), tối đa một attempt đang chạy/job bằng unique index có điều kiện. Lease một hàng/attempt. Khóa tài nguyên vật lý dùng chung theo host và slot qua bộ điều phối local |

**Truy vấn và cạnh tranh.** Index `(P,kind,key)`, `(P,asset_id,rev DESC)`, cạnh ngược `(P,input_id,consumer_id)`, job chờ `(P,kind,priority DESC,available_at,id)` có điều kiện, hạn lease, outbox chưa gửi và release đang hoạt động. Đo kế hoạch truy vấn trên phân bố thật. Tổng pool ở đỉnh rollout cộng kết nối migration, backup và dự phòng phải nhỏ hơn giới hạn DB. Không giữ transaction trong lúc tải file hoặc render.

Hai người sửa cùng rev 7, một người tạo rev 8, người sau nhận conflict và diff. Đổi grip đánh dấu cần duyệt lại motion, socket, trail và bundle phụ thuộc. Đổi mix chỉ mở lại nhánh âm và gói. Tính lại hash từ tập phụ thuộc đã khóa. Đổi head không làm mất lịch sử release cũ. Thu hồi quyền phân phối chặn cấp bản mới và kích hoạt quy trình thu hồi.

## Object storage, vòng đời và phát hành

**Ba trục phiên bản.** Asset có ID và revision nghiệp vụ. Blob có SHA-256 của byte thật và version ID của kho. Bundle có version phát hành, manifest hash và phiên bản schema. Một object mới tại cùng key không được thay đổi ý nghĩa revision đã duyệt. Không dedup xuyên project hoặc miền quyền. Phân biệt nơi được lưu (`local_only`, `cloud_private`) và quyền phân phối (`releasable` theo mục đích). File trên cloud chưa chắc được đưa vào game.

| Vùng | Quy tắc ghi và đọc | Giữ và thu hồi |
|---|---|---|
| Máy riêng | Nguồn mocap, kit, file cá nhân, bản tham khảo. Chỉ để mã tham chiếu mờ trên cloud nếu cho phép | Sao lưu theo quyền tại nơi được phép. Chặn cả thumbnail, log, đường dẫn và landmark |
| Staging | `{env}/{project}/staging/{uploadId}/{attempt}/{fileId}`. URL ngắn hạn giới hạn method, key, checksum, loại và dung lượng khi dịch vụ hỗ trợ | Hủy multipart dở. Xét sau 7 ngày nếu không còn job, review hoặc lệnh giữ |
| Private | `{env}/{project}/assets/{assetId}/{rev}/{sha256}`. Preview và master riêng, chỉ cấp GET đúng version | Mã hóa, versioning, log truy cập. Giữ các bản được tham chiếu, áp hạn consent |
| Releases | `{env}/{project}/releases/{bundleId}/{version}/{fileId}`. Chỉ publisher có quyền tạo | Giữ manifest và toàn bộ dependency theo lock, bản khôi phục và quyền còn hiệu lực |
| Recovery | Bản sao tách quyền xóa và miền sự cố. Có ánh xạ version nguồn → bản sao theo hash | Khôi phục thử, giữ đủ cửa sổ PITR. Không để lifecycle tự xóa bản đang ghim |

**Giao diện storage.** Cùng bộ test cho FS ngoài repo và S3 gồm tạo phiên tải, ghi tạm, đọc đúng version, xác minh, promote nếu chưa có, cấp đọc có hạn, liệt kê bản mồ côi. FS dùng tên ngẫu nhiên trong gốc cố định và đổi tên cùng volume. Với S3-compatible phải thử versioning, conditional create, multipart, checksum, CORS, mã hóa, retention và khôi phục. [URL ký sẵn của S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html) có thể thay nội dung cùng key. Chỉ ghi staging và ghim version đã kiểm. Nếu thiếu [conditional write](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html) hoặc tương đương đã kiểm, chặn phát hành bằng adapter đó.

**Luồng xuất bản chịu được crash**

1. Kiểm quyền, hạn mức và phê duyệt upload trước khi mở phiên. Xác minh kích thước, loại thực, URI phụ thuộc, giới hạn giải nén, đường dẫn thoát gốc, junction, tên trùng khác hoa thường và SHA-256 đọc lại. Không dùng ETag multipart thay hash.
2. Đóng băng revision, dependency, hash file, profile, hợp đồng game, phiên bản exporter và runtime. Tính `candidateSetHash` trên biểu diễn chuẩn xác định thứ tự, gắn preview, QA và duyệt phát hành đúng tập này. Đổi input trả về review.
3. Trong DB tạo release `publishing` và outbox với khóa lặp an toàn. Tác vụ publish chép đúng version đã kiểm vào key bất biến, đối chiếu lại từng file, ghi manifest cuối. C1 có thể dùng tiến trình local chạy cùng quy tắc.
4. Trong giao dịch ngắn kiểm lại quyền, hạn, hash, đủ file, không bị thu hồi, rồi chuyển `published`. Chỉ cấp đọc bản hợp lệ. Mất điện sau bước chép thì đối soát theo release ID, hoàn tất cùng bản hoặc cách ly. Không có commit chung S3 và PostgreSQL.
5. Đồng bộ kho phát hành riêng dùng cho CI và xác nhận đọc lại. Cấp trạng thái sẵn sàng offline/DR sau khi bản sao qua kiểm. Khi thu hồi, chặn resolve mới, báo game owner rà lock và bản đã phát hành, không hứa xóa từ xa các bản offline.
6. Thu gom theo hai lượt. Đánh dấu từ head còn giữ, các review, job, pin CI, release, bản rollback, backup và legal hold. Báo cáo thử, chờ theo chính sách, quét lại dưới khóa trước khi xóa. Nếu mất dữ liệu pin, dừng thu gom.

## MCP local và remote

- **C1** dùng [stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports) từ máy phát triển. Hiển thị profile, đích, project và quyền trong capabilities. stdout chỉ có giao thức, log đã lọc qua stderr. Client không cần mở UI. Dùng profile local mặc định, không tự đổi sang cloud khi lỗi.
- **C2** thêm [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) tại `/mcp` trên ingress nội bộ. Kiểm Origin, TLS, token, rate, timeout và phiên bản client/SDK. Hai replica truy vấn cùng job qua ID. Không yêu cầu kết nối dài để giữ job sống. Nếu client chưa tương thích auth, giữ remote đóng và dùng stdio gọi API với quyền đã xác thực.
- **C3** bật từng thao tác ghi có scope và audit. MCP chỉ gọi cùng hàm ứng dụng với HTTP. Không chuyển tùy ý command browser, shell, JS, file path hay URL từ prompt thành lệnh. Nội dung brief và tài liệu là dữ liệu đầu vào.

| Tool đề xuất | Phạm vi và điều kiện |
|---|---|
| `studio_capabilities`, `asset_search`, `asset_inspect` | C1 chỉ đọc. Trả revision, phiên bản, runner, quyền thiếu, tình trạng file và lý do chặn |
| `review_get`, `bundle_resolve` | Đọc đúng project, phiên bản và hash. Chỉ trả ID, metadata, checksum và tham chiếu được phép |
| `request_plan`, `bundle_validate` | Có thể thử C1 ở chế độ thuần đọc. Trả bước, input, chi phí dự kiến, QA. Nếu cần chạy runner thì phải tạo yêu cầu riêng |
| `job_submit`, `job_status`, `job_cancel` | C3 submit đúng plan, step, input hash, requestKey và authorization. Hủy là yêu cầu, không xác nhận thay runner |
| `bundle_publish` | Hoãn mở quyền này. Nếu bật sau pilot chỉ thực thi quyết định publisher đã ghi cho đúng candidate hash. Không tự duyệt hay sửa game |

Resource mẫu `studio://tutien3d/jobs/{id}/report` và `studio://tutien3d/bundles/{id}/{version}/manifest`. Client thiếu Resources có thể dùng tool đọc. Tách version giao thức MCP, browser API, HTTP API, bundle schema, SDK và Three.js. Kiểm capability thực thay vì suy luận từ `2.0.0`. Khi cần xem hình, adapter dùng phiên headless tắt tiếng riêng, snapshot trước, kiểm skipped khi restore, tạo lại phiên nếu cần và đóng đúng tiến trình của job.

## Job phân tán và xử lý sự cố

Tách ba trạng thái. Job trả lời việc thực thi đã xong chưa. Review ghi quyết định của người duyệt. Release cho biết CI có được lấy gói hay không. Một lần chạy thành công chỉ tạo ứng viên.

```text
planned → queued → leased → running → verifying → succeeded → review_required
              ↘ waiting_for_worker          ↘ failed / retry_wait → queued
              ↘ manual_required / blocked
leased hoặc running → cancel_pending → cancelled
giao dịch bên ngoài chưa rõ → reconcile_required → đối soát thủ công
review_required → changes_requested hoặc approved → chờ yêu cầu mới
```

1. **Submit.** Core kiểm quyền trên project và mọi input, hash plan, bước được phép, profile, hạn mức, khóa tài nguyên và deadline. Cùng project và requestKey trả cùng ID nếu payload trùng, khác thì 409. Nếu hai client đua, unique constraint quyết định. Không có bước kế tiếp ngầm.
2. **Claim.** Worker dùng HTTPS. Core chọn job đủ điều kiện bằng [SELECT FOR UPDATE SKIP LOCKED](https://www.postgresql.org/docs/current/sql-select.html), lọc theo grant, loại, công cụ, vùng dữ liệu, thời điểm, sức chứa và quota. Luân phiên project, tăng ưu tiên theo tuổi để tránh chờ vô hạn. Trong cùng giao dịch tăng attempt, cấp generation và token ngẫu nhiên, lưu hash token, ghi audit rồi commit.
3. **Chạy.** Thử heartbeat mỗi 20 giây, lease 90 giây theo đồng hồ DB. Khóa riêng tài nguyên máy trước khi chạy, không giữ kết nối DB. Output vào vùng tạm theo job/attempt. Khi mất mạng, không ghi chính thức, không tiếp tục thao tác ngoài mới, giữ output chưa xác nhận tại nơi được phép.
4. **Complete.** Kiểm worker, project, attempt hiện hành, token, generation, hạn và trạng thái trước khi nhận, rồi kiểm lại lúc chốt hash. Ghi output, chuyển trạng thái và outbox cùng giao dịch. Retry complete cùng receipt trả lại kết quả cũ. Attempt mất quyền nhận `STALE_ATTEMPT`, không ghi đè output đã chốt.
5. **Retry.** Bộ quét thu hồi lease hết hạn. Đề xuất tối đa ba lần chạy tổng cộng cho việc thuần tính toán an toàn, chờ tăng dần có jitter. Lỗi schema, thiếu quyền hoặc runner không tương thích thì dừng, báo cách xử lý. Lỗi provider, upload hay lệnh tiêu phí không đi qua cơ chế retry này.
6. **Tác dụng bên ngoài.** Khóa phê duyệt dùng một lần, lưu intent và request ID trước khi gọi. Sau timeout chưa rõ kết quả, khóa chi phí và đối soát với provider. Không tự gửi lại dù tiến trình được chạy lại. [Kubernetes Job](https://kubernetes.io/docs/concepts/workloads/controllers/job/) có thể khởi chạy trùng. Dùng idempotency của provider nếu có, không cam kết thực thi đúng một lần ở hệ ngoài.
7. **Hủy.** Hủy trước claim thì dừng ngay. Khi đang chạy, chặn promote và lệnh phát sinh mới, worker dừng tại điểm an toàn, xác nhận hoặc cách ly output. Mất client MCP không hủy job. Hiển thị thời điểm heartbeat cuối, lý do chặn, attempt và bước cần người xử lý.

**Chuyển tiếp runner VFX.** `/__studio/vfx/job` chỉ giữ một job trong tiến trình và trả 409 khi bận. Dùng phiên riêng hoặc bổ sung ID trước khi nối với queue. Không lấy GET toàn cục làm bằng chứng hoàn thành. Từ `a1144b7`, `tools/test/queued.sh` mặc định sáu slot, tối đa tám, chỉ mở trên ba slot khi đủ RAM trống (mặc định 4.000 MB). Cổng có `LOCK_EXCLUSIVE`, trong khi capture/measure cũ chỉ lấy `work/.perf-lock`. Một slot chưa đảm bảo GPU rảnh. Đề xuất cùng một cơ chế giữ độc quyền mọi slot cho phép đo, tránh giữ khóa ngoài rồi chờ chính khóa đó bên trong. Trong giai đoạn chưa thống nhất, lên lịch đo trên máy dành riêng hoặc trả BUSY. Không sửa cổng test của v3 để chạy cloud.

## Windows và cloud worker

| Loại | Chạy ở đâu và giới hạn | Đầu ra và bước duyệt |
|---|---|---|
| Character | Windows có quyền dùng kit và Blender. Cloud CPU chỉ đọc GLB đã cho phép | Giữ 00–12 của `aaa-character-3d`, từng cổng và tiểu bước. Master chỉnh được, rest pose, vật liệu, LOD và preview. Rig nhận đúng bản bàn giao |
| Mocap | Take có consent, camera, landmark và nguồn riêng ở máy được phép. Kiểm MediaPipe, Python, Blender trước | Take → estimate → clean → retarget → review từng bước. Chỉ clip đã qua animation được sang game. Thiếu take dùng fixture thủ công, đánh dấu mocap còn mở |
| Animation | Rig, skin, diễn và clip tại Windows. CPU được phép kiểm skeleton, tên track, chân trụ, đường kiếm | Giữ workflow 22 bước `aaa-combat-animation` theo từng clip. Kiểm bind pose, hierarchy, root, socket, hit và cancel |
| VFX | Preview local, CPU kiểm schema. Đo trên GPU có cấu hình cố định, không tranh máy | Giữ 00–21 của `aaa-combat-vfx` theo từng hiệu ứng. So take sạch và có hiệu ứng, seed, tua, ngắt, cold/warm. Tách duyệt tích hợp |
| SFX và giọng | CPU render offline nếu quyền cho phép. Giọng, sample hạn chế và nghe duyệt tại máy | Giữ WAV master, quyền, ghi công, peak/RMS, clipping, cue và quyết định nghe riêng |
| Đóng gói | CPU worker cô lập kiểm file. Publisher thuộc backend thực hiện promote | Báo cáo QA, tập ứng viên bất biến, kiểm duyệt phát hành độc lập |

Worker Windows là tiến trình chủ động kết nối ra ngoài, không mở cổng máy trạm. Đăng ký capability, hệ điều hành, phiên bản tool/driver, fingerprint runner, slot, RAM, GPU, disk và project cho phép. Phân biệt agent nền với phiên desktop có người. Việc sửa tự do của Charakuru vẫn bàn giao thao tác theo quy tắc xưởng, không điều khiển Blender từ MCP. Thiếu runner trả `manual_required`, máy tắt trả `waiting_for_worker`. Không tự chuyển dữ liệu sang cloud.

Worker cloud chạy non-root với filesystem chỉ đọc ngoài scratch, hạn CPU/RAM/disk/thời gian và egress. Chỉ nhận input đúng hash, ghi output tạm, dọn scratch sau khi có receipt hoặc hết thời hạn được duyệt. Không mount repo người dùng, host socket hay khóa bucket. Worker không truy cập DB. Khi nâng runner, dừng claim, drain lease, kiểm tương thích phiên bản và có thể quay lại digest trước.

## Authentication, RBAC và cô lập project

**Danh tính.** Web dùng OIDC Authorization Code với PKCE qua backend, session cookie Secure, HttpOnly, SameSite, chống CSRF cho thao tác ghi. MCP dùng [Authorization của MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) với metadata của protected resource, kiểm chữ ký, issuer, audience dành cho MCP, hạn và scope. Không chuyển bearer token sang dịch vụ ngoài. Worker có danh tính thiết bị riêng, đăng ký một lần, token ngắn hạn, xoay và thu hồi. CI dùng workload identity chỉ đọc theo project. C1 chỉ bind loopback, bảo vệ phiên local, không tin mọi request từ localhost.

| Vai trò theo project | Được làm | Giới hạn |
|---|---|---|
| Owner | Quản thành viên, policy và quota, cấp quyền sử dụng dịch vụ theo phân công | Quyết định cấp quyền và duyệt bản giao ghi riêng |
| Viewer | Đọc catalog và preview đã được cấp | Không ngầm được tải master |
| Artist | Tạo revision, plan, yêu cầu và hủy job thuộc phạm vi | Không tự phê duyệt bằng quyền artist |
| Reviewer | Đánh giá ứng viên cụ thể, yêu cầu sửa hoặc duyệt | Không tiêu phí, không tự publish |
| Publisher | Xuất hoặc thu hồi release đúng hash được duyệt | Không sửa nội dung đã khóa |
| Worker | Nhận đúng capability, ghi staging và heartbeat | Không duyệt, không publish |
| Game CI | Resolve bản published còn hiệu lực và ghi nhận pin qua API giới hạn | Không truy cập nguồn, job hay bản nháp |

Một người có thể được gán nhiều vai trò, mỗi hành động có mục đích riêng và audit. Agent MCP chỉ dùng giao của quyền người gọi, scope, project và danh sách tool được bật. Preview, kỹ thuật, upload, quota, phát sinh chi phí, quyền phân phối, tích hợp và phát hành là những quyết định khác nhau. Trước từng upload, sinh nội dung hay dùng credit phải trình đúng file/hash, nơi nhận, số lượng, đơn giá, ước tính và trần, chờ duyệt rõ ràng. Thử lại, đổi seed hay nhà cung cấp là yêu cầu mới.

**Cách ly nhiều lớp**

- Mỗi request xác thực thành viên còn hiệu lực trước khi chọn project, kể cả tìm kiếm, export, job, lịch sử, log, thumbnail, cache, pin và URL tải. Gắn môi trường, project và phạm vi quyền vào cache key. Không nhận đường dẫn vật lý từ client.
- Dùng FK ghép và [PostgreSQL Row-Level Security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) làm lớp bổ sung. Thiết lập context tin cậy theo transaction, thiếu context thì từ chối. Role ứng dụng không sở hữu bảng, không có BYPASSRLS. Tách migration role. Kiểm cả đọc và WITH CHECK khi ghi, thử tái sử dụng connection giữa hai project.
- Prefix và policy kho theo môi trường/project. URL ký sẵn là quyền tạm thời, có thể còn hiệu lực sau khi thu hồi membership. TTL ngắn, proxy qua API cho file cần thu hồi ngay. Không lưu URL trong log, manifest hoặc Git.
- Bài chặn phát hành dùng `tutien3d` và `sandbox-b` có cùng tên asset nhưng khác nội dung. Thử chéo ID, version, dependency, link ảnh, search, cache, URL, worker grant và job qua cả HTTP/MCP. Đổi role giữa claim và complete, giữa duyệt và publish. Phải bị từ chối, không lộ metadata. Quản trị Rancher không tự có vai trò Studio.

## K3s và ranh giới vận hành

Đề xuất một vùng cloud cho pilot. Rancher quản lý downstream K3s. Ưu tiên [tách cụm quản lý Rancher](https://ranchermanager.docs.rancher.com/reference-guides/rancher-manager-architecture/rancher-server-and-components). Nếu dùng chung cụm, ghi rõ cùng miền sự cố. Nếu chọn [K3s HA với embedded etcd](https://docs.k3s.io/datastore/ha-embedded), tối thiểu ba server theo số lẻ ở miền lỗi độc lập. Kiểm datastore thực tế trước khi chọn cách backup. HA của control plane chưa bảo đảm HA của API, PostgreSQL hay storage.

```text
Rancher quản trị cụm                 GitOps private → Argo CD
                 ↓                                  ↓
K3s downstream
  platform                 ingress TLS, DNS, secret references, policy, telemetry
  studio-staging           web → API/MCP → PostgreSQL staging và S3 staging
  studio-jobs-staging      worker CPU → API và URL object được cấp
  studio-prod              web → API/MCP → PostgreSQL prod và S3 prod
  studio-jobs-prod         worker CPU → API và URL object được cấp
Windows tại studio         HTTPS đi ra → ingress nội bộ theo môi trường
```

| Workload | Giả thuyết thử tải | Quy tắc mở rộng và lỗi |
|---|---|---|
| Web static | 1 pod staging, thử 2 prod | Chỉ UI và tài nguyên được phép, private tải sau auth. Giữ route `/studio` và deep link |
| API gồm MCP | 1 pod ban đầu, kiểm với 2 ở staging trước prod. Thử 0,5 vCPU và 512 MiB mỗi pod | Stateless theo request. Readiness phản ánh khả năng phục vụ, liveness không phụ thuộc DB. Drain khi rollout, timeout streaming riêng |
| CPU worker | 1 pod, concurrency 1, thử 1 vCPU và 2 GiB | Tăng theo tuổi hàng chờ và quota, giới hạn scratch tạm, không dùng PVC local làm nguồn duy nhất |
| Windows | 1 máy ngoài cụm gắn project | Tắt máy vẫn truy cập catalog. Báo việc chờ người và máy |
| GPU | 0 thường trực | Chỉ thêm sau benchmark, xác nhận quyền xử lý, driver, node pool, chi phí và phê duyệt riêng |

Tách namespace, DB, bucket, service account và secret theo môi trường. Nếu ranh giới tin cậy yêu cầu mạnh hơn, tách cluster. PostgreSQL ưu tiên managed private endpoint cùng vùng, TLS và PITR. Chỉ đánh giá operator tự host nếu có người trực, storage phù hợp, diễn tập failover và ngân sách. Không dùng datastore K3s cho dữ liệu nghiệp vụ.

Ingress truy cập nội bộ/VPN trước. Chặn mặc định và thử policy thật trên CNI, mở DNS, IdP, registry và các đích cần theo workload. Chỉ backend và migration role được tới DB. Worker không có quyền quản cụm. Tắt tự gắn token không cần thiết, tách secret manager và ứng dụng, xoay khóa, giới hạn pod, phân tán replica và đặt ngân sách gián đoạn. UI tĩnh thiếu asset riêng phải hiển thị trạng thái có thể xử lý, không tải lại từ đường dẫn máy phát triển.

## Rancher, Argo CD và GitOps

| Chủ | Chịu trách nhiệm |
|---|---|
| Platform qua Rancher | Vòng đời cluster, node, quota, namespace, truy cập vận hành, chứng chỉ, mạng, quan sát, phục hồi |
| Argo CD | AppProject giới hạn repo, đích và loại tài nguyên. Đồng bộ desired state và báo drift. Fleet nếu có phụ trách tập khác |
| Studio | Code, test, schema, migration, worker image, hợp đồng nghiệp vụ, quyền và release. Job sản xuất thuộc queue ứng dụng |
| Game | Profile, CI nhập, lock, replay, offline và quyết định đưa gói vào game |

Bố cục dự kiến trong repo GitOps private hoặc khu vực hạ tầng đã được cấp quyền gồm `apps/studio` cho chart hay Kustomize base, `environments/staging` và `environments/production` cho digest, quota và tham chiếu secret, `argocd` cho Application và AppProject. Repo ứng dụng chỉ giữ mã, migration và test không nhạy cảm. Hạ tầng và khóa game có lịch sử phê duyệt riêng.

1. Từ checkout sạch, CI chạy test hợp đồng, dependency, license, allowlist build, scan image và kiểm thành phần. Chỉ lấy file thử đã duyệt. Build một lần, lưu registry theo digest, SBOM và nguồn gốc. Không để bí mật trong context, layer, map hoặc log. CI ứng dụng không cần kubeconfig.
2. Đề xuất PR GitOps tăng digest staging, đồng bộ sau duyệt. Platform chuẩn bị và kiểm namespace, secret, DB và policy trước. Không dựa vào thứ tự wave giữa các Application độc lập.
3. Trong một Application, PreSync chạy migration mở rộng có khóa và kiểm version, tiếp theo API → worker → web, PostSync kiểm auth, cách ly, resolve và smoke có Vite tắt. [Hook không chạy với selective sync](https://argo-cd.readthedocs.io/en/stable/user-guide/sync-waves/), nên dùng full sync khi có migration. Dừng rollout nếu migration thất bại.
4. Chạy backfill theo lô có checkpoint, so dữ liệu và giữ tương thích N−1. Xóa cột cũ ở đợt khác sau khi hết cửa sổ quay lui. Production dùng đúng digest staging qua PR duyệt riêng và sync có kiểm soát. Xác minh lại readiness và smoke.
5. PostSync hỏng thì dừng promote, khóa luồng ghi rủi ro, lưu bằng chứng và revert digest trong Git. Không trông chờ tự quay lui khi [automated sync](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/) đang quản lý trạng thái. Không thay job schema và xóa reader cũ khi còn worker cũ đang chạy.

## Backup, phục hồi thảm họa và rollback

Mục tiêu thử cho pilot là **RTO dịch vụ 4 giờ, RPO metadata 15 phút**, cửa sổ PITR 14 ngày. Đây là giả thuyết cần kiểm với nhà cung cấp. Báo riêng độ trễ sao chép blob. Nếu yêu cầu không mất release đã giao khi mất cả vùng, chỉ đánh dấu bản sẵn sàng sau khi xác minh bản sao ngoài miền sự cố tương ứng.

| Sự cố | Hướng khôi phục | Bằng chứng trước khi mở lại |
|---|---|---|
| Xóa nhầm dữ liệu | Base backup và WAL liên tục hoặc [PITR tương đương](https://www.postgresql.org/docs/current/continuous-archiving.html) vào DB mới cách ly. Nếu chỉ hỏng một project, trích và đối chiếu phần cần sửa | So số lượng, FK, membership, revision, approval, pin, job, audit và outbox. Không tua lùi toàn bộ project khác |
| Blob thiếu hoặc bị đổi | Đọc đúng version từ kho hoặc recovery, map sang ID mới khi cần | So SHA-256 toàn bộ closure của release, giữ bản thiếu ở trạng thái cách ly |
| Hỏng cụm | Giữ GitOps, image, khóa và secret recovery độc lập. Với embedded etcd, lưu snapshot ngoài cụm và [server token K3s tương ứng](https://docs.k3s.io/datastore/backup-restore) tách riêng. Datastore khác theo quy trình riêng | Dựng staging sạch, kiểm ingress, auth, policy và data plane. Snapshot cluster không bao gồm dữ liệu dịch vụ ngoài |
| Lỗi phiên bản ứng dụng | Revert GitOps về digest đã kiểm. Giữ migration cộng thêm nếu còn tương thích | Smoke API và worker cũ, loại trừ lệnh lặp, kiểm backlog |
| Gói game sai | Chặn resolve bản lỗi, quay về lock đã xác minh còn quyền, phục hồi cache theo hash | So replay, tick, HP và build offline trên máy sạch |
| Mất máy Windows | Khôi phục nguồn local từ backup được phép, cấp lại worker sau khi thu hồi danh tính cũ | Kiểm file mở được, quyền, toolchain và nguồn không thể tái tạo. Máy game vẫn lấy được release đã sao lưu |

Diễn tập hàng tháng và trước chuyển production. Platform đóng ghi, claim và egress provider, ghi mốc sự cố. DBA phục hồi DB cách ly. Studio đối chiếu object và quyền, áp lại các lệnh thu hồi phát sinh sau mốc restore, đổi thế hệ lease, kiểm outbox và intent chưa rõ với provider. Game CI lấy từ cache trống, chạy replay và kiểm chéo project. Mở đọc trước, mở ghi rồi mới mở worker. Ghi RPO/RTO đo được, phần dữ liệu mất, người xử lý và lần thử lại. Nếu thiếu manifest hoặc chưa rõ khoản phí, giữ luồng liên quan đóng.

## Monitoring, logging và chi phí

Đề xuất tái sử dụng hệ quan sát sẵn có. Instrument bằng OpenTelemetry nếu phù hợp, metrics kiểu Prometheus, dashboard Grafana và log tập trung có phân quyền. Gắn `requestId, traceId, projectId, jobId, attempt, releaseId, bundleHash` vào log có lọc. Metrics dùng nhãn hữu hạn theo môi trường, loại job và trạng thái. Không đưa token, signed URL, prompt riêng, thông tin người diễn, đường dẫn máy hoặc nội dung asset vào telemetry. Tách audit khỏi log debug, giới hạn người đọc, đặt thời hạn theo quyền.

| Tín hiệu | Ngưỡng pilot đề xuất và phản ứng | Chủ |
|---|---|---|
| API/MCP | p95 metadata > 500 ms hoặc 5xx > 1% trong 10 phút với tải đủ mẫu. Kiểm pool, truy vấn, replica và ingress | Studio |
| Queue | Tuổi job CPU khả dụng > 10 phút, lease hết hạn lặp, thiếu worker hay scratch > 80%. Tách thời gian đợi duyệt | Studio và vận hành worker |
| Dữ liệu và quyền | Một release thiếu blob, hash lệch hoặc truy cập chéo project thành công. Chặn cấp gói hoặc luồng lỗi ngay | Studio và game owner |
| DB và recovery | Theo dõi pool, WAL, replication lag, tuổi backup và lần restore gần nhất. Báo ngay khi vượt RPO hoặc mất khả năng phục hồi | Platform |
| Trải nghiệm | Byte tải đầu, khung p95, shader phát sinh, memory sau dispose, thời gian warm và độ lệch replay | Studio và game đo riêng |
| Chi phí | Theo dõi GB-tháng theo lớp và project, request, egress, cache hit, CPU/GPU-giờ, credit và chi phí mỗi gói. Bất kỳ giao dịch mơ hồ nào đều cần tra soát | Owner |

Dự toán tháng bằng chi phí DB, backup, node, GB-tháng từng lớp kể cả noncurrent version, request, egress, registry, log, giờ worker và provider. Ví dụ mười lần tải lạnh gói 2 GB phát sinh 20 GB đọc trước cache. Không lấy 69,1 GiB trong work làm đầu vào tính giá cloud. Dùng số byte đã được phê duyệt ở C0 và số đo C1. Đề xuất cảnh báo ở 70% và 90% ngân sách, chặn yêu cầu mới tùy chọn ở 100%, vẫn bảo vệ backup, phục hồi và đọc release. Không mở GPU hay dịch vụ trả phí vì còn dư quota.
