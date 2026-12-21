# Kiểm thử Studio

Set `AAA_HOI_YEN_VRM` to the approved private `Xie-Huiyan-v2.vrm` for the optional Tạ Hồi Yến case in `tests/studio-character.mjs`. It imports the model into an isolated Studio Demo store under another label, checks the stage geometry and 26 morphs, and leaves the live project untouched.

Bài kiểm mở một bản build trong Chrome headless, tắt âm (`--mute-audio`). Không cần và không ghi vào `dist/`: build vào `work/<name>` rồi trỏ bài kiểm tới đó. Bài kiểm mở dự án bằng `?project=studio-demo` qua `tests/lib/demo-url.mjs`, hàm này cũng đặt một `AAA_HOME` tạm, nên không đụng kho thật.

## Cổng đầy đủ

```sh
bash tools/test/suite.sh <name> [build|nobuild]
```

Chạy từ gốc worktree, không cần giữ khóa. Lệnh type-check, build vào `work/<name>` (bỏ qua với `nobuild`), rồi chạy lần lượt mọi bước trong bảng dưới. Mất hơn mười phút. Log ở `work/logs/<name>.log`, báo cáo quét ở `work/logs/<name>-sweep.json`. Thoát 1 và liệt kê các bước hỏng nếu có bước không đạt.

`npm test` chỉ chạy phần không cần build: `tsc --noEmit`, `npm run check:layout` (docs, layout, deadcode, catalog), `tests/project-server.mjs`, `tests/combat-assets.mjs`, `tests/huyet-hoa.mjs`. Phần API, MCP và worker chạy bằng `npm run local:check`, xem [vận hành local](../operations/local.md).

## Hàng đợi bài trình duyệt

Mỗi bài trình duyệt chạy trong một ô kiểm thử, ai đến trước dùng trước:

```sh
LOCK_NAME=<name> bash tools/test/queued.sh node tests/project.mjs work/<name>
LOCK_EXCLUSIVE=1 LOCK_NAME=<name> bash tools/test/queued.sh env DIST=work/<name> node tests/team.mjs
```

- Có 6 ô (`PERF_SLOTS`, tối đa 8). Ô 0–2 luôn mở; ô từ 3 trở lên chỉ mở khi máy còn `PERF_MIN_FREE_MB` (4000 MB) bộ nhớ trống.
- `LOCK_EXCLUSIVE=1` chờ giữ mọi ô, dành cho bài đo thời gian khung hình.
- Ô nằm ở `work/` của checkout chính, kể cả khi gọi từ worktree. Ô 0 là `work/.perf-lock`, cũng là file `tools/test/locked.sh` dùng. Chỉ chủ ô được xóa ô.
- Từ ô 1 trở lên, mọi cổng cố định của bài kiểm dời sang dải riêng của ô, trên 20000 (`tests/lib/slot-ports.mjs`). Bài kiểm lấy địa chỉ từ server nó khởi động, không viết cứng cổng.
- Không đưa type-check, docs, deadcode hay build vào hàng đợi. Xếp từng bài một, không bọc cả một script dài.

## Chạy một bài

```sh
npx vite build --outDir work/<name> --emptyOutDir
LOCK_NAME=<name> bash tools/test/queued.sh node tests/studio-sfx.mjs work/<name>
```

Bài nhận thư mục build qua tham số hoặc biến `DIST` (mặc định `dist`, đừng dùng). Bài nhiều phần nhận tên phần sau thư mục, ví dụ `node tests/studio-ui.mjs work/<name> a11y`.

## Các bước của cổng

Theo đúng thứ tự trong `tools/test/suite.sh`. Cột Ô: "—" chạy ngoài hàng đợi, "ô" giữ một ô, "độc quyền" giữ mọi ô.

