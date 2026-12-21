# Studio trống và dự án mẫu studio-demo

**P6 local · Đã triển khai luồng một dự án.** Xem [cách sử dụng](../studio/guide.md), [sơ đồ file đang chạy](../../projects/studio-demo/README.md) và [kiểm nghiệm](../operations/verification.md). Phần khảo sát và tiêu chí dưới đây ghi mốc xuất phát và phạm vi thiết kế trong [lộ trình](../roadmap.md). Khi có khác biệt về quyền sở hữu nội dung hoặc cách mở Studio, dùng kế hoạch này thay đề xuất cũ trong [bản phân tích thư mục](../architecture/structure.md). Các lô giao diện đang chạy vẫn kiểm theo mốc của chúng.

## Trải nghiệm đã chọn

**Mở Studio chưa mở game.** Trên bản cài mới, màn hình Dự án có đúng một thẻ **Studio Demo** với mã `studio-demo`. Chưa có dự án được chọn. Nhấn **Mở** mới vào trình biên tập có nội dung hiện tại. Đóng dự án trở lại màn hình ban đầu. Tải lại đường dẫn gốc không tự mở lại dự án gần nhất.

```text
AAA Studio                                      Dự án

    Studio Demo
    Chỉnh sửa và lưu trên máy                    [ Mở ]

    Chưa mở dự án
```

- **Chưa mở dự án** dùng giao diện nhẹ, không viewport 3D, HUD, nhân vật, sân, thumbnail nội dung, cue, job hay danh sách asset. Chỉ đọc metadata đủ để hiện thẻ. Không cần GPU, kho SQLite đang chạy hay model lớn để hiện màn hình này.
- **Đã mở Studio Demo** vào thẳng chế độ chỉnh sửa trên máy với bảy workspace hiện có. Chỉ nạp tài nguyên cho mục đang xem. Phòng tập và các bộ nặng chờ đến lúc sử dụng.
- **Dự án mới trống** là luồng tiếp theo khi cho phép tạo dự án. Catalog có 0 asset, 0 note, 0 preset và 0 job. Có thể mở sân trung tính do công cụ tạo. Không tự sao chép bất cứ nội dung mẫu nào. Trong đợt đầu không thêm thẻ dự án trống hoặc dự án thử thứ hai.
- **Tu Tiên** vẫn là game tích hợp đầu tiên. Không cài sẵn, không hiện thẻ và không tự đăng ký chỉ vì repo game nằm cạnh Studio. Chỉ nạp khi người dùng chủ động kết nối hoặc khi chạy bài tích hợp trong kho thử riêng.

Mặc định cho lần đầu là không tự mở demo và không tự khôi phục phiên làm việc. Giữ ngôn ngữ, kích thước khung và tùy chọn tắt âm hiện tại.

## Chỉnh sửa trực tiếp demo gốc trên máy

**Quyết định đã chốt.** Người dùng mở chính `studio-demo`, chỉnh nội dung và bấm **Lưu**. Có thể thêm, sửa, thay thế hoặc xóa tài nguyên trong phạm vi quyền của dự án, chỉnh clip, VFX, SFX, sân, preset và ghi chú. Không cần nhân bản hay dùng **Lưu thành**. Lần mở sau hiển thị trạng thái đã lưu gần nhất trên máy, vẫn cùng ID và một thẻ dự án.

- **Lưu tại máy.** API local ghi thay đổi vào SQLite và kho file của `studio-demo` trong AAA_HOME. Không cần Internet hay tài khoản cloud. Không đồng bộ, tải lên, phát hành sang game khác hoặc ghi thay đổi cá nhân vào Git, public và gói cài đặt. Quyền chỉnh sửa trong Studio không mở thêm quyền ghi cho MCP.
- **Khởi tạo một lần.** Gói đi kèm cung cấp dữ liệu ban đầu và mốc phục hồi. Sau lần khởi tạo, catalog trên máy quyết định nội dung đang dùng. Khởi động lại hoặc cập nhật Studio không ghi đè thay đổi, không tự thêm lại mục người dùng đã xóa.
- **Đóng khi chưa lưu.** Cho chọn **Lưu**, **Bỏ thay đổi** hoặc **Hủy đóng**. Chỉ đóng sau khi lưu thành công hoặc người dùng chọn bỏ. Nếu dịch vụ local gián đoạn, giữ thay đổi trong phiên, báo chưa lưu và cho thử lại. Không thay dự án đang sửa bằng dữ liệu cài đặt.
- **Khôi phục mẫu ban đầu** là thao tác riêng. Hiển thị phạm vi sẽ thay đổi, xác nhận và sao lưu trên máy trước khi đặt lại. Nếu sao lưu thất bại, giữ nguyên dự án. Khôi phục trên cùng ID và không tác động dự án khác.

