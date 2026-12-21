# Kiểm chứng và bàn giao

Một việc chỉ được bàn giao khi các lệnh dưới đã chạy trên đúng nhánh sẽ gộp và kết quả nằm trong báo cáo. Lịch sử các lần nghiệm thu cũ ở Git; trang này chỉ giữ cách làm và bằng chứng mới nhất.

## Lệnh cần chạy

| Khi đổi | Chạy |
|---|---|
| Tài liệu hoặc đường dẫn | `node tools/test/docs.mjs` và `node tools/test/layout.mjs` (hoặc `npm run check:layout`, kèm deadcode và catalog) |
| Mã Studio, runtime, nội dung demo | `npm test`, rồi cổng đầy đủ `bash tools/test/suite.sh <name>`, xem [kiểm thử](../development/testing.md) |
| Hành vi chiêu hoặc VFX | Thêm ảnh chuẩn: `node tools/studio/golden.mjs work/<name> --compare work/<base>` với `<base>` là bản build của main trước thay đổi, đã tự so một lần để đo nhiễu |
| API, MCP, worker, sao lưu, gói Tu Tiên | `npm run local:check` và `npm run local:verify` với AAA_HOME tạm và `AAA_GAME` trỏ repo tutien3d, xem [vận hành local](local.md) |
| Nguồn sản xuất ngoài repo | `node tools/test/layout.mjs --data D:/METAGRIT/AAAStudio-Data`, xem [dữ liệu](data.md) |

Mọi bài trình duyệt chạy headless, tắt âm, qua hàng đợi. Build vào `work/<name>`, không vào `dist/`. Không dùng kho thật làm AAA_HOME khi kiểm thử.

## Báo cáo bàn giao

- Phạm vi, nhánh, commit cuối và commit gốc trên main.
- Lệnh đã chạy, kết quả từng lệnh, đường dẫn log (`work/logs/<name>.log`). Log nằm trên máy chạy kiểm thử, không commit, không phát hành.
- Tiêu chí chưa đạt hoặc chưa kiểm được, giới hạn của bài kiểm, cách quay lui.
- Không ghi khóa phiên, đường dẫn kho thật hay dữ liệu riêng của máy.

Sau khi gộp: thay khối bằng chứng dưới bằng kết quả mới, đưa nợ còn mở vào [trạng thái](../overview/current-state.md), bỏ mục kế hoạch đã xong khỏi [lộ trình](../roadmap.md).

## Gộp các nhánh thay đổi song song

1. Gộp main vào nhánh (`git merge main`), không rebase nhánh đã chia sẻ. Kiểm cả thay đổi chưa commit trong checkout chính.
2. Với từng file đổi ở cả hai phía, áp phần việc mới vào đúng chỗ. Kiểm riêng import động, URL, glob và tên nhánh đang dùng. Không chép đè cả cây, không thay file bằng kết quả `git diff` của một phía.
3. Nhánh cắt trước khi chuyển cấu trúc sang `apps/`, `packages/`, `projects/`: bảng layout.csv trong `D:\METAGRIT\AAAStudio-Data` ghi đường dẫn trước và sau kèm SHA-256 của từng file đã chuyển. Đổi đường dẫn theo bảng ở cả hai phía trước khi gộp ba phía, để file chỉ khác đường dẫn tự khớp.
4. Chạy lại cổng đầy đủ và ảnh chuẩn trên kết quả gộp trước khi mở PR.

## Bằng chứng hiện hành

Main tại `7b32de8` (pull request số 3: cấu trúc `apps/`, `packages/`, `projects/` gộp với giao diện đã có trên main; dữ liệu trình duyệt theo dự án; bộ kiểm nghiệm dự án demo; phòng VFX trên sân chung). Log trong `work/logs/` của checkout chính.