| Bước | Ô | Chứng minh |
|---|---|---|
| `npx tsc --noEmit` | — | Toàn repo qua type-check |
| `npx vite build --outDir work/<name>` | — | Bản build dùng cho các bước sau. Không có build thì cổng dừng |
| `tools/test/docs.mjs` | — | Mọi đường dẫn, liên kết, switch URL, lệnh npm run và số clip, số tam giác ghi trong tài liệu (README, AGENTS, `docs/`, skill, pipelines, projects, integrations, LICENSES) là thật |
| `tools/test/layout.mjs` | — | Cây đúng chuẩn: không tài liệu lạ ở gốc, không thư mục cũ, không tên có hậu tố phiên bản, không tài liệu trùng hoặc thiếu trong mục lục, không liên kết hỏng, không import tương đối tới file không có. `--data <thư mục>` kiểm thêm nguồn sản xuất, xem [dữ liệu](../operations/data.md) |
| `tools/test/deadcode.mjs` | — | Mọi file trong `apps/studio`, `packages`, `projects/studio-demo/content` được nạp từ `apps/studio/boot.ts` hoặc `apps/studio/home.ts`, mọi export đều được dùng |
| `tools/studio/project-catalog.mjs` | — | Catalog của studio-demo khớp file trên đĩa (88 asset). `--check` không bao giờ ghi lại catalog |
| `tests/project-server.mjs` | — | Không cần trình duyệt: route dev cục bộ, cầu nối khóa chủ, trạng thái cũ, hai cửa sổ lưu cùng revision (đúng một 200, một 412), API từ chối Origin lạ; bản `VITE_EDITOR_ONLY=1` chỉ có HTML và CSS, không chép gì từ `public/` |
| `tests/project.mjs` | ô | Trang dự án và studio-demo: khởi động lạnh 5 giây không tải game, WebGL hay âm thanh; đúng một thẻ; offline, API tắt, hai cửa sổ, nhập và gỡ GLB, sửa preset VFX và cue SFX, đặt lại, sao lưu lỗi, khôi phục, đóng phiên, 10 lần hủy tải |
| `tests/project-storage.mjs` | ô | Dữ liệu trình duyệt theo dự án (`apps/studio/project/storage.ts`): khóa có tiền tố dự án; dữ liệu cũ chép vào studio-demo đúng một lần, khóa đã có thắng; tùy chọn toàn ứng dụng không bị chép; IndexedDB ảnh chuẩn cũ chép sang, không tạo DB rỗng |
| `tests/project-lifecycle.mjs` | ô | Vòng đời dự án: file chép từ `public/` trùng byte với catalog; model 404 và API tắt cùng lúc rồi Thử lại; lưu đã ghi nhưng mất phản hồi chỉ ghi một lần; API dừng và chạy lại khi đang chờ lưu; 10 vòng mở đến ready rồi đóng, trang chủ sạch, bộ nhớ về mức cũ; đóng khi model đang tải; khởi động lại cả app và API, thay đổi còn nguyên |
| `tests/vfxlib.mjs` | — | Các module thư viện trong `packages/vfx/library` trùng byte với thư viện đã đóng băng, có file kiểu, phần chạy không cần trình duyệt vẫn chạy |
| `tests/vfx-vendor.mjs` | — | 98 hiệu ứng tham khảo và 66 mẫu vật liệu bên thứ ba: trùng byte, có giấy phép, không lọt vào bản build |
| `tests/combat-assets.mjs` | — | Mesh hiệu ứng và atlas flipbook đọc được, đúng định dạng và kích thước |
| `tests/huyet-hoa.mjs` | — | Module VFX Huyết Hoa: 10 preset, mã lạ bị từ chối, dữ liệu vẽ hữu hạn, không vượt pool |
| `tools/studio/manifest-test.mjs` | — | Bản thân công cụ manifest: ngân sách phải đạt, phải hỏng, đọc đúng header ảnh |
| `tools/studio/manifest.mjs --quiet` | — | Byte, tam giác, khớp xương, blendshape, clip, texture của mọi model so với `tools/studio/budgets.json`; ghi `work/studio/asset-manifest.json` |
| `tests/vfx-job.mjs` | ô | Endpoint chạy job VFX (`tools/vite-studio-vfx.ts`), không trình duyệt: từ chối công cụ, nhân vật, chiêu, cờ lạ, `--out` ngoài `work/vfx-ref/`, job thứ hai; `measure` trả 409 khi khóa đang bị giữ; `audit` và `compare --dry-run` chạy hết |
| `tests/no-game.mjs` | ô | Không còn game: các switch cũ mở Studio, không còn `#controls` hay bảng phím cũ, không request nhạc nền; `#mute` ở thanh trên, đã tắt âm, bấm thì đổi trạng thái đã lưu; `?qa` không nạp mã Studio |
| `tests/studio-boot.mjs` | ô | Khởi động: khung tĩnh của trang hiện ở 0,5 s, năm bước nạp đúng thứ tự, khung biến mất khi ready; model 404 hoặc lỗi chưa bắt hiện màn hình lỗi có bước, thông điệp, nút Tải lại và Chép chi tiết |
| `tests/team.mjs` | độc quyền | Model Qingxiao (20–35 nghìn tam giác, không lật quaternion), nạp nhạc và âm thanh, thời gian khung. Đọc `tools/blender/out/qingxiao-anim.glb` (ngoài Git). Thiếu file thì chạy `tools/studio/team-noraw.mjs`, xem [phối hợp](studio-agents.md) |
| `tests/studio.mjs` | độc quyền | Mọi mục, mọi VFX, dòng thời gian, ghi chú (thư mục tạm), phím, khung camera; khoảng 5 phút |
| `tests/studio-lab.mjs` | độc quyền | Ngăn Lab: chi phí từng chiêu, rig, motion lab, hit-stop, shader lab, replay, video tham chiếu và thước đo; phần `load` (nạp Suhsin trong trang, không link shader mới) và `dispose` (năm vòng đổi mục, tài nguyên renderer trả về mức ban đầu). Số liệu ở `<build>/studio-lab.json` |
| `tests/practice.mjs` | ô | Phòng tập: phím trận đấu chỉ có tác dụng khi giữ điều khiển, R phát lại clip đang chọn, Esc trả lại clip và đầu kiếm; né, phản đòn, đỡ; 0 byte model, 0 shader khi vào; chunk dưới 8 KB, chỉ nạp khi vào. Ghi `<build>/practice.json` |
| `tools/studio/load-budget.mjs` | ô | Byte tải theo loại và danh sách file mỗi trang tải tới ready (studio-demo không chọn mục, với `?item=qing` và `?item=suhsin`), cache lạnh, so với khối `load` trong `tools/studio/budgets.json`. File mới, file cấm hoặc vượt byte là hỏng. `--write` cập nhật ngân sách, `--timed` đo giây (ngoài cổng) |
| `tests/studio-ui.mjs` `baseline` | ô | Giao diện thành số: hộp vùng ở bốn kích thước cửa sổ, số liệu a11y, số mutation và layout mỗi giây khi phát ba chiêu. Ghi `<build>/studio-ui.json` |
| `tests/studio-ui.mjs` `keys` | ô | Thành viên `__studio` so với `tests/contracts/studio-api.json`, version 3.0.0; mọi nút có `data-cmd`; M và C từ ba vị trí focus, vòng Tab, Space |
| `tests/studio-ui.mjs` `tokens` | ô | Token giao diện (`tests/lib/studio-ui-tokens.mjs`) |
| `tests/studio-ui.mjs` `shell` | ô | Khung dock ở bốn kích thước: vùng không chồng, phủ kín cửa sổ, viewport tối thiểu 560x360, không cuộn trang; splitter, F6, Ctrl+\\, Alt+1..7, Esc; trang đầu không request thư viện VFX; p95 thời gian khung được ghi lại, không chặn |
| `tests/studio-ui.mjs` `dock` | ô | Bảng Hiệu năng và Chuyển động đủ cột, header dính, sắp xếp có `aria-sort`; sáu làn Dòng thời gian, Ctrl+→ qua mọi mốc; ảnh Compare đủ cỡ |
| `tests/studio-ui.mjs` `fields` | ô | Điều khiển inspector, vai trò ARIA của cây, hoàn tác và làm lại |
| `tests/studio-ui.mjs` `state` | ô | Lưu và nạp lại trạng thái, liên kết, ảnh chuẩn, Phòng tập, Ctrl+K |
| `tests/studio-ui.mjs` `viewport` | ô | Canvas đúng ô viewport ở năm kích thước tới 3440x1440, resize tối đa một lần mỗi khung, không biên dịch shader; inspector hai cột từ 2400 px |
| `tests/studio-ui.mjs` `workspaces` | ô | Bảy workspace đúng thứ tự, mỗi cái chỉ hiện phần trong hợp đồng; Alt+1..7, Ctrl+K, `?ws=library`, `?ws=vrm`; Xưởng Charakuru trên bản build báo cần `npm run dev` |
| `tests/studio-ui.mjs` `a11y` | ô | axe-core (WCAG 2.2 AA) trên 11 trạng thái: 0 lỗi serious hoặc critical; không còn nhãn tiếng Anh của game cũ |
| `tests/studio-ui.mjs` `keyboard` | ô | Các việc chính chỉ bằng bàn phím, 0 sự kiện chuột; tắt phím một ký tự thì R không làm gì mà Ctrl+K vẫn chạy; bảng phím trong [hướng dẫn](../studio/guide.md) khớp bảng lệnh |
| `tests/studio-vfx.mjs` | độc quyền | Nguồn hiệu ứng: một hợp đồng, một đồng hồ khung; các phòng VFX, kệ tham khảo, tab Hồ sơ trên hồ sơ mẫu, script của skill chạy từ tab |
| `tests/studio-sfx.mjs` | ô | Thư viện SFX: mọi slot, âm thêm, vùng Foley và cue đều có dòng; đo hai lần ra cùng số; chunk chỉ nạp khi mở; khi tắt âm, Nghe không phát; không ghi gì, chỉ GET |
| `tests/vfx-library.mjs` | ô | Lưới thẻ Thư viện VFX: 98 thẻ, một ảnh atlas, không tải hiệu ứng trước khi chọn; tìm không dấu; "Đặt vào cảnh" bám đầu kiếm trong 5 cm, vòng hai không link shader |
| `tests/vfx-prism.mjs` | ô | Bàn phối, ba mẫu vật liệu, mở và đóng lần lượt mọi phòng, bố cục ở 1024x768; so ảnh theo ngưỡng, không theo hash |
| `tests/studio-kit.mjs` | ô | Bộ component `apps/studio/ui/`: trang kit chỉ nạp khi gọi, kiểm bàn phím từng component, axe không lỗi nặng. Ghi `<build>/studio-kit.json` |
| `tests/studio-workshops.mjs` `arena` | ô | Ba sân thử: đèn và số shader không đổi khi đổi sân, số draw call của sân trống và sân thủy mặc |
| `tests/studio-stagekit.mjs` | ô | Sân chung (`apps/studio/stagekit/`): token sân khớp bảng màu, mọi mục đứng cùng nền ở Sáng và Tối, không link shader khi đổi mục, mọi phòng VFX vẽ sân qua `look` |
| `tests/studio-stagekit-vrm.mjs` | ô | Khung 3D của Xưởng Charakuru trên dev server cùng nền với sân chung; bỏ qua khi máy không có kit |
| `tests/studio-workshops.mjs` `character` | ô | Sổ nhân vật, chế độ rig, model từ máy |
| `tests/studio-character.mjs` | ô | Workspace Nhân vật: mỗi mục có model, tam giác, xương, texture khớp file; Vật liệu, LOD; nhãn không xuống dòng; mở `dummy.glb` từ máy rồi bỏ |
| `tests/studio-workshops.mjs` `inspect` | ô | fps riêng từng clip, bước một khung, khóa chân, gắn nhanh clip hợp rig và từ chối clip thiếu xương |
| `tests/studio-workshops.mjs` `skill` | ô | Lớp của chiêu, giữ `uProgress`, seed, đường cong tốc độ, lưu và mở file preset |
| `tests/studio-workshops.mjs` `qa` | độc quyền | Hit-stop và rung, Perf HUD, bộ nhớ GPU ước tính, phím P, chụp theo bước, gói QA; `/__studio/qa` từ chối nguồn lạ |
| `tools/studio/warm-audit.mjs` | ô | Mở Qingxiao không tải trận đấu; vào Phòng tập rồi phát mọi chiêu của Qingxiao và Suhsin từ trạng thái nghỉ: không chiêu nào link shader giữa trận |
| `tests/studio-sweep.mjs` `strict` | ô | Lượt quét chặn: mọi đích `__studio.ui.list()`, lớp nổi, mục, lệnh Ctrl+K và lựa chọn, khởi động `/` và `?item=hiyuki`, dev server. Hỏng khi có lỗi trang, lỗi console, HTTP từ 400, lệnh treo quá 25 s, hộp thoại, tải file hoặc chữ của game cũ. Phát hiện ghi ở [rà soát](../research/studio-audit.md) |