## Ranh giới quyền sở hữu

| Thuộc Studio | Thuộc studio-demo |
|---|---|
| Trình duyệt dự án, bảy workspace, timeline, inspector, lệnh, thao tác undo và kiểm tra | Danh sách mục, tên nhân vật, cây vũ khí, clip, socket, marker, quy tắc chọn mục đầu tiên |
| Bộ nạp GLB, VRM, animation, vật liệu, renderer, camera, sân trung tính và quản lý bộ nhớ | Xiao, HIYUKI, Tuyết Ly, Suhsin, hình nhân, đạo cụ, môi trường, sân mẫu và thiết lập ánh sáng riêng |
| Bộ phát hiệu ứng, công cụ chỉnh tham số, trình xem thư viện, bộ kiểm ảnh | Các chiêu mẫu, công thức VFX cụ thể, shader riêng, texture, mesh, preset, danh mục phòng, ảnh xem trước |
| Mixer, DSP, đồng hồ phát, công cụ đo, giải mã và điều khiển âm lượng | Foley và index, cue, bộ dựng âm của từng chiêu, bản thu, lời thoại, bảng liên kết âm thanh với động tác |
| Giao diện Phòng tập, đầu vào chung, mô phỏng có thể tái sử dụng | Luật đánh, đội hình, AI đối thủ, bảng hit, cân bằng và phản hồi riêng của demo |
| SQLite, kho object, trình quản lý quyền, lịch sử, phê duyệt và sao lưu | Các bản ghi nội dung, quan hệ phụ thuộc, quyền nguồn và dữ liệu biên tập đã xác minh là của demo |

**Tách theo hành vi.** Một file TypeScript có thể chứa cả công cụ và nội dung. Ví dụ, bộ phát nhận thời gian và tham số thuộc Studio. Chuỗi kiếm riêng của Xiao và màu, thời điểm phát, mesh mà chuỗi đó dùng thuộc dự án. Cùng nguyên tắc áp dụng cho code tổng hợp SFX và rig HIYUKI. Giữ các module kỹ thuật đang dùng chung ở packages. Chưa có dự án khác sử dụng thì không mặc định đưa cấu hình nhân vật vào SDK.

**Ngoại lệ về dữ liệu và quyền.** Nguồn tải ngoài, 98 hiệu ứng tham khảo, 66 mẫu vật liệu, bộ Charakuru, skill, API key, thỏa thuận giấy phép và dữ liệu game khác giữ chủ sở hữu hiện tại. Demo chỉ tham chiếu phần được phép. Không công bố lại vendor, dữ liệu cá nhân, bản thử của Tu Tiên hay cả thư mục work. Ghi chú và ảnh QA cũ chỉ liên kết với demo sau khi xác minh đúng đối tượng. Không phát kèm ghi chú người dùng trong bản cài mới.

## Bản đồ dữ liệu hiện tại

Kiểm đếm trên worktree `codex/studio-layout` dựa trên `ac1dea5`. Bảng sau là phạm vi đầu tiên để đối chiếu, không phải danh sách tự động chuyển hoặc xóa.

| Nguồn hiện có | File | Byte | Nhóm đích của demo |
|---|---:|---:|---|
| `public/assets` gồm hình nhân, boss_fox, env, hiyuki, qingxiao, qingxiao-frostblade, vfx và xueli | 42 | 88.781.700 | models, animations, environments, textures, vfx và dữ liệu sự kiện |
| Âm thanh và dữ liệu nén trong năm nhóm hiyuki của `apps/studio` | 42 | 20.668.657 | animation, sound và voice theo bộ chiêu. Giữ quan hệ clip với cue |
| Hai GLB Xiao trong `packages/animation` | 2 | 1.490.536 | animation của Xiao và chiêu cuối |
| `projects/studio-demo/content/audio/foley-bank.wav` cùng `projects/studio-demo/content/audio/foley-index.json` | 2 | 2.062.689 | Một ngân hàng âm thanh và chỉ mục đi cùng |
| **Phạm vi ban đầu** | **88** | **113.003.582** | Đếm theo đường dẫn trước khi kiểm trùng hash |

