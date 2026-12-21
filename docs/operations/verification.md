# Kiểm chứng và bàn giao

Các lô cũ được lưu trong Git. Khi kết thúc một lô, cập nhật bằng chứng trong tài liệu chức năng, ghi điểm chưa đạt vào [trạng thái](../overview/current-state.md) và bỏ mục kế hoạch đã hoàn thành. Không lưu lại bản sao kế hoạch.

## Cổng cần chạy

Xem [kiểm thử giao diện](../development/testing.md), [vận hành local](local.md) và [quy trình lô](../development/studio-agents.md). Báo cáo gồm phạm vi, mốc Git, lệnh đã chạy, kết quả, đường dẫn bằng chứng, giới hạn và cách quay lui. Không ghi khóa phiên hoặc dữ liệu riêng của máy.

## Chuyển cấu trúc Studio

Đã chuyển cây làm việc của main sau khi đối chiếu lô 18–20 ở 89f3b54. Đã chuyển cả năm file mới và giữ đường dẫn khởi động của demo tách riêng. Worktree codex/studio-layout giữ cùng bộ mã để kiểm thử. Các thay đổi chưa commit phải được đối chiếu bằng nội dung file, không chỉ bằng tên nhánh.

- Chạy `bash tools/test/suite.sh studio-check` để kiểm TypeScript, bản dựng riêng, catalog, trang dự án, các bài game và bảy workspace. Trình duyệt chạy headless tắt âm. Bài dự án kiểm trang chưa mở trong 5 giây, mất kết nối, hai cửa sổ, nhập GLB, đặt lại, khôi phục, đóng phiên và mười lần hủy tải.
- Đặt VITE_EDITOR_ONLY=1 cho một lần build vào thư mục riêng. Chỉ có HTML và CSS. Bỏ biến này để trở về bản có demo.
- API mặc định chỉ mở studio-demo. Bài tích hợp Tu Tiên tạo kho tạm và kiểm phát lại riêng. Ghi chú cũ của các mục đã loại bỏ nằm nguyên trong notes ở checkout chính. Không tự nhập lịch sử này vào demo.

- Từ gốc worktree, chạy `npm.cmd test` để kiểm TypeScript, tài liệu, import, mã không dùng, asset chiến đấu và Huyết Hoa. Chạy `npm.cmd run local:check` và `npm.cmd run local:verify` theo [hướng dẫn local](local.md) để kiểm SQLite, MCP, worker và gói Tu Tiên. Bài tích hợp cần repo game và Chrome.
- Dùng `npx vite build --outDir work/<name>` để tạo bản thử riêng. Kiểm thư viện, vendor, manifest và âm thanh bằng các bài tương ứng trong [bộ kiểm thử](../development/testing.md). Hàng đợi trình duyệt dùng chung với checkout chính ngay cả khi thư mục chứa bản build là riêng.
### Nghiệm thu sau lô 20

Mốc gộp là `5f83a83`, mốc đối chiếu là `89f3b54`. Bảng layout.csv gồm 668 file chuyển chỗ, 105 file sửa tại chỗ, 24 file tạo và hai kế hoạch đã hợp nhất. Mã lô 20 được giữ tại đường dẫn mới, kể cả năm file thêm cho khung hình, HUD và bảng Phòng tập. Lần áp dụng tiếp theo cần đối chiếu với mốc này.