Kết quả `<build>/*.json` và ảnh nằm cạnh bản build, không commit.

## Bài ngoài cổng

Chạy tay khi đụng phần liên quan, trong hàng đợi như trên.

| Bài | Dùng khi |
|---|---|
| `tests/stress.mjs` | Thời gian khung khi các chiêu diện rộng chồng lên nhau |
| `tests/vistas.mjs`, `tests/studio-casts.mjs` | Ảnh sân và clip của từng mục, để xem bằng mắt |
| `tests/studio-guard.mjs` | Endpoint của Vite server (`tools/vite-local-guard.ts`) từ chối Origin, Host, Sec-Fetch-Site lạ và POST không preflight |
| `tests/studio-charakuru.mjs` | Xưởng Charakuru trên dev server, cần thư mục kit |
| `tests/studio-skills.mjs` | Skill của tôi; nhập media trước bằng `tools/studio/import-skills.mjs` |
| `tests/studio-vfx-catalog.mjs`, `tests/vfx-materials.mjs` | Danh mục VFX và 66 mẫu vật liệu, từng mẫu |
| `tests/vfx-vendor-all.mjs` | Cả 98 hiệu ứng tham khảo trong phòng tham khảo, khi file vendor đổi |
| `tests/vfx-rooms-frozen.mjs` | Một phòng thư viện so với lab cũ ở tag `vfx-library-frozen` |
| `tests/audio-clock.mjs`, `tests/audio-foley.mjs` | Bộ lập lịch clip và bộ trộn PCM, không cần thiết bị âm thanh |
| `tests/hiyuki-r1.mjs`, `tests/hiyuki-twin.mjs`, `tests/hiyuki-combat.mjs`, `tests/hiyuki-contacts.mjs`, `tests/hiyuki-kohaku.mjs`, `tests/hiyuki-performance.mjs` | Bộ chiêu, va chạm và diễn xuất của HIYUKI |
| `tests/xiao-acting.mjs`, `tests/xiao-swordplay.mjs`, `tests/xiao-ultimate.mjs` | Diễn xuất, kiếm pháp và chiêu cuối của Xiao |