Ngoài 88 file trên còn mã hiệu ứng, mô tả nhân vật, âm tổng hợp, cấu hình, thumbnail, mẫu trong pipeline, nguồn sản xuất và ghi chú. Không cộng số file thành số asset logic. Một asset có thể gồm nhiều file và được dùng bởi nhiều chiêu. Bảo toàn file lớn ngoài Git và kiểm bằng SHA-256. Không đưa đường dẫn máy vào manifest mang đi.

### Cây đích

```text
apps/studio/
  boot.ts                       vào màn hình dự án
  shell/                        giao diện và vòng đời phiên
  workspaces/                   công cụ không biết tên nhân vật
  stage/                        sân, camera và bộ phát chung
  subjects/                     nạp, chọn và giải phóng đối tượng theo hợp đồng
projects/
  studio-demo/                  dự án duy nhất đi kèm
    project.json                mã, tên hiển thị, khả năng và catalog
    catalog/                    asset, phụ thuộc, quyền, ngân sách và ánh xạ ID cũ
    content/
      characters/               xiao, hiyuki, xueli, suhsin và hình nhân
      weapons/                  kiếm, vỏ kiếm, vị trí gắn
      animations/               clip, chuyển tiếp, marker, sự kiện
      environments/             cảnh, ánh sáng và góc máy mẫu
      vfx/                      công thức, shader, mesh, texture, preset
      audio/                    foley, sfx, voice và cue
      practice/                 đội hình, luật đánh và cấu hình Phòng tập
integrations/
  tutien3d/                     hợp đồng tương thích, chỉ dùng khi kết nối
```

Cây trên mô tả đích logic. **Không tạo hai bản vật lý** trong content và kho SQLite. Dữ liệu tĩnh đủ quyền có thể đi cùng gói demo, model lớn và nguồn riêng giữ ngoài Git theo [quy tắc dữ liệu](../operations/data.md). Catalog trỏ tới đúng nguồn bằng ID, hash và loại lưu trữ. Tài nguyên người dùng nhập sau này thuộc kho file do API quản lý. SQLite giữ metadata và tham chiếu. Thư mục public chỉ chứa file giao diện công khai hoặc đầu ra build đã được phép.

Dùng ID ổn định như `character-xiao` phù hợp quy tắc API. Không dùng đường dẫn làm khóa. Giữ một tên mặc định, không gắn v2, final hay latest. Số revision, pin phát hành và migration vẫn dùng để phục hồi.

## Luồng mở và đóng dự án

```mermaid
flowchart LR
  Start[Mở Studio] --> Home[Màn hình dự án]
  Home -->|Chọn Studio Demo| Check[Kiểm manifest và quyền]
  Check -->|Hợp lệ| Session[Mở phiên studio-demo]
  Session -->|Chọn nội dung| Load[Nạp tài nguyên cần thiết]
  Load --> Session
  Session -->|Chỉnh sửa| Edit[Thay đổi chưa lưu]
  Edit -->|Lưu| Save[SQLite và kho file trên máy]
  Save -->|Thành công| Session
  Save -->|Thất bại| Edit
  Check -->|Thiếu gói| Notice[Báo thiếu và cho thử lại]
  Notice --> Home
  Session -->|Đóng| Stop[Giải phóng phiên]
  Stop --> Home
```