- `bash tools/test/suite.sh layout20` chạy liền mạch 46 bước trên main. Tất cả đều đạt. Xem `work/logs/layout20.log`. Bản dựng riêng vẫn có cảnh báo gói JS Studio 536,50 kB sau thu gọn. Không ghi vào dist.
- Trang đầu trong 5 giây chưa chọn dự án không tải game, bật WebGL hoặc phát âm thanh. Đã kiểm offline, hai cửa sổ, đặt lại, phục hồi, nhập và gỡ GLB, lưu preset và 10 lần rời dự án đang tải. Catalog đủ 88 file. Đối chiếu tách biệt 45 file sản xuất bằng bảng production.csv.
- Ba trường hợp tải demo mặc định, Xiao và Suhsin đạt giới hạn với 48,55 MB, 46,29 MB và 48,55 MB. Khi mở riêng Xiao, mã trận đấu chưa tải. Phòng tập yêu cầu đúng một lần khi mở sau đó. Không phát sinh liên kết chương trình shader giữa trận trong bài kiểm làm nóng. Thư viện SFX đọc 146 âm thanh và kiểm 33 chỗ sử dụng.
- Lượt quét `work/logs/layout20-sweep.json` chạy ở chế độ ghi nhận. Kiểm tra báo cáo cho thấy 0 lỗi trên 30 mục giao diện, 8 mục nội dung và 77 lệnh thực thi. Có 30 cảnh báo hình ảnh cùng nhận diện tên boss Tacet Construct trong Sổ nhân vật. Không còn cảnh báo HUD sau màn hình tải. Mở demo mất 9,9 giây, mở Hiyuki mất 5,6 giây trong lần đo này.
- axe không phát hiện lỗi WCAG ở màn hình kiểm tra. Có 9.804 lượt kiểm tương phản, 0 vi phạm và 558 trường hợp chồng lớp chưa thể kết luận. Xem tệp studio-ui-tokens.json trong thư mục bản dựng. Hai bài sân chung và VRM đều không có lỗi. Bài riêng Xưởng Charakuru đạt sau khi cập nhật kiểm tra tiêu đề và khả năng bấm nút Dự án, xem `work/logs/layout20-charakuru-checked.txt`.
- `npm.cmd run local:check` đạt 10/10 bài. `npm.cmd run local:verify` kiểm Tu Tiên trong kho thử. Thời gian p95 web là 9,2 ms, offline 10,1 ms và sau rollback 9 ms. Xem `work/logs/layout20-local.txt` và `work/logs/layout20-verify.txt`. Các số đo chỉ áp dụng cho lần chạy trên máy này.

Đường dẫn bằng chứng tính từ checkout chính và chỉ có trên máy chạy kiểm thử. Không phát hành kèm dự án.

### Nghiệm thu F3 trên lô 22

Gộp cấu trúc đã duyệt (`7712493`) vào main `d8ada8e`, nơi đã có lô 22 với F1 và F2. Không chạy lại script chuyển cây. Bảng layout.csv được dùng để đổi đường dẫn ở cả bản main lẫn mốc `89f3b54` trước khi gộp ba phía, nên file chỉ khác đường dẫn tự khớp. 13 xung đột còn 4 đoạn tài liệu và bài quét, gỡ tay giữ kết quả F1. Làm trên nhánh studio-v2-f3-int, chờ duyệt trước khi commit.

- Giữ hành vi F1 và F2: `__studio.version` 3.0.0, `__studio.palette.run`, id giao diện, bàn phím, bảng phím sinh từ lệnh, bộ quét `strict boot ui items commands dev`, a11y và keyboard. Giữ luồng studio-demo: `demoURL`, `project.edit`, `resumeProject`, khóa có tiền tố dự án.
- Sửa thêm cho cây mới: *check-ui.mjs* quét `apps/studio` (trước đó trỏ thư mục studio cũ trong src, đã không còn), bỏ qua roster.css và style.css của trang game cũ. Trang dự án và bảng Dự án dùng token chung, `home.css` nhập `tokens.css` để không sinh chunk dùng chung. *keys-doc.mjs* mở demo bằng `demoURL`. Tài liệu móc giao diện ở [studio-hooks](../development/studio-hooks.md). `worktree.sh` nối thêm `apps/node_modules`. `golden.mjs` đọc mốc theo khóa của L7 (trước đó không chạy được từ G8).
- Ảnh chuẩn: mốc 114 khung từ main có F1/F2 (`work/f3-base/golden`), hai lần tự so để đo nhiễu. Bản tích hợp so với mốc: 56 khung giống hệt, 0 khung vượt ngưỡng, lệch lớn nhất 0,0586 ở Tacet trong mức nhiễu. Xem `work/logs/f3-golden-int.log`.
- `bash tools/test/suite.sh f3-int`: đạt mọi bước trừ `tests/project.mjs` và `load-budget.mjs`, do chunk token dùng chung của lần sửa đầu. Sau khi đưa token vào `home.css`, cả hai đạt khi chạy lại (`work/logs/f3-int-project.log`, `work/logs/f3-int-budget.log`). Bộ quét chặn của F1 đạt.
- `npm.cmd test` đạt. `npm.cmd run local:check` đạt 10/10. `npm.cmd run local:verify` đạt với `AAA_GAME` trỏ repo Tu Tiên và `AAA_HOME` là kho tạm. Chạy trong worktree, đường mặc định `../../../tutien3d` không tồn tại.
- docs 0 sai trên 1.183 dữ kiện, layout 0 lỗi, deadcode 0 file và 0 export không dùng, catalog 88 file, check-ui 0.