- `bash tools/test/suite.sh f3m`: 50/50 bước đạt (`work/logs/f3m.log`), gồm lượt quét chặn (`work/logs/f3m-sweep.json`, 1 bước chậm được ghi). docs 0 sai, layout 0 lỗi, deadcode 0 file và 0 export thừa trên 425 file.
- Ảnh chuẩn so với main trước khi gộp cấu trúc (`work/f3-base`): 114 khung, 56 giống hệt, 0 vượt ngưỡng nhiễu, lệch lớn nhất 0,134 ở Tacet (`work/logs/f3m-golden.log`).
- Ngân sách tải: studio-demo 48,55 MB, `?item=qing` 46,29 MB, `?item=suhsin` 48,55 MB.
- `npm test` đạt. `npm run local:check` 11/11. `npm run local:verify` đạt với AAA_HOME tạm và repo Tu Tiên; p95 web 9 ms, offline 9,3 ms, rollback 9,1 ms (`work/logs/f3m-local-verify.log`). Chạy lại ngày 21/12/2026 khi cập nhật tài liệu: 11/11 và đạt, p95 web 9,6 ms, offline 9,1 ms, rollback 32,7 ms trên máy đang bận.
- Lỗi đã sửa trong đợt này: lần lưu đã ghi vào kho nhưng mất phản hồi bị báo "cửa sổ khác" khi thử lại (`4b4e8e5`). Bảng Dự án gửi mã `request` cho mỗi lần ghi đang chờ; API trả lại revision mà request đó đã ghi.
- Chưa sửa: `resumeProject` chạy sau `__studio.ready` (`apps/studio/studio.ts`) và áp preset đã lưu, nên preset VFX tạo ngay sau khi Studio sẵn sàng có thể bị xóa. Bài kiểm chờ bảng Dự án nạp xong rồi mới lưu preset.
- Giới hạn: đóng dự án là điều hướng toàn trang, nên bài kiểm chỉ chứng minh trang chủ sạch sau khi đóng. Không đo bộ nhớ của tiến trình GPU. Thiếu model chỉ được thử ở khởi động lạnh.

## Bộ kiểm nghiệm của dự án demo

Mỗi bài bắt buộc trong [kế hoạch demo](../planning/studio-demo.md), từng vế, với bài kiểm tự động chứng minh nó. Mọi bài dùng AAA_HOME tạm, Chrome headless tắt âm, chặn request ra ngoài máy.