1. **Khởi động.** Bỏ bốn preload GLB khỏi [HTML](../../index.html). Tách mã chọn dự án khỏi [boot](../../apps/studio/boot.ts). Không import tĩnh danh mục demo, arena, actors hoặc ngân hàng âm. Chỉ để metadata tên và mã trong danh sách đi kèm. Kiểm cả modulepreload do bundler sinh.
2. **Mở.** Tạo phiên có project ID và mã lần mở. Kiểm manifest, quyền, phụ thuộc, đường dẫn và asset thiếu trước khi nạp. Mỗi mục tự khai báo tài nguyên cần thiết. Không thực thi JS, Python hay lệnh lấy từ manifest tùy ý. Công thức bằng code của demo do build đăng ký trước và chỉ import động khi cần.
3. **Sử dụng.** Một bộ phân giải nhận project, asset ID và revision nếu được pin. Bộ nạp model, editor, thumbnail, waveform, VFX và worker cùng tuân theo catalog. Không dùng đường dẫn tuyệt đối tới asset demo làm dự phòng cho dự án khác.
4. **Đóng.** Xử lý thay đổi chưa lưu, hủy các tải còn chờ, bỏ kết quả về muộn, dừng preview và vòng lặp riêng, ngắt âm, giải phóng scene, material, texture, bộ trộn, listener, worker trình duyệt và URL tạm. Xóa undo, lựa chọn, clipboard nội bộ, snapshot và thông tin phiên. Không xóa dữ liệu đã lưu hoặc tự hủy job backend đang chạy.
5. **Lỗi.** Nếu thiếu model ngoài Git, đánh dấu đúng mục không khả dụng, cho xem lý do và quay lại danh sách. Nếu chưa kết nối được API trên máy khi mở dự án, cho kết nối lại để nạp đúng dữ liệu đã lưu. Không âm thầm ghi sang kho khác hoặc nạp lại mẫu ban đầu.

**Liên kết cũ.** Đường dẫn gốc và /studio luôn vào màn hình dự án. URL mới chỉ mở nội dung khi có project hợp lệ và hành động mở rõ ràng. Link cũ chỉ có item, practice hoặc snapshot hiện lời mời mở demo, không tự kích hoạt. Giữ móc kiểm thử QA riêng và chuyển test game sang mở demo rõ ràng. Không cho tham số URL vượt quyền truy cập.

## SQLite, API, MCP và worker

| Điểm cần thay đổi | Trước khi chuyển | Đích và cách kiểm |
|---|---|---|
| Danh sách dự án | Thư mục dự án và DB thử cùng có dấu vết Tu Tiên | Tách danh sách dự án cài kèm khỏi phiên đang mở. Chỉ đăng ký studio-demo trên kho mới. Khi chưa mở, activeProject rỗng. Không quét thư mục tích hợp để tạo dự án |
| [Client Node](../../apps/api/client.ts) và [server](../../apps/api/server.ts) | project() trả về tutien3d khi thiếu cấu hình. Server dùng cùng mặc định để tạo phiên | Khi không cấu hình, backend mới chỉ phục vụ studio-demo. Tách mặc định backend khỏi lựa chọn dự án của client. Không tự chọn bằng tên thư mục, tên game hay dự án đầu tiên |
| [Trang quản trị](../../apps/api/index.html) | Ô dự án điền sẵn tutien3d | Chọn từ danh sách được cấp quyền hoặc nhập rõ mã và khóa. Không nhúng owner key vào HTML, URL, manifest hoặc bộ nhớ lâu dài |
| [MCP](../../apps/mcp/index.ts) và [worker](../../apps/worker/index.ts) | Cả hai gọi client dùng project mặc định | Cần project rõ ràng khi khởi chạy. Thiếu mã thì báo cách chọn và không nhận việc. Không mặc định dùng game khác. MCP giữ quyền đọc. Worker chỉ claim trong phạm vi được cấp |
| Tu Tiên | [Dữ liệu hợp đồng](../../integrations/tutien3d/motion.json) đang đặt trong projects. API có nhánh riêng cho game | Đưa hợp đồng về integrations khi chuyển mã, sửa đường đọc và các bài kiểm cùng đợt. Chỉ đăng ký khi kết nối. Demo không nhận ràng buộc gói guardian |
| Kho cũ | SQLite đã có projects, project_profiles, move_contracts, assets, asset_versions và quyền theo project | Giữ project ID, phiên bản, quyền, pin và job. Không xóa, đổi tên hoặc trộn dự án cũ. Sau khi xác thực, chủ máy vẫn mở được những dự án đã đăng ký |

**Một SQLite local và một tiến trình ghi.** Đăng ký demo theo ID trong giao dịch có thể chạy lại. Nếu đã có cùng ID nhưng hồ sơ khác, báo xung đột. Chỉ xem thẻ hoặc mở lại không tạo thêm dự án hay revision. Mỗi lần lưu kiểm tra revision hiện hành để hai cửa sổ không ghi đè nhau. Chỉ báo đã lưu sau khi dữ liệu và tham chiếu đã được ghi thành công.