## Đọc thời gian khung

- Không chạy gì khác cùng lúc: không có game trong trình duyệt đang hiện, không bài thứ hai, không build. Máy bận làm bài đo hỏng ngẫu nhiên. Bài đo luôn chạy với `LOCK_EXCLUSIVE=1`.
- Trước khi kết luận chậm đi, chạy bản cũ và bản mới xen kẽ, nhiều lần.
- Chụp ảnh làm trang chậm. Để trống `SCREENSHOTS` và `SHOTS` khi đo.

## Công cụ dò

| Lệnh | Cho biết |
|---|---|
| `node tools/test/loadtime.mjs work/<name> [runs] [mbps]` | Thời gian tải lạnh qua đường truyền giới hạn và số MB tải |
| `node tools/test/probe-load.mjs work/<name>` | Request hỏng và lỗi console khi tải |
| `node tools/test/probe-frame.mjs [devUrl]` | Shader link giữa trận (phải bằng 0), lượt tải texture mỗi khung |
| `node tools/test/profile.mjs [devUrl]` | Thời gian CPU mỗi khung theo file và hàm |
| `node tools/studio/golden.mjs work/<name> [--compare work/<old>]` | Ảnh chuẩn: mọi chiêu VFX của mọi mục theo bước cố định, ghi vào `work/<name>/golden/`. `--compare` báo tỉ lệ điểm ảnh đổi mỗi khung, thoát 1 khi vượt 2 % (hoặc vượt hai lần nhiễu của khung khi bản cũ đã tự so với chính nó). Chạy trong `tools/test/locked.sh`, ngoài cổng; dùng trước khi gộp thay đổi chạm runtime |
| `node tools/studio/keys-doc.mjs work/<name> [--write]` | Bảng phím từ bảng lệnh so với bảng giữa hai dấu `keys:start` và `keys:end` trong [hướng dẫn](../studio/guide.md); `--write` ghi lại bảng |
| `node tools/studio/main-inventory.mjs --at <commit> [--statements]` | Các phần của src/main.ts cũ tại commit đó và chúng đọc, ghi gì của nhau. Bản kiểm kê cũ: git show f7107d9:docs/research/runtime-inventory.md |
| `node tools/probe.mjs`, `node tools/trace.mjs` | Thời gian khung theo hành động; trace Chrome của một lần nhấn phím. Cả hai đọc `dist/` |

