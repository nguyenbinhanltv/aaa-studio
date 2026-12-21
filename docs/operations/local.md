# AAA Studio local · Windows

Studio Demo lưu trực tiếp vào SQLite và kho file theo dự án. Khi chạy giao diện Vite, bộ xử lý trên máy mở kho trong lúc thực hiện yêu cầu. Nếu API độc lập đã mở trên cùng kho, giao diện dùng API đó. Tác vụ đọc và ghi chỉ nhận yêu cầu cùng nguồn qua loopback. Khóa chủ ở phía server. MCP chỉ đọc qua stdio. Worker Windows xác minh byte và SHA-256.

Bản cài mới chỉ có studio-demo. Khởi động giao diện theo [README](../../README.md). Trang này dành cho trang quản trị, MCP, worker, sao lưu và kiểm thử tích hợp.

## Chạy

Cần Node 24.14–24.x (đã kiểm với 24.22.3), Git và PowerShell. Bài tích hợp cần thêm repo game tutien3d (Three r187, đã cài dependency) và Chrome. Từ gốc worktree, chỉ cài khi thiếu dependency:

```powershell
Set-Location -LiteralPath .\apps
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd start
```

Terminal in địa chỉ và đường dẫn khóa của từng dự án, dạng `<AAA_HOME>\sessions\studio-demo\owner.key`. Mở [Studio local](http://127.0.0.1:47831), chọn dự án, dán nội dung file đó. Khóa được tạo lại mỗi lần khởi động và chỉ giữ trong bộ nhớ trang. Chỉ dùng trên máy và thư mục cá nhân đáng tin cậy: ai đọc được file dưới cùng tài khoản Windows thì đọc được cả kho và khóa. Không đưa thư mục này vào Git, ổ đồng bộ hay thư mục chia sẻ.

Worker chạy trong terminal khác, cùng thư mục: `$env:AAA_PROJECT='studio-demo'` rồi `npm.cmd run worker`, hoặc `node worker/index.ts --once` để lấy một việc rồi thoát. Dừng worker trước, backend sau, bằng Ctrl+C. Backend khởi động lại thì khóa đổi: khởi động lại client và worker.

| Biến | Mặc định và vai trò |
|---|---|
| AAA_HOME | `%LOCALAPPDATA%\AAAStudio\local`. Mỗi kho chỉ có một writer. Đặt ngoài repo, trên ổ cục bộ |
| AAA_PORT | 47831, host cố định 127.0.0.1 |
| AAA_PROJECT | Bắt buộc khi chạy MCP hoặc worker; thiếu thì lệnh dừng và nhắc chọn dự án |
| AAA_PROJECTS | Danh sách dự án của backend, cách nhau bằng dấu phẩy. Mặc định là AAA_PROJECT nếu đã đặt, nếu không thì studio-demo |
| AAA_GAME | Repo tutien3d, mặc định nằm cạnh repo Studio. Chỉ dùng cho lệnh thử tích hợp |

## Thao tác trong kho

Để thử cách ly, dừng API, đặt AAA_HOME vào một thư mục thử mới, đặt AAA_PROJECTS thành `tutien3d,sandbox-b` rồi chạy lại API. Terminal in khóa riêng cho từng dự án. Trả biến môi trường về mặc định sau khi thử.

1. Thử ở `sandbox-b` với một file JSON như **sample.json**. Mã dùng chữ thường, số, gạch dưới hoặc gạch ngang. Tạo mới thì chọn bản gốc 0, nhập nguồn, quyền và bằng chứng. Mặc định private. Mỗi request tối đa 32 MiB tính cả base64.
2. Chọn tài nguyên để xem từng bản, hash, quyền, dependency và file thiếu. Ghi chú theo frame. Gửi worker kiểm file rồi xem trạng thái. Hủy khi đang chạy sẽ chờ phản hồi hoặc hết lease 30 giây. Chỉ tác vụ đọc thuần được xếp lại, tối đa ba lần.
3. Kiểm và đóng băng đúng phiên bản mới nhất. Bản private hoặc có dependency cũ bị chặn. Đọc bằng chứng, duyệt nội dung rồi duyệt phát hành. Sau yêu cầu sửa phải duyệt lại cả hai. Số release tăng từ 1, riêng cho từng mã. Mỗi gói có manifest, quyền từng file, hai ID duyệt và hash độc lập trong **published.json**.
4. Dự án tutien3d chỉ nhận phát hành mẫu đối thủ có **body.glb**, **clips.json**, **effects.json**, **cues.json**. Hợp đồng nằm ở [motion.json](../../integrations/tutien3d/motion.json). Gói dùng clip nhúng, bốn socket, sáu slot, không tải URI ngoài. Tham số hiệu ứng và âm thanh chỉ áp cho chiêu quét có sẵn. Trình duyệt hiện bằng chứng dạng dữ liệu; xem hình và chuyển động qua game thử.

## MCP và HTTP

Chạy tiến trình stdio bằng `node mcp/index.ts` sau khi backend sẵn sàng. Trong cấu hình dưới, thay đường dẫn bằng kết quả của `(Resolve-Path .\mcp\index.ts).Path` trong thư mục apps, đổi dấu gạch chéo ngược thành gạch chéo xuôi. Không chép khóa vào cấu hình.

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

Tám tool: `studio_capabilities`, `asset_search`, `asset_inspect`, `bundle_validate`, `review_get`, `bundle_resolve`, `request_plan`, `job_status`. Không có quyền duyệt, chạy shell, submit, hủy hay xuất bản. Đặt `AAA_HOME` và `AAA_PORT` giống backend nếu đổi mặc định.

Hợp đồng HTTP ở [server.ts](../../apps/api/server.ts), client ở [client.ts](../../apps/api/client.ts), ví dụ chạy thật ở [api.test.ts](../../apps/api/tests/api.test.ts). Prefix `/studio-api/v1/projects/{project}`, bearer riêng theo dự án và vai trò. Ghi bằng JSON, kèm `Idempotency-Key` duy nhất; payload giống hệt có thể gửi lại cùng key. Nhập revision cần `If-Match` dạng `"0"` khớp base. Mã 412 nghĩa là đọc lại head; mã 409 cần xem mã lỗi cụ thể. Thu hồi bằng POST `releases/{name}/{version}/revoke` với body `{}`. Quyền được kiểm khi cài hoặc rollback. Bản HTML đã giao và cache độc lập mạng không nhận tin thu hồi sau đó.

## Kiểm chứng

Từ gốc worktree, với kho tạm (không dùng kho thật):

```powershell
$env:AAA_HOME = Join-Path $env:TEMP "aaa-check-$(Get-Date -Format 'yyyyMMdd-HHmmss')\local"
$env:AAA_GAME = 'D:\METAGRIT\tutien3d'
npm.cmd run local:check
npm.cmd run local:verify
```

- `local:check` chạy `tsc --noEmit` và 11 bài `apps/api/tests` (loopback, cách ly, lease, phát hành dở, migration, khôi phục worker, sửa tại chỗ, sao lưu, lưu lặp). Mất khoảng 30 giây.
- `local:verify` tạo thư mục mới `pilot\run-*` cạnh AAA_HOME. Lệnh dùng mô hình procedural của game, xuất các track theo tick, đo sai số khi nạp lại, tạo hai revision chỉ khác màu quét và tần số cue. Chỉ dữ liệu local-test do bài thử tạo mới được duyệt dưới tên fixture-test. Bài dừng writer trước khi mở bản khôi phục, rồi gọi tools/assets/local-check.ts trong repo tutien3d: cache trống, lỗi quyền, sai byte, sai pin, rollback, replay trúng và trượt ở 30/60/120 FPS, qua HTTP loopback và file offline, Chrome headless tắt âm và chặn kết nối ngoài. Mất khoảng 30 giây. Hai repo phải ở cùng phiên bản hợp đồng.
- Thư mục lượt thử có **fixture.json**, **game-check.json**, **pins.json**, `offline.png`, **guardian-1.html**, **guardian-2.html**, **rollback.html**, kho Studio (`studio`), `backup`, `restore` và `game-cache`. Thư mục `negative-tests` chứa file cố tình làm hỏng: không dùng làm nguồn phát hành.

Trong thư mục `apps`, các lệnh tương ứng là `npm.cmd run check`, `npm.cmd test` và `npm.cmd run verify`. `npm.cmd run demo` làm phần dựng kho của verify và dừng sau bước restore. Để mở kho của một lượt thử, đặt AAA_HOME vào thư mục `studio` của lượt đó rồi chạy `npm.cmd start`. Không dùng DB thử làm kho thật.

### Cài gói từ phía game

Trong repo tutien3d, dùng pin từ chính lượt verify đã chọn. `$run` là đường dẫn đầy đủ tới lượt đó. Cache và file build nằm trong lượt thử, ngoài repo game.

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

Chạy trong thư mục `apps`. Dừng worker và backend. Đặt AAA_HOME về kho cần sao lưu. Chọn thư mục đích mới, trên ổ khác nếu có.

```powershell
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backup = "D:\AAAStudioBackups\$stamp"
node api/backup.ts check
node api/backup.ts $backup
$env:AAA_HOME = Join-Path $env:LOCALAPPDATA "AAAStudio\restore-$stamp"
node api/backup.ts restore $backup
node api/backup.ts check
```

- `check` báo dung lượng trống, WAL, lần sao lưu cuối, job quá hạn, file thiếu, blob không được tham chiếu, số bản ghi từng bảng và số file. Hai lần `check` trước và sau khôi phục phải ra cùng số bản ghi.
- Snapshot gồm SQLite, object, manifest, ghi chú và ảnh của demo; không chứa khóa phiên.
- Khôi phục chỉ vào thư mục chưa có: đích đã tồn tại bị từ chối với `NEW_LOCAL_DIRECTORY_REQUIRED`.

Chỉ chuyển writer sang kho khôi phục sau khi so số revision, approvals, hash và chạy game. Khi cần quay lại, dừng backend, đổi AAA_HOME về kho cũ. Nếu kho mới đã có ghi, đối chiếu audit trước; không tự gộp hai kho. Không sao chép riêng file sqlite chính đang mở. Migration giữ bản DB trước nâng cấp trên cùng ổ, cần giữ cả kho object. Lỗi đầy đĩa, thiếu file, release dở hay file lạ được giữ lại để đối soát, không tự xóa. Sao lưu trên cùng máy không bảo vệ khi mất máy.

## Ngoài phạm vi

Không có: chuyển dữ liệu sản xuất vào kho, tự động hóa Blender, mocap hay GPU, upload, dịch vụ trả phí, tài khoản nhiều người, SDK phát hành độc lập, xem trước 3D trong trang quản trị, đánh giá nghệ thuật. Âm thanh chỉ được kiểm ở mức cấu hình cue, không nghe duyệt. Số đo Chrome headless là kết quả của máy thử. Cloud tạm hoãn.