| Bài bắt buộc | Vế | Bài kiểm | Kết quả |
|---|---|---|---|
| Khởi động lạnh | Context mới, quan sát request và import đến khi thẻ sẵn sàng và thêm 5 giây; đúng một thẻ; 0 byte nội dung demo; không WebGL, AudioContext, worker, RAF | `tests/project.mjs` (cold launch) | Đạt |
| | Thử lại khi thiếu model và khi API tắt | `tests/project-lifecycle.mjs` (model trả 404 và API tắt cùng lúc, Thử lại); `tests/project.mjs` (API tắt) | Đạt |
| Bản editor độc lập | Build `VITE_EDITOR_ONLY=1` vào thư mục riêng: chỉ HTML và CSS, hai trang báo danh sách trống, không thẻ, không script, không file nào trùng đường dẫn trong public/, CSS không trỏ file demo | `tests/project-server.mjs` | Đạt |
| | Bản mặc định vẫn đúng một thẻ; file copy từ public/ đúng bằng nguồn trong catalog, trùng SHA-256 | `tests/project.mjs`; `tests/project-lifecycle.mjs` (42 file) | Đạt |
| Mở demo | Catalog | `tools/studio/project-catalog.mjs` (88 asset) | Đạt |
| | Clip, âm thanh theo cue | `tests/studio-workshops.mjs` inspect, `tests/studio-character.mjs`, `tests/studio-sfx.mjs` | Đạt |
| | Bảy workspace, Phòng tập | `tests/studio-ui.mjs` workspaces, `tests/studio-sweep.mjs`, `tests/practice.mjs` | Đạt |
| | Ảnh chuẩn | `tools/studio/golden.mjs --compare work/f3-base` (chạy tay, ngoài cổng): 114 khung, 56 giống hệt, 0 vượt ngưỡng nhiễu | Đạt |
| | Số đo mở demo tách khỏi màn hình đầu | `tests/studio-boot.mjs` (khung tĩnh 0,5 s), `tools/studio/load-budget.mjs` (byte, cổng) và `--timed` (first paint và ready riêng, ngoài cổng): `/` first paint 0,09 s, ready 3,33 s; 50 Mbps 0,19 s và 11,1 s; 48,55 MB | Đạt |
| Sửa và lưu tại máy | Chặn ngoài máy; sửa preset VFX, cue SFX, nhập model, gỡ và xóa mục; lưu, tải lại | `tests/project.mjs` | Đạt |
| | Khởi động lại cả ứng dụng và API rồi mở lại: thay đổi còn, mục đã xóa không quay lại, một thẻ, không gửi ra ngoài | `tests/project-lifecycle.mjs` | Đạt |
| Lỗi lưu và phục hồi | Request không tới API | `tests/project.mjs` | Đạt |
| | API đã ghi nhưng mất phản hồi; API dừng giữa lúc chờ lưu rồi chạy lại; thay đổi vẫn chờ lưu, thử lại ghi đúng một lần | `tests/project-lifecycle.mjs`; `apps/api/tests/editor.test.ts` (request lặp) | Đạt sau sửa `4b4e8e5` |
| | Hai cửa sổ cùng revision: lần lượt và cùng lúc | `tests/project.mjs`; `tests/project-server.mjs` (đúng một 200, một 412); `apps/api/tests/editor.test.ts` | Đạt |
| | Cập nhật Studio giữ dữ liệu | `apps/api/tests/core.test.ts` (schema 1 lên hiện hành, có bản trước khi nâng); `tests/project-lifecycle.mjs` (khởi động lại) | Đạt |
| | Hủy đặt lại, sao lưu thất bại, đặt lại, khôi phục từ sao lưu | `tests/project.mjs`; `apps/api/tests/editor.test.ts` (BACKUP_FAILED không đổi dự án) | Đạt |
| Đóng và đổi nhanh | 10 vòng mở đến ready rồi đóng từ menu Dự án; không RAF, worker, canvas, `__studio` trên trang chủ trong 3 s; sau GC số document, listener, heap về mức trang chủ | `tests/project-lifecycle.mjs` | Đạt |
| | Đóng lúc model đang tải rồi mở dự án thử trống; không callback cũ, không lỗi | `tests/project-lifecycle.mjs`; `tests/project.mjs` (10 lần hủy tải) | Đạt |
| Cách ly | Hai project trùng mã asset; khóa sai project; note, blob, job, lease chéo bị từ chối; project mới có catalog trống | `apps/api/tests/core.test.ts`, `apps/api/tests/api.test.ts`, `apps/api/tests/editor.test.ts` | Đạt |
| | Không có project thử trong bản cài thường | `apps/api/tests/editor.test.ts` (`configuredProjects` mặc định), `tests/project.mjs` (một thẻ) | Đạt |
| Nâng cấp và quay lui | Backup SQLite, object, manifest, ghi chú và ảnh; phục hồi vào thư mục trống, từ chối thư mục có dữ liệu | `apps/api/tests/core.test.ts`, `apps/api/tests/editor.test.ts` | Đạt |
| | DB mới và DB có Tu Tiên, mở lại không nhân đôi, gói Tu Tiên ở 30/60/120 FPS, rollback | `npm.cmd run local:verify` (`apps/api/verify.ts`, gọi local-check trong repo tutien3d) | Đạt |
| | Lệch quyền, hash, dữ liệu thì dừng ghi | `apps/api/tests/core.test.ts` (RIGHTS, BACKUP_CHECKSUM, STALE_CANDIDATE) | Đạt |