## Switch URL

`/` và `/studio` không có `?project` mở trang dự án (một thẻ studio-demo, không tải game). `?project=studio-demo` mở Studio của dự án. `?qa` và `?teamQA` không kèm dự án cũng mở studio-demo.

| Switch | Tác dụng |
|---|---|
| `?project=studio-demo` | Mở Studio với dự án đó. Mã dự án khác báo không tìm thấy trên trang dự án |
| `?item=qing` | Mở ở mục đó (`qing`, `suhsin`, `hiyuki`, `w:jian`, ...) và chỉ nạp bộ cần cho mục (`projects/studio-demo/content/items.ts`). Bài kiểm chờ `await __studio.ready`; `__studio.choose(id)` nạp mục ngoài bộ ngay trong trang, không điều hướng |
| `?ws=library` | Mở ở workspace đó (id, nhãn hoặc tên cũ) |
| `?practice` | Mở thẳng vào Phòng tập, trận đấu giữ bàn phím và chuột |
| `?boss=fox` | Nạp Suhsin cùng mục bất kỳ; với `?qa` trận đấu bắt đầu với Suhsin |
| `?rate=0.2` | Trận đấu chạy chậm |
| `?qa` | Hook bước khung cho script chụp của skill VFX: trận đấu trần, phím tự do, bảng cũ, không mã Studio |
| `?teamQA` | Trạng thái trên `canvas.dataset` và handle như `window.__qingQA`, trên Studio (kèm `?practice` để dùng phím) hoặc với `?qa` |

Các switch cũ story=0, story=1, intro, studio, kit=classic không còn tác dụng; trang mở như không có chúng, nên script cũ vẫn chạy.