### Bộ kiểm nghiệm P6 (studio-demo)

Đối chiếu tám bài bắt buộc trong [kế hoạch demo](../planning/studio-demo.md) với bài kiểm tự động, từng vế một. Nhánh `claude/p6-verify-1ac0b7` từ `5e34611`. Mọi bài dùng AAA_HOME tạm, Chrome headless tắt âm, chặn request ra ngoài máy.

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

- `bash tools/test/suite.sh p6-verify` đạt cả 49 bước (`work/logs/p6-verify.log`), gồm bài mới `tests/project-lifecycle.mjs`. `npx tsc --noEmit` và `npm.cmd test` đạt. `npm.cmd run local:check` đạt 11/11. `npm.cmd run local:verify` đạt với `AAA_GAME` trỏ repo Tu Tiên và AAA_HOME mới trong thư mục tạm; p95 web 9,2 ms, offline 9,1 ms, rollback 16,5 ms khi máy đang chạy suite (`work/logs/p6-verify-local-verify.log`).
- Lỗi đã sửa: lần lưu đã ghi vào kho nhưng mất phản hồi, khi thử lại bị báo "cửa sổ khác" (`4b4e8e5`). Bảng Dự án gửi `request` cho mỗi lần ghi đang chờ; API trả lại revision mà request đó đã ghi.
- Chưa sửa: `resumeProject` chạy sau `__studio.ready` (`apps/studio/studio.ts`) và áp preset đã lưu vào localStorage, nên preset tạo ngay sau khi Studio sẵn sàng có thể bị xóa. Bài kiểm chờ bảng Dự án nạp xong trước khi lưu preset.
- Giới hạn: đóng dự án là điều hướng toàn trang (`location.replace('/')`), nên bài chỉ chứng minh trang chủ sạch sau khi đóng. Không đo bộ nhớ GPU process. "Thiếu model" được thử ở khởi động lạnh, không thử mở Studio khi thiếu model.

## Đối chiếu những lô thay đổi đồng thời

1. So sánh mốc gốc với main mới và kiểm cả các thay đổi chưa commit. Bảng **layout.csv** trong AAAStudio-Data lưu đường dẫn trước và sau cùng SHA-256 tại lần bàn giao. Đây là bảng đối chiếu, không chứa nội dung file. Các mục edit giữ nguyên vị trí, move đổi chỗ, create là file mới và retire là kế hoạch đã hợp nhất.
2. Với từng file thay đổi ở cả hai nơi, áp dụng phần công việc mới vào đích tương ứng. Kiểm riêng import động, URL, glob, tên nhánh đang dùng và tài liệu của các lô. So riêng các file local bên ngoài Git. Không chép đè toàn bộ cây hoặc lấy riêng kết quả của git diff để thay thế.
3. Xác minh [nguồn sản xuất](data.md), kiểm lại các lệnh trên và chạy cổng toàn bộ theo lô, có so ảnh chuẩn của sân chung. Chỉ chuyển sang cây mới khi đã xử lý xong sai khác. Nếu dừng trước khi gộp, checkout chính vẫn chạy như cũ qua junction.