**Phân quyền và truy cập.** Danh sách kèm ứng dụng chỉ chứa metadata công khai của demo. Danh sách dự án riêng cần phiên hợp lệ. API hiện có kiểm Origin và bearer theo project, vì vậy ưu tiên cùng origin qua proxy local giới hạn route hoặc phục vụ UI từ origin được cấp phép. Không hạ kiểm tra Origin để nối Vite. Chỉ gửi ID tài nguyên qua bộ phân giải đã kiểm quyền. Dữ liệu riêng không đặt dưới public.

**Không để trạng thái đi theo người dùng sang game khác.** Cache asset, waveform, shader preset, note, clip, mục gần đây, ảnh so sánh, lịch sử lệnh có tham số và thư mục đầu ra dùng khóa chứa project ID. Dữ liệu trình duyệt cũ không có project chỉ được nhận về demo một lần khi xác định được nguồn. Tách khỏi tùy chọn toàn ứng dụng như ngôn ngữ và tắt âm. Không chuyển trạng thái mute sang khóa mới.

Đã làm (2026-12-21): khóa trình duyệt của nội dung dự án đi qua `projectKey()` và `projectDatabase()` trong `apps/studio/project/storage.ts`, mã dự án đặt ở một chỗ trong file đó (khớp `projects/studio-demo/project.json`, bài thử kiểm; không import file JSON để trang đầu không tải thêm chunk) và đọc qua `activeProject()` (đường dẫn API và kiểm `WRONG_PROJECT` trong `apps/studio/project/session.ts` cũng dùng nó). Khóa của studio-demo giữ nguyên `studio-demo:<tên cũ>`. Thêm: HUD Phòng tập (`vesper_studio_practice_v1`) và IndexedDB mốc so sánh (`studio-baselines` thành `studio-demo:studio-baselines`). Dữ liệu cũ không mã dự án được chép về studio-demo một lần, không ghi đè khóa đã có, không xóa khóa cũ (`tests/project-storage.mjs`). Tông sân phòng VFX (`vesper_room_stage_v1`) là tùy chọn cách nhìn nên giữ chung. P7 thêm việc chọn dự án vào `activeProject()`.

## Các đợt thực hiện

Đã đối chiếu main sau lô 17. Chốt vị trí đích trước khi chuyển để tránh vừa đưa dữ liệu vào subjects lại phải chuyển tiếp sang demo. Không trộn thay đổi hành vi khởi động với việc đổi hàng loạt đường dẫn.

| Đợt | Phạm vi | Điều kiện kết thúc |
|---|---|---|
| Kiểm kê và chốt mốc | Đối chiếu lại 88 file, nguồn bên ngoài, 38 file trong pipelines có thể được Studio nạp, bộ VFX, SFX, model, ghi chú và các quyền hiện có | Có chủ sở hữu, nguồn chuẩn, hash, nơi gọi, phụ thuộc, quyền và cách dựng lại cho từng nhóm. Không gắn quyền phát hành theo mặc định |
| Dự án và phiên | Đưa metadata demo vào danh sách duy nhất. Bỏ mặc định Tu Tiên ở server, trang quản trị, MCP và worker. Giữ bài tích hợp Tu Tiên trong AAA_HOME tạm | Kho trắng có đúng một dự án sau nhiều lần chạy. Kho có sẵn giữ dữ liệu và quyền. Không tự chạy worker |
| Màn hình đầu | Tách đường vào Studio khỏi khởi tạo demo. Tạm dùng bộ nạp nội dung cũ sau hành động Mở để giảm rủi ro | Trang đầu không tải game. Mở và đóng demo thành công. Nút quay lại và link cũ hoạt động có kiểm soát |
| Catalog và loader | Chuyển nhóm model, animation, môi trường, VFX, SFX, cue và dữ liệu Phòng tập theo từng lát nhỏ. Cập nhật [manifest](../../tools/studio/manifest.mjs), [inspector](../../apps/studio/inspect.ts) và registry | Mỗi lát qua kiểm hash, quyền, phụ thuộc và bài phát lại trước khi chuyển lát tiếp. Sửa cả import động, glob âm thanh, URL, preload, worker và chuỗi nguồn SFX lô 17 |
| Chỉnh sửa demo gốc | Lưu trực tiếp vào studio-demo trên máy. Ánh xạ ghi chú, ảnh, preset và cache theo project. Đối soát dữ liệu ở checkout chính | Mở lại đúng nội dung đã sửa. Không tạo bản sao dự án, chia sẻ cache chéo hoặc đóng gói dữ liệu cá nhân |
| Kiểm nghiệm và dọn | So sánh bản editor đơn thuần và bản editor kèm demo. Kiểm lưu, phục hồi và phát hành riêng | Gỡ đường cũ sau khi hết nơi gọi, đủ bằng chứng và có đường quay lui. Các thay đổi public cần duyệt theo [trạng thái](../overview/current-state.md) |

