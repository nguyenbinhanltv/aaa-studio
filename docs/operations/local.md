# AAA Studio local · Windows

Studio Demo lưu trực tiếp vào SQLite và kho file theo dự án. Khi chạy giao diện Vite, bộ xử lý trên máy mở kho trong thời gian thực hiện yêu cầu. Nếu đã mở API độc lập trên cùng kho, giao diện sử dụng API đó. Tác vụ đọc và ghi chỉ nhận yêu cầu cùng nguồn qua loopback. Khóa chủ máy ở phía server. MCP chỉ đọc qua stdio. Worker Windows xác minh byte và SHA-256.

Bản cài mới chỉ có studio-demo. Khởi động giao diện theo [README](../../README.md). Phần dưới dành cho người cần thêm trang quản trị, MCP, worker hoặc kiểm thử tích hợp.

## Chạy

Dùng Node 24.14–24.x, Git và PowerShell. Đã kiểm với Node 24.22.3. Repo Studio cần các dependency gốc cho Three r180 và Playwright. Bài tích hợp dùng bản cài của repo game, Three r187 và Chrome. Bắt đầu từ gốc worktree. Chỉ cài khi thiếu dependency.

```powershell
Set-Location -LiteralPath .\apps
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd start
```

Mở [Studio local](http://127.0.0.1:47831), chọn project, dán nội dung file `owner.key` theo đường dẫn in trong terminal. Khóa được tạo lại khi khởi động, chỉ giữ trong bộ nhớ trang. Chỉ dùng máy và thư mục cá nhân đáng tin cậy. Người có quyền đọc file dưới cùng tài khoản Windows có thể đọc cả kho và khóa. Không đưa thư mục này vào Git, đồng bộ mạng hay chia sẻ.

Trong terminal khác tại cùng thư mục, dùng `$env:AAA_PROJECT='studio-demo'` và `npm.cmd run worker`. Dùng `node worker/index.ts --once` cho một lần lấy việc. Dừng worker rồi dừng backend bằng Ctrl+C. Khởi động lại client và worker sau khi đổi phiên.

| Biến | Mặc định và vai trò |
|---|---|
| AAA_HOME | `%LOCALAPPDATA%\AAAStudio\local`. Mỗi kho chỉ có một writer. Đặt ngoài repo trên ổ cục bộ |
| AAA_PORT | 47831, host cố định 127.0.0.1 |
| AAA_PROJECT | Bắt buộc chọn rõ dự án khi chạy MCP hoặc worker |
| AAA_PROJECTS | Mặc định dùng AAA_PROJECT nếu đã đặt, nếu chưa thì studio-demo. Backend có thể nhận danh sách cách nhau bằng dấu phẩy |
| AAA_GAME | Repo tutien3d nằm cạnh repo Studio. Chỉ dùng cho lệnh thử tích hợp |

## Thao tác trong kho

Để kiểm tra cách ly, dừng API, đặt AAA_HOME vào một thư mục thử riêng chưa sử dụng, đặt AAA_PROJECTS thành tutien3d,sandbox-b rồi chạy lại API. Trả biến môi trường về mặc định sau khi thử.

1. Thử ở `sandbox-b` với một file JSON như **sample.json**. Nhập mã chữ thường, số, gạch dưới hoặc gạch ngang. Chọn bản gốc 0 khi tạo mới, nhập nguồn, quyền và bằng chứng. Mặc định private. Request tối đa 32 MiB tính cả base64.
2. Chọn tài nguyên để xem từng bản, hash, quyền, dependency và file thiếu. Ghi chú theo frame. Gửi worker kiểm file rồi xem trạng thái. Hủy khi đang chạy sẽ đợi phản hồi hoặc hết lease 30 giây. Chỉ tác vụ đọc thuần được xếp lại, tối đa ba lần.
3. Kiểm tra và đóng băng đúng phiên bản mới nhất. Bản private hoặc dependency đã cũ bị chặn. Đọc bằng chứng, duyệt nội dung rồi duyệt phát hành. Sau yêu cầu sửa cần duyệt lại cả hai. Số release tăng từ 1, riêng cho từng mã. Mỗi gói có manifest, quyền từng file, hai ID duyệt và hash độc lập trong **published.json**.
4. Project tutien3d chỉ nhận phát hành mẫu đối thủ có **body.glb**, **clips.json**, **effects.json**, **cues.json**. Dữ liệu hợp đồng nằm ở [motion.json](../../integrations/tutien3d/motion.json). Gói dùng clip nhúng, bốn socket, sáu slot, không tải URI ngoài. Tham số hiệu ứng và âm thanh chỉ áp dụng cho chiêu quét có sẵn. Trình duyệt hiển thị bằng chứng dạng dữ liệu. Xem hình và chuyển động qua game thử.

## MCP và HTTP

Chạy tiến trình stdio bằng `node mcp/index.ts` sau khi backend sẵn sàng. Trong ví dụ dưới đây, thay đường dẫn bằng kết quả của `(Resolve-Path .\mcp\index.ts).Path` trong thư mục apps. Nếu dùng JSON, đổi dấu gạch chéo ngược thành dấu gạch chéo xuôi. Không chép khóa vào cấu hình.

```json
{
  "mcpServers": {
    "aaa-local": {
      "command": "node",
      "args": ["D:/METAGRIT/aaa-game-threejs/apps/mcp/index.ts"],
      "env": { "AAA_PROJECT": "studio-demo" }
    }
  }
}
```

Các tool là `studio_capabilities`, `asset_search`, `asset_inspect`, `bundle_validate`, `review_get`, `bundle_resolve`, `request_plan`, `job_status`. Không có quyền duyệt, chạy shell, submit, hủy hay xuất bản. Dùng `AAA_HOME` và `AAA_PORT` giống backend nếu thay mặc định.

Hợp đồng HTTP ở [server.ts](../../apps/api/server.ts), client ở [client.ts](../../apps/api/client.ts) và ví dụ chạy thật ở [tests/api.test.ts](../../apps/api/tests/api.test.ts). Prefix `/studio-api/v1/projects/{project}`, bearer riêng theo project và vai trò. Ghi bằng JSON, kèm `Idempotency-Key` duy nhất. Nhập revision cần `If-Match` dạng `"0"` khớp base. Với payload giống hệt có thể gửi lại cùng key. Mã 412 yêu cầu đọc lại head. Với 409 cần xem mã lỗi cụ thể. Thu hồi bằng POST `releases/{name}/{version}/revoke` với body `{}`. Kiểm quyền khi cài hoặc rollback. Bản HTML đã giao và bản cache độc lập mạng không nhận tin thu hồi sau đó.

## Kiểm chứng P1–P5

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run verify
```

`verify` tạo thư mục mới `pilot\run-*` cạnh AAA_HOME. Lệnh này dùng mô hình procedural của game, xuất các track theo tick và đo sai số khi nạp lại. Hai revision chỉ khác màu quét và tần số cue. Chỉ dữ liệu local-test do bài thử tạo mới được duyệt dưới tên fixture-test. Cả hai repo cần ở đúng phiên bản hợp đồng. Bài thử dừng writer trước khi mở bản phục hồi, kiểm cache trống, lỗi quyền, sai byte, sai pin, rollback, replay trúng và trượt ở 30/60/120 FPS. Chrome headless chạy tắt âm thanh, chặn kết nối ngoài, thử cả HTTP loopback và file offline. Thư mục có **game-check.json**, **pins.json**, `offline.png`, **guardian-1.html**, **guardian-2.html**, **rollback.html**, kho Studio, backup, restore và cache. Thư mục negative-tests chứa file cố tình làm hỏng. Không dùng nó làm nguồn phát hành.

Để xem kho demo, đặt AAA_HOME bằng đường dẫn đến thư mục con `studio` trong lượt thử rồi chạy start. Không dùng DB thử làm kho thật. Lệnh `npm.cmd run demo` dừng sau bước restore.

### Cài gói từ phía game

Trong repo tutien3d, dùng pin tin cậy từ kết quả xuất. Ví dụ PowerShell bên dưới lấy từ chính lượt verify đã chọn. Biến `$run` là đường dẫn đầy đủ tới lượt đó. Thư mục build và cache phải nằm ngoài repo game.

```powershell
Set-Location D:\METAGRIT\tutien3d
$source = Join-Path $run 'restore\projects\tutien3d'
$cache = Join-Path $run 'manual-cache'
$pins = Get-Content -Raw -LiteralPath (Join-Path $run 'pins.json') | ConvertFrom-Json
foreach ($pin in $pins) {
  node ./tools/assets/local.ts install $cache $source $pin.name $pin.version $pin.hash
}
node ./tools/assets/local.ts build $cache (Join-Path $run 'manual.html')
node ./tools/assets/local.ts rollback $cache $source
```

Importer kiểm danh mục công bố, manifest, schema, hash, phạm vi sử dụng, bộ file, rig và nạp model trước khi đổi lock. Game dùng adapter nội bộ, không import chéo repo. HTML nhúng byte đã ghim, không cần Studio khi chơi. Giữ mặc định của game khi khởi chạy qua entry gốc.

### Sao lưu và khôi phục

Từ gốc worktree Studio, vào lại thư mục `apps` trước khi chạy các lệnh dưới đây.

Dừng worker và backend. Đặt AAA_HOME về kho cần sao lưu. Chọn thư mục mới trên ổ riêng nếu có. Lệnh check báo file thiếu, blob không được tham chiếu, dung lượng, WAL, job quá hạn, lần backup và kiểm toàn vẹn. Snapshot không chứa khóa phiên. Khôi phục không ghi đè đích đã tồn tại.

```powershell
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = "D:\AAAStudioBackups\$stamp"
node api/backup.ts check
node api/backup.ts $backup
$env:AAA_HOME = Join-Path $env:LOCALAPPDATA "AAAStudio\restore-$stamp"
node api/backup.ts restore $backup
node api/backup.ts check
```

Chỉ chuyển writer sau khi so số revision, approvals, hash và chạy game. Khi cần quay lại, dừng backend, đổi AAA_HOME về kho trước. Nếu đã có ghi mới thì đối chiếu audit trước. Không tự gộp hai kho. Không dùng bản sao chỉ có file sqlite chính đang mở. Migration giữ bản DB trước nâng cấp cùng ổ, cần giữ cả kho object. Lỗi đầy đĩa, thiếu file, release dở hoặc file lạ được giữ để đối soát, không tự xóa. Backup cùng máy chưa bảo vệ trước mất máy.

### Phạm vi

Chưa chuyển dữ liệu sản xuất. Chưa tự động hóa Blender, mocap, GPU, upload, dịch vụ tính phí hay tài khoản nhiều người. Chưa có SDK phát hành độc lập, UI dựng preview 3D hoặc đánh giá nghệ thuật. Kiểm tra âm thanh chỉ ở mức cấu hình cue, không nghe duyệt. Số đo Chrome headless là kết quả của máy thử. Mọi thay đổi cloud tiếp tục tạm hoãn.