### Bộ kiểm nghiệm bắt buộc

- **Khởi động lạnh.** Trình duyệt sạch, cache tắt, quan sát request và import từ đầu đến khi thẻ sẵn sàng và thêm 5 giây. Đúng một thẻ studio-demo, chưa mở project, 0 byte nội dung demo ngoài metadata, 0 request model, clip, texture game, VFX hoặc âm thanh. Chưa tạo WebGL renderer, AudioContext, worker DSP hay vòng lặp trận. Thử lại khi máy thiếu model và khi API tắt.
- **Bản editor độc lập.** Thử build không kèm gói demo để chứng minh có thể tách nội dung. Build này có thể hiện danh sách trống. Bản cài mặc định vẫn kèm đúng một thẻ. Kiểm cả bundle tĩnh và file bị copy sang đầu ra vì [cấu hình Vite](../../vite.config.ts) hiện sao chép public.
- **Mở demo.** Đối chiếu catalog, clip, âm thanh theo cue, ảnh chuẩn, bảy workspace và Phòng tập. Lấy số đo mở demo riêng với thời gian hiện màn hình đầu. Không che chậm tải bằng cách chuyển mốc đo. Không mặc định công nhận các lỗi trước đó đã hết.
- **Sửa và lưu tại máy.** Chặn kết nối ngoài máy, giữ API loopback. Sửa preset VFX, đổi cue SFX, nhập model và xóa một mục trong kho thử. Lưu, khởi động lại ứng dụng và API, mở lại cùng studio-demo. Kiểm thay đổi còn nguyên, mục đã xóa không xuất hiện lại, vẫn chỉ có một thẻ và không có dữ liệu gửi ra ngoài.
- **Lỗi lưu và phục hồi.** Ngắt API giữa lúc lưu, kiểm trạng thái chưa lưu rồi kết nối lại và thử lại. Thử hai cửa sổ sửa cùng revision. Kiểm cập nhật Studio giữ nguyên dữ liệu. Thử hủy đặt lại, sao lưu thất bại, đặt lại thành công và khôi phục bản đã chỉnh từ sao lưu.
- **Đóng và đổi nhanh.** Chạy 10 vòng mở và đóng. Đóng lúc model đang tải rồi mở dự án thử trống. Không nhận callback cũ, không còn RAF, listener, worker, âm thanh hoặc tài nguyên GPU của phiên đã đóng. Kiểm bộ nhớ sau khi ổn định.
- **Cách ly.** Trong kho tạm, dùng hai project trùng mã asset. Gửi khóa sai project, thử đọc note, blob và nhận job chéo, tất cả bị từ chối. Game thử mới có catalog trống. Không xuất hiện project thử trong bản cài thường.
- **Nâng cấp và quay lui.** Backup SQLite cùng object, manifest, ghi chú và ảnh trước khi đổi writer. Thử DB mới và DB đã có Tu Tiên. Xác minh mở lại không nhân đôi, phục hồi vào thư mục trống, chạy lại gói Tu Tiên ở 30/60/120 FPS. Khi lệch quyền, hash hoặc dữ liệu, dừng ghi nhóm đó và quay về bộ nạp cũ. Đối chiếu thay đổi phát sinh trước khi phục hồi.

Chạy bộ kiểm hiện hành theo [quy trình bàn giao](../operations/verification.md) và bổ sung các bài trên trong đợt triển khai. Dùng build riêng, trình duyệt headless tắt âm thanh. Không truy cập cloud, không mở dịch vụ có phí, giữ nguyên dữ liệu chưa xác minh.

## Chuyển dữ liệu thật

Chuyển quyền quản lý trước, di chuyển file vật lý theo từng nhóm sau. Chỉ loại bản cũ khi đã kiểm tất cả nơi dùng và có thể khôi phục. Giữ các nguồn chưa rõ quyền ngoài gói phân phối.
